from datetime import datetime, timezone
from typing import Optional, List, Callable, Any, Dict
from fastapi import Depends, HTTPException, status, Header, Request
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import decode_access_token
from app.db.models import Officer, Checkpoint, AuthSession

def get_current_user(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
) -> Officer:
    """
    Extracts and cryptographically validates the Bearer JWT from the Authorization header.
    Validates signature, required claims (sub, role, jti, exp), and checks server-side revocation in auth_sessions.
    Loads and returns the active Officer from the database.
    Raises 401 Unauthorized if missing, malformed, expired, or revoked.
    Raises 403 Forbidden if the officer account is suspended or decommissioned.
    """
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided. Please sign in with your SSB badge ID.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    parts = authorization.strip().split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication header format. Expected 'Bearer <token>'.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    token = parts[1]
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your session has expired or the token is invalid. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    badge_id = payload.get("sub")
    role = payload.get("role")
    jti = payload.get("jti")
    
    if not badge_id or not role or not jti:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token is missing required claims (sub, role, jti).",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Authoritative server-side session check
    auth_session = db.query(AuthSession).filter(AuthSession.jti == str(jti)).first()
    if not auth_session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session not found or invalid. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if auth_session.revoked_at is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been revoked. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    now_utc = datetime.now(timezone.utc)
    session_expires = auth_session.expires_at
    if session_expires.tzinfo is None:
        session_expires = session_expires.replace(tzinfo=timezone.utc)
    if session_expires < now_utc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    # Authoritative officer check
    officer = db.query(Officer).filter(Officer.badge_id == str(badge_id)).first()
    if not officer:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Personnel account associated with this session no longer exists.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if officer.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Personnel account '{officer.badge_id}' is {officer.status}. Contact checkpoint supervisor.",
        )
    
    # Touch session last_seen_at opportunistically
    try:
        auth_session.last_seen_at = now_utc
        db.commit()
    except Exception:
        db.rollback()
        
    return officer

def get_current_jti(
    authorization: Optional[str] = Header(None)
) -> str:
    """Extracts and returns jti claim from authenticated Bearer token."""
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided."
        )
    parts = authorization.strip().split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication header format."
        )
    payload = decode_access_token(parts[1])
    if not payload or not payload.get("jti"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session token is invalid or missing session identifier."
        )
    return str(payload["jti"])

def get_optional_current_user(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
) -> Optional[Officer]:
    """
    Extracts Officer if a valid Bearer token and active unrevoked session is provided, otherwise returns None without raising 401.
    """
    if not authorization:
        return None
    try:
        parts = authorization.strip().split()
        if len(parts) == 2 and parts[0].lower() == "bearer":
            payload = decode_access_token(parts[1])
            if payload and payload.get("jti") and payload.get("sub"):
                session = db.query(AuthSession).filter(
                    AuthSession.jti == str(payload["jti"]),
                    AuthSession.revoked_at.is_(None)
                ).first()
                if session:
                    return db.query(Officer).filter(
                        Officer.badge_id == str(payload["sub"]),
                        Officer.status == "ACTIVE"
                    ).first()
    except Exception:
        pass
    return None

def require_roles(allowed_roles: List[str]) -> Callable:
    """
    Returns a dependency that enforces RBAC authorization for given allowed roles.
    Raises 403 Forbidden if the current authenticated officer does not hold an authorized role.
    """
    def role_dependency(current_user: Officer = Depends(get_current_user)) -> Officer:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: role '{current_user.role}' is not authorized to access this resource. Required role(s): {', '.join(allowed_roles)}."
            )
        return current_user
    return role_dependency

# Convenience Role Dependencies
get_current_officer = require_roles(["OFFICER", "SUPERVISOR", "ADMIN"])
get_current_supervisor = require_roles(["SUPERVISOR", "ADMIN"])
get_current_analyst = require_roles(["ANALYST", "SUPERVISOR", "ADMIN"])
get_current_admin = require_roles(["ADMIN"])

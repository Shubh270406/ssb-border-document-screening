import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.db.models import Officer, Checkpoint, SecurityAuditLog, AuthSession
from app.core.security import verify_password, create_access_token, get_password_hash, is_legacy_hash
from app.core import config
from app.core.audit_chain import compute_security_event_hash, GENESIS_HASH
from app.schemas.user import LoginRequest, TokenResponse, UserResponse, CheckpointSwitchRequest, SecurityEventResponse
from app.api.deps import get_current_user, get_optional_current_user, get_current_jti, require_roles

router = APIRouter()

def log_security_event(
    db: Session,
    event_type: str,
    officer_id: str,
    officer_name: Optional[str] = None,
    checkpoint_id: Optional[str] = None,
    checkpoint_location: Optional[str] = None,
    details: Optional[str] = None,
    ip_address: Optional[str] = None
) -> SecurityAuditLog:
    """
    Appends an immutable security audit event with cryptographic SHA-256 block hash chaining.
    Never incorporates passwords, hashes, or session tokens.
    """
    last_event = db.query(SecurityAuditLog).order_by(SecurityAuditLog.timestamp.desc()).first()
    prev_hash = last_event.event_hash if last_event else GENESIS_HASH

    event_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    event_hash = compute_security_event_hash(
        event_id=event_id,
        timestamp_str=now,
        event_type=event_type,
        officer_id=officer_id,
        checkpoint_id=checkpoint_id or "",
        details=details or "",
        prev_hash=prev_hash
    )

    audit_entry = SecurityAuditLog(
        id=event_id,
        timestamp=now,
        event_type=event_type,
        officer_id=officer_id,
        officer_name=officer_name or officer_id,
        checkpoint_id=checkpoint_id,
        checkpoint_location=checkpoint_location or "Indo-Frontier Terminal",
        details=details,
        ip_address=ip_address or "127.0.0.1",
        prev_event_hash=prev_hash,
        event_hash=event_hash
    )
    db.add(audit_entry)
    db.commit()
    db.refresh(audit_entry)
    return audit_entry


def resolve_officer_checkpoints(db: Session, officer: Officer) -> List[Dict[str, Any]]:
    """
    Resolves the list of authorized checkpoint objects for an officer.
    Admins are authorized for all active checkpoints.
    Supervisors and Officers are authorized for their specific assigned set.
    """
    if officer.role == "ADMIN":
        all_cps = db.query(Checkpoint).filter(Checkpoint.status == "ACTIVE").all()
        return [
            {
                "id": str(cp.id),
                "checkpoint_code": str(cp.checkpoint_code),
                "name": str(cp.name),
                "location": str(cp.location)
            }
            for cp in all_cps
        ]

    assigned_codes = officer.assigned_checkpoints or []
    if isinstance(assigned_codes, list) and assigned_codes:
        cps = db.query(Checkpoint).filter(
            Checkpoint.checkpoint_code.in_(assigned_codes),
            Checkpoint.status == "ACTIVE"
        ).all()
        if cps:
            return [
                {
                    "id": str(cp.id),
                    "checkpoint_code": str(cp.checkpoint_code),
                    "name": str(cp.name),
                    "location": str(cp.location)
                }
                for cp in cps
            ]

    # Fallback to single primary checkpoint
    if officer.checkpoint_id:
        cp = db.query(Checkpoint).filter(Checkpoint.id == officer.checkpoint_id).first()
        if cp:
            return [{
                "id": str(cp.id),
                "checkpoint_code": str(cp.checkpoint_code),
                "name": str(cp.name),
                "location": str(cp.location)
            }]

    return []


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    badge_clean = payload.badge_id.strip().upper()
    client_ip = request.client.host if request.client else "127.0.0.1"

    officer = db.query(Officer).filter(Officer.badge_id == badge_clean).first()
    if not officer or not verify_password(payload.password, str(officer.password_hash)):
        log_security_event(
            db=db,
            event_type="LOGIN_FAILURE",
            officer_id=badge_clean,
            details="Authentication failed: invalid badge ID or password",
            ip_address=client_ip
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Badge ID or Password. Please try again."
        )

    if officer.status != "ACTIVE":
        log_security_event(
            db=db,
            event_type="LOGIN_FAILURE",
            officer_id=officer.badge_id,
            officer_name=officer.full_name,
            details=f"Account status '{officer.status}' prevented login",
            ip_address=client_ip
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Personnel account '{officer.badge_id}' is {officer.status}. Contact checkpoint supervisor."
        )

    # Upgrade legacy SHA-256 password hash to Argon2id if applicable
    if is_legacy_hash(str(officer.password_hash)):
        officer.password_hash = get_password_hash(payload.password)

    now = datetime.now(timezone.utc)
    setattr(officer, "last_login", now)

    # Server-side Session Generation with JTI
    jti = str(uuid.uuid4())
    expires_delta = timedelta(minutes=config.ACCESS_TOKEN_EXPIRE_MINUTES)
    expires_at = now + expires_delta

    session_record = AuthSession(
        jti=jti,
        officer_id=officer.id,
        badge_id=officer.badge_id,
        issued_at=now,
        expires_at=expires_at,
        revoked_at=None,
        last_seen_at=now
    )
    db.add(session_record)

    # Opportunistic session cleanup: purge expired/revoked sessions older than 7 days
    try:
        cutoff = now - timedelta(days=7)
        db.query(AuthSession).filter(
            (AuthSession.expires_at < cutoff) | (AuthSession.revoked_at < cutoff)
        ).delete(synchronize_session=False)
    except Exception:
        pass

    db.commit()
    db.refresh(officer)

    # Resolve Checkpoint Location Name
    cp_loc: str | None = str(officer.checkpoint_location) if officer.checkpoint_location else None
    if officer.checkpoint_id:
        cp = db.query(Checkpoint).filter(Checkpoint.id == officer.checkpoint_id).first()
        if cp:
            cp_loc = str(cp.name)

    # Record LOGIN_SUCCESS audit event
    log_security_event(
        db=db,
        event_type="LOGIN_SUCCESS",
        officer_id=officer.badge_id,
        officer_name=officer.full_name,
        checkpoint_id=officer.checkpoint_id,
        checkpoint_location=cp_loc,
        details=f"Officer authenticated successfully with role {officer.role}",
        ip_address=client_ip
    )

    authorized_cps = resolve_officer_checkpoints(db, officer)

    user_resp = UserResponse(
        id=str(officer.id),
        badge_id=str(officer.badge_id),
        full_name=str(officer.full_name),
        role=str(officer.role),
        checkpoint_id=str(officer.checkpoint_id) if officer.checkpoint_id else (authorized_cps[0]["id"] if authorized_cps else None),
        checkpoint_location=cp_loc or (authorized_cps[0]["name"] if authorized_cps else "Raxaul Checkpoint Unit A"),
        assigned_checkpoints=authorized_cps,
        status=str(officer.status) if officer.status else "ACTIVE"
    )

    token_payload = {
        "sub": str(officer.badge_id),
        "user_id": str(officer.id),
        "role": str(officer.role),
        "checkpoint_id": str(officer.checkpoint_id) if officer.checkpoint_id else None,
    }
    access_token = create_access_token(token_payload, expires_delta=expires_delta, jti=jti)

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=user_resp
    )


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(
    current_user: Officer = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Returns current authenticated officer's full profile and authorized checkpoints.
    Enables the frontend to securely verify session state on page reload.
    """
    authorized_cps = resolve_officer_checkpoints(db, current_user)
    cp_loc = str(current_user.checkpoint_location) if current_user.checkpoint_location else None
    if current_user.checkpoint_id:
        cp = db.query(Checkpoint).filter(Checkpoint.id == current_user.checkpoint_id).first()
        if cp:
            cp_loc = str(cp.name)

    return UserResponse(
        id=str(current_user.id),
        badge_id=str(current_user.badge_id),
        full_name=str(current_user.full_name),
        role=str(current_user.role),
        checkpoint_id=str(current_user.checkpoint_id) if current_user.checkpoint_id else (authorized_cps[0]["id"] if authorized_cps else None),
        checkpoint_location=cp_loc or (authorized_cps[0]["name"] if authorized_cps else "Indo-Frontier Terminal"),
        assigned_checkpoints=authorized_cps,
        status=str(current_user.status) if current_user.status else "ACTIVE"
    )


@router.post("/checkpoint", response_model=UserResponse)
def switch_checkpoint(
    payload: CheckpointSwitchRequest,
    request: Request = None,
    current_user: Officer = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Switches active checkpoint for an authenticated officer session.
    Verifies that the officer is authorized for the target checkpoint.
    Records CHECKPOINT_SELECTED or UNAUTHORIZED_CHECKPOINT_ATTEMPT in the audit ledger.
    """
    target_id = payload.checkpoint_id.strip()
    client_ip = request.client.host if request and request.client else "127.0.0.1"

    # Only ADMIN may change checkpoint on behalf of another officer badge_id
    if current_user.role == "ADMIN" and payload.badge_id and payload.badge_id.strip().upper() != current_user.badge_id:
        target_badge = payload.badge_id.strip().upper()
        officer = db.query(Officer).filter(Officer.badge_id == target_badge).first()
        if not officer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Officer credential '{target_badge}' not found."
            )
    else:
        officer = current_user

    # Resolve target checkpoint by ID or by Code
    target_cp = db.query(Checkpoint).filter(
        (Checkpoint.id == target_id) | (Checkpoint.checkpoint_code == target_id)
    ).first()

    if not target_cp or target_cp.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected checkpoint is inactive or does not exist."
        )

    # Verify authorization
    authorized_cps = resolve_officer_checkpoints(db, officer)
    authorized_ids = {c["id"] for c in authorized_cps} | {c["checkpoint_code"] for c in authorized_cps}

    if target_cp.id not in authorized_ids and target_cp.checkpoint_code not in authorized_ids and officer.role != "ADMIN":
        log_security_event(
            db=db,
            event_type="UNAUTHORIZED_CHECKPOINT_ATTEMPT",
            officer_id=officer.badge_id,
            officer_name=officer.full_name,
            checkpoint_id=target_cp.id,
            checkpoint_location=target_cp.name,
            details=f"Denied checkpoint switch to {target_cp.checkpoint_code} (Unauthorized for this personnel)",
            ip_address=client_ip
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Personnel '{officer.badge_id}' is not authorized to operate terminal '{target_cp.checkpoint_code}'."
        )

    # Update active checkpoint
    officer.checkpoint_id = target_cp.id
    officer.checkpoint_location = target_cp.name
    db.commit()
    db.refresh(officer)

    # Record CHECKPOINT_SELECTED audit event
    log_security_event(
        db=db,
        event_type="CHECKPOINT_SELECTED",
        officer_id=officer.badge_id,
        officer_name=officer.full_name,
        checkpoint_id=target_cp.id,
        checkpoint_location=target_cp.name,
        details=f"Active checkpoint switched to {target_cp.checkpoint_code} — {target_cp.name}",
        ip_address=client_ip
    )

    return UserResponse(
        id=str(officer.id),
        badge_id=str(officer.badge_id),
        full_name=str(officer.full_name),
        role=str(officer.role),
        checkpoint_id=str(officer.checkpoint_id),
        checkpoint_location=str(officer.checkpoint_location),
        assigned_checkpoints=authorized_cps,
        status=str(officer.status)
    )


@router.post("/logout")
def logout(
    request: Request = None,
    current_user: Officer = Depends(get_current_user),
    current_jti: str = Depends(get_current_jti),
    db: Session = Depends(get_db)
):
    """
    Revokes the current JWT session server-side in auth_sessions and cryptographically records LOGOUT in the audit ledger.
    """
    client_ip = request.client.host if request and request.client else "127.0.0.1"
    
    # Authoritative server-side session revocation
    auth_session = db.query(AuthSession).filter(AuthSession.jti == current_jti).first()
    if auth_session:
        auth_session.revoked_at = datetime.now(timezone.utc)
        db.commit()

    log_security_event(
        db=db,
        event_type="LOGOUT",
        officer_id=current_user.badge_id,
        officer_name=current_user.full_name,
        checkpoint_id=current_user.checkpoint_id,
        checkpoint_location=current_user.checkpoint_location or "Indo-Frontier Terminal",
        details="Officer session revoked server-side and logged out",
        ip_address=client_ip
    )

    return {
        "status": "SUCCESS",
        "detail": "Officer session revoked and logged out successfully."
    }


@router.get("/security-events", response_model=List[SecurityEventResponse])
def get_security_events(
    event_type: Optional[str] = None,
    limit: int = 50,
    current_user: Officer = Depends(require_roles(["ADMIN"])),
    db: Session = Depends(get_db)
):
    """
    Returns recent immutable security audit events (logins, logouts, unauthorized attempts).
    Strictly restricted to authenticated personnel holding ADMIN role.
    """
    query = db.query(SecurityAuditLog)
    if event_type:
        query = query.filter(SecurityAuditLog.event_type == event_type.upper())
    return query.order_by(SecurityAuditLog.timestamp.desc()).limit(min(limit, 200)).all()



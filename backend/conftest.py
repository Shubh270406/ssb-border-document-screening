import os
import sys
import uuid
from datetime import datetime, timezone, timedelta
import pytest
from starlette.testclient import TestClient as StarletteTestClient

# Ensure backend root directory is in sys.path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from app.main import app
from app.core.database import SessionLocal
from app.core.security import create_access_token
from app.db.models import AuthSession, Officer

def issue_test_jwt(badge_id: str = "SSB-0001", role: str = "ADMIN", checkpoint_id: str = "CP-RAXAUL-01") -> str:
    """Creates a valid AuthSession in the database and returns a cryptographically signed JWT."""
    db = SessionLocal()
    try:
        officer = db.query(Officer).filter(Officer.badge_id == badge_id).first()
        officer_id = str(officer.id) if officer else str(uuid.uuid4())
        jti = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        expires_at = now + timedelta(days=7)
        
        session = AuthSession(
            jti=jti,
            officer_id=officer_id,
            badge_id=badge_id,
            issued_at=now,
            expires_at=expires_at,
            revoked_at=None,
            last_seen_at=now
        )
        db.add(session)
        db.commit()
        
        return create_access_token({
            "sub": badge_id,
            "role": role,
            "checkpoint_id": checkpoint_id
        }, expires_delta=timedelta(days=7), jti=jti)
    finally:
        db.close()

class AuthenticatedTestClient(StarletteTestClient):
    """
    Explicitly authenticated test client for operational/screening tests.
    Leaves the base StarletteTestClient completely unpatched so security tests
    test true unauthenticated behavior.
    """
    def __init__(self, target_app=None, role: str = "ADMIN", badge_id: str = None, *args, **kwargs):
        if target_app is None:
            target_app = app
        headers = dict(kwargs.pop("headers", {}) or {})
        if "Authorization" not in headers:
            if role == "ADMIN":
                b_id = badge_id or "SSB-0001"
            elif role == "SUPERVISOR":
                b_id = badge_id or "SSB-1002"
            elif role == "ANALYST":
                b_id = badge_id or "SSB-5099"
            else:
                b_id = badge_id or "SSB-7741"
            token = issue_test_jwt(badge_id=b_id, role=role)
            headers["Authorization"] = f"Bearer {token}"
        super().__init__(target_app, headers=headers, *args, **kwargs)

@pytest.fixture
def unauthenticated_client():
    """Returns an unauthenticated client with zero credentials."""
    return StarletteTestClient(app)

@pytest.fixture
def authenticated_officer_client():
    """Returns an authenticated client with Officer role (SSB-7741)."""
    return AuthenticatedTestClient(app, role="OFFICER", badge_id="SSB-7741")

@pytest.fixture
def authenticated_supervisor_client():
    """Returns an authenticated client with Supervisor role (SSB-1002)."""
    return AuthenticatedTestClient(app, role="SUPERVISOR", badge_id="SSB-1002")

@pytest.fixture
def authenticated_analyst_client():
    """Returns an authenticated client with Analyst role (SSB-5099)."""
    return AuthenticatedTestClient(app, role="ANALYST", badge_id="SSB-5099")

@pytest.fixture
def authenticated_admin_client():
    """Returns an authenticated client with Admin role (SSB-0001)."""
    return AuthenticatedTestClient(app, role="ADMIN", badge_id="SSB-0001")

import os
import uuid
from datetime import datetime, timezone, timedelta
import pytest
from starlette.testclient import TestClient
from jose import jwt

from app.main import app
from app.core import config
from app.core.database import SessionLocal
from app.core.security import create_access_token, decode_access_token, verify_password, get_password_hash
from app.db.models import Officer, Checkpoint, AuthSession, SecurityAuditLog, ScreeningLog
from app.core.audit_chain import compute_record_hash, GENESIS_HASH

# Standard unpatched TestClient: ALL requests are genuinely unauthenticated unless headers are explicitly passed
client = TestClient(app)

def create_raw_db_session(badge_id: str, role: str, checkpoint_id: str = "CP-RAXAUL-01", expires_delta: timedelta = timedelta(hours=8)):
    """Helper to create a valid database session and return (token, jti)."""
    db = SessionLocal()
    try:
        officer = db.query(Officer).filter(Officer.badge_id == badge_id).first()
        officer_id = str(officer.id) if officer else str(uuid.uuid4())
        jti = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        expires_at = now + expires_delta
        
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
        
        token = create_access_token({
            "sub": badge_id,
            "role": role,
            "checkpoint_id": checkpoint_id
        }, expires_delta=expires_delta, jti=jti)
        return token, jti
    finally:
        db.close()


# ==============================================================================
# 1. AUTHENTICATION TESTS (1-5)
# ==============================================================================

def test_1_login_valid_credentials():
    """1. Valid credentials -> 200 + JWT with JTI and user profile."""
    resp = client.post("/api/v1/auth/login", json={"badge_id": "SSB-7741", "password": "officer123"})
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["badge_id"] == "SSB-7741"
    assert data["user"]["role"] == "OFFICER"
    
    payload = decode_access_token(data["access_token"])
    assert payload is not None
    assert payload["sub"] == "SSB-7741"
    assert payload["role"] == "OFFICER"
    assert "jti" in payload


def test_2_login_wrong_password():
    """2. Wrong password -> 401 Unauthorized."""
    resp = client.post("/api/v1/auth/login", json={"badge_id": "SSB-7741", "password": "definitely_wrong_password"})
    assert resp.status_code == 401
    assert "detail" in resp.json()


def test_3_login_unknown_officer():
    """3. Unknown officer -> 401 Unauthorized (no user enumeration)."""
    resp = client.post("/api/v1/auth/login", json={"badge_id": "SSB-NONEXISTENT", "password": "password123"})
    assert resp.status_code == 401
    assert "detail" in resp.json()


def test_4_login_inactive_officer():
    """4. Inactive officer -> 403 Forbidden or 401."""
    db = SessionLocal()
    try:
        suspended_badge = "SSB-SUSPENDED-01"
        officer = db.query(Officer).filter(Officer.badge_id == suspended_badge).first()
        if not officer:
            officer = Officer(
                badge_id=suspended_badge,
                full_name="Suspended Officer",
                role="OFFICER",
                status="SUSPENDED",
                checkpoint_location="Raxaul Checkpoint Unit A",
                password_hash=get_password_hash("officer123")
            )
            db.add(officer)
            db.commit()
    finally:
        db.close()

    resp = client.post("/api/v1/auth/login", json={"badge_id": suspended_badge, "password": "officer123"})
    assert resp.status_code == 403
    assert "SUSPENDED" in resp.json()["detail"]


def test_5_login_malformed_credentials():
    """5. Missing badge_id or password -> 422 Unprocessable Entity."""
    resp = client.post("/api/v1/auth/login", json={"badge_id": "SSB-7741"})
    assert resp.status_code == 422


# ==============================================================================
# 2. JWT SECURITY TESTS (6-14)
# ==============================================================================

def test_6_valid_jwt_accepted():
    """6. Valid JWT -> Accepted by protected endpoints."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["badge_id"] == "SSB-7741"


def test_7_missing_jwt_rejected():
    """7. Missing JWT -> 401 Unauthorized."""
    resp = client.get("/api/v1/audit/logs")
    assert resp.status_code == 401
    assert "credentials were not provided" in resp.json()["detail"]


def test_8_malformed_jwt_rejected():
    """8. Malformed JWT -> 401 Unauthorized."""
    resp = client.get("/api/v1/audit/logs", headers={"Authorization": "Bearer not_a_valid_jwt_token_string"})
    assert resp.status_code == 401


def test_9_tampered_signature_rejected():
    """9. Tampered signature -> 401 Unauthorized."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    # Tamper with the last 8 characters of signature
    tampered_token = token[:-8] + "ABCDEF12"
    resp = client.get("/api/v1/audit/logs", headers={"Authorization": f"Bearer {tampered_token}"})
    assert resp.status_code == 401


def test_10_wrong_algorithm_rejected():
    """10. Wrong algorithm (e.g. HS512 when expecting HS256) -> 401 Unauthorized."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    wrong_alg_token = jwt.encode(
        {"sub": "SSB-0001", "role": "ADMIN", "jti": str(uuid.uuid4()), "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
        key=config.SECRET_KEY,
        algorithm="HS512"
    )
    resp = client.get("/api/v1/audit/logs", headers={"Authorization": f"Bearer {wrong_alg_token}"})
    assert resp.status_code == 401


def test_11_missing_required_claim_rejected():
    """11. Missing required claims (missing role) -> 401 Unauthorized."""
    db = SessionLocal()
    jti = str(uuid.uuid4())
    try:
        off = db.query(Officer).filter(Officer.badge_id == "SSB-7741").first()
        session = AuthSession(
            jti=jti,
            officer_id=off.id,
            badge_id="SSB-7741",
            issued_at=datetime.now(timezone.utc),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1)
        )
        db.add(session)
        db.commit()
    finally:
        db.close()

    # Token intentionally missing role claim
    bad_token = jwt.encode({"sub": "SSB-7741", "jti": jti, "exp": datetime.now(timezone.utc) + timedelta(hours=1)}, config.SECRET_KEY, algorithm=config.ALGORITHM)
    resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {bad_token}"})
    assert resp.status_code == 401


def test_12_expired_jwt_rejected():
    """12. Expired JWT -> 401 Unauthorized."""
    expired_token, _ = create_raw_db_session("SSB-7741", "OFFICER", expires_delta=timedelta(seconds=-10))
    resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired_token}"})
    assert resp.status_code == 401


def test_13_missing_jti_rejected():
    """13. Missing jti claim in token -> 401 Unauthorized."""
    # Encode token manually without jti
    payload = {
        "sub": "SSB-7741",
        "role": "OFFICER",
        "exp": datetime.now(timezone.utc) + timedelta(hours=1)
    }
    no_jti_token = jwt.encode(payload, config.SECRET_KEY, algorithm=config.ALGORITHM)
    resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {no_jti_token}"})
    assert resp.status_code == 401
    assert "jti" in resp.json()["detail"].lower()


def test_14_unknown_jti_session_rejected():
    """14. Unknown jti (valid signature but no DB session) -> 401 Unauthorized."""
    untracked_jti = str(uuid.uuid4())
    token = create_access_token({
        "sub": "SSB-7741",
        "role": "OFFICER",
    }, jti=untracked_jti)
    resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401
    assert "session" in resp.json()["detail"].lower()


# ==============================================================================
# 3. REVOCATION TESTS (15-18)
# ==============================================================================

def test_15_valid_token_works_before_logout():
    """15. Valid token functions prior to logout."""
    login_resp = client.post("/api/v1/auth/login", json={"badge_id": "SSB-7741", "password": "officer123"})
    token = login_resp.json()["access_token"]
    
    resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200


def test_16_logout_revokes_session():
    """16. POST /auth/logout revokes session in DB."""
    login_resp = client.post("/api/v1/auth/login", json={"badge_id": "SSB-7741", "password": "officer123"})
    token = login_resp.json()["access_token"]
    payload = decode_access_token(token)
    jti = payload["jti"]

    logout_resp = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert logout_resp.status_code == 200
    assert logout_resp.json()["status"] == "SUCCESS"

    # Verify session is marked revoked in DB
    db = SessionLocal()
    try:
        session = db.query(AuthSession).filter(AuthSession.jti == jti).first()
        assert session is not None
        assert session.revoked_at is not None
    finally:
        db.close()


def test_17_same_token_fails_after_logout():
    """17. The exact same JWT must fail with 401 after logout."""
    login_resp = client.post("/api/v1/auth/login", json={"badge_id": "SSB-7741", "password": "officer123"})
    token = login_resp.json()["access_token"]

    # Logout
    client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {token}"})

    # Attempt to use same token again
    after_resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert after_resp.status_code == 401
    assert "revoked" in after_resp.json()["detail"].lower()


def test_18_logout_recorded_in_audit_chain():
    """18. Logout action is recorded in immutable cryptographic security audit ledger."""
    login_resp = client.post("/api/v1/auth/login", json={"badge_id": "SSB-7741", "password": "officer123"})
    token = login_resp.json()["access_token"]

    client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {token}"})

    db = SessionLocal()
    try:
        last_event = db.query(SecurityAuditLog).order_by(SecurityAuditLog.timestamp.desc()).first()
        assert last_event is not None
        assert last_event.event_type == "LOGOUT"
        assert last_event.officer_id == "SSB-7741"
        assert len(last_event.event_hash) == 64
    finally:
        db.close()


# ==============================================================================
# 4. RBAC ROLE PERMISSION TESTS (19-22)
# ==============================================================================

def test_19_officer_cannot_access_admin_endpoint():
    """19. OFFICER receives 403 Forbidden when calling ADMIN-only endpoint."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    resp = client.get("/api/v1/officers", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 403
    assert "Access denied" in resp.json()["detail"]


def test_20_supervisor_cannot_access_admin_personnel():
    """20. SUPERVISOR receives 403 Forbidden on ADMIN-only personnel mutation."""
    token, _ = create_raw_db_session("SSB-1002", "SUPERVISOR")
    resp = client.post(
        "/api/v1/officers",
        json={"badge_id": "SSB-NEW", "full_name": "New Person", "role": "OFFICER", "password": "pwd"},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 403


def test_21_analyst_cannot_perform_admin_mutations():
    """21. ANALYST cannot perform admin checkpoint creation."""
    token, _ = create_raw_db_session("SSB-5099", "ANALYST")
    resp = client.post(
        "/api/v1/checkpoints",
        json={"checkpoint_code": "CP-TEST-01", "name": "Test CP", "location": "Loc", "state": "St", "district": "Dst"},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 403


def test_22_admin_can_access_admin_endpoints():
    """22. ADMIN can access admin endpoints."""
    token, _ = create_raw_db_session("SSB-0001", "ADMIN")
    resp = client.get("/api/v1/officers", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


# ==============================================================================
# 5. CHECKPOINT ISOLATION TESTS (23-28)
# ==============================================================================

def test_23_officer_can_access_assigned_checkpoint():
    """23. Officer can query audit logs for their assigned checkpoint."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    # SSB-7741 is assigned to CP-RAXAUL-01
    resp = client.get("/api/v1/audit/logs?checkpoint_id=CP-RAXAUL-01", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


def test_24_officer_cannot_switch_to_unauthorized_checkpoint():
    """24. Officer cannot switch to an unassigned checkpoint."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    # CP-BANBASA-01 is not assigned to SSB-7741
    resp = client.post(
        "/api/v1/auth/checkpoint",
        json={"checkpoint_id": "CP-BANBASA-01"},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 403
    assert "not authorized" in resp.json()["detail"].lower()


def test_25_officer_cannot_query_unauthorized_checkpoint_logs():
    """25. Officer cannot query audit logs from an unassigned checkpoint."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    resp = client.get("/api/v1/audit/logs?checkpoint_id=CP-BANBASA-01", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 403
    assert "Access denied" in resp.json()["detail"]


def test_26_supervisor_cannot_cross_checkpoint_boundary():
    """26. Supervisor cannot access checkpoints outside their assigned regional cluster."""
    token, _ = create_raw_db_session("SSB-1002", "SUPERVISOR")
    # SSB-1002 is assigned to CP-RANIGANJ-01, CP-HILI-01, CP-MAHADIPUR-01. Banbasa is unauthorized.
    resp = client.get("/api/v1/audit/logs?checkpoint_id=CP-BANBASA-01", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 403


def test_27_admin_can_access_border_wide_data():
    """27. ADMIN can access border-wide audit logs across any checkpoint."""
    token, _ = create_raw_db_session("SSB-0001", "ADMIN")
    resp = client.get("/api/v1/audit/logs?checkpoint_id=CP-BANBASA-01", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200


def test_28_analyst_can_access_border_wide_investigations():
    """28. ANALYST can query logs across checkpoints for intelligence investigations."""
    token, _ = create_raw_db_session("SSB-5099", "ANALYST")
    resp = client.get("/api/v1/audit/logs?checkpoint_id=CP-BANBASA-01", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200


# ==============================================================================
# 6. IDENTITY BINDING TESTS (29-32)
# ==============================================================================

def test_29_client_cannot_spoof_decision_officer_id():
    """29. Client cannot submit another officer's badge ID to attribute a screening decision."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    db = SessionLocal()
    try:
        off = db.query(Officer).filter_by(badge_id="SSB-7741").first()
        existing = db.query(ScreeningLog).first()
        existing.checkpoint_location = off.checkpoint_location or "Jogbani Screening Unit"
        existing.checkpoint_id = off.checkpoint_id
        db.commit()
        screening_id = existing.id
    finally:
        db.close()

    # Officer SSB-7741 attempts to submit decision claiming officer_id is 'SSB-0001'
    resp = client.post(
        "/api/v1/screening/record-decision",
        json={
            "screening_id": screening_id,
            "decision": "APPROVE",
            "notes": "Verified by legitimate officer",
            "officer_id": "SSB-0001" # Attempting spoof
        },
        headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "SUCCESS"


def test_30_server_binds_decision_actor_to_authenticated_identity():
    """30. Server strictly binds decision actor to authenticated identity from token."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    db = SessionLocal()
    try:
        off = db.query(Officer).filter_by(badge_id="SSB-7741").first()
        existing = db.query(ScreeningLog).first()
        existing.checkpoint_location = off.checkpoint_location or "Jogbani Screening Unit"
        existing.checkpoint_id = off.checkpoint_id
        db.commit()
        screening_id = existing.id
    finally:
        db.close()

    client.post(
        "/api/v1/screening/record-decision",
        json={
            "screening_id": screening_id,
            "decision": "APPROVE",
            "notes": "Verified decision actor",
            "officer_id": "SSB-0001"
        },
        headers={"Authorization": f"Bearer {token}"}
    )

    db = SessionLocal()
    try:
        saved_log = db.query(ScreeningLog).filter(ScreeningLog.id == screening_id).first()
        assert saved_log.officer_id == "SSB-7741"
    finally:
        db.close()


def test_31_client_cannot_change_role_through_request():
    """31. Client cannot elevate role via request body to access admin endpoints."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    # Even if client passes role="ADMIN" in body/query, server validates JWT and DB officer
    resp = client.get("/api/v1/officers?role=ADMIN", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 403


def test_32_client_cannot_override_checkpoint_auth():
    """32. Client cannot override checkpoint authorization through arbitrary request payload."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    resp = client.post(
        "/api/v1/auth/checkpoint",
        json={"checkpoint_id": "CP-BANBASA-01", "is_admin": True, "override": True},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 403


# ==============================================================================
# 7. SESSION LIFECYCLE TESTS (33-36)
# ==============================================================================

def test_33_refresh_with_valid_token():
    """33. Reloading page (/auth/me) with valid token restores session."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["badge_id"] == "SSB-7741"


def test_34_refresh_after_expiry():
    """34. Reloading page (/auth/me) after token expiration returns 401."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER", expires_delta=timedelta(seconds=-1))
    resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


def test_35_refresh_after_revocation():
    """35. Reloading page (/auth/me) after session revocation returns 401."""
    token, jti = create_raw_db_session("SSB-7741", "OFFICER")
    
    # Revoke in DB
    db = SessionLocal()
    try:
        session = db.query(AuthSession).filter(AuthSession.jti == jti).first()
        session.revoked_at = datetime.now(timezone.utc)
        db.commit()
    finally:
        db.close()

    resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401
    assert "revoked" in resp.json()["detail"].lower()


def test_36_logout_browser_back_privileged_api_fails():
    """36. Simulates browser-back after logout: privileged requests with revoked token still return 401."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    
    # Officer logs out
    client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {token}"})
    
    # Browser back: cached page attempts to fetch screening history or audit logs
    resp = client.get("/api/v1/audit/logs", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 401


# ==============================================================================
# 8. PASSWORD SECURITY TESTS (37-40)
# ==============================================================================

def test_37_seeded_passwords_verify_successfully():
    """37. Seeded demo accounts verify correctly with Argon2id."""
    demo_creds = [
        ("SSB-7741", "officer123"),
        ("SSB-1002", "super123"),
        ("SSB-5099", "analyst123"),
        ("SSB-0001", "admin123")
    ]
    for badge, pwd in demo_creds:
        resp = client.post("/api/v1/auth/login", json={"badge_id": badge, "password": pwd})
        assert resp.status_code == 200, f"Failed for {badge}"


def test_38_stored_password_hashes_are_argon2id():
    """38. All stored officer password hashes in DB start with $argon2id$ (not plaintext or SHA-256)."""
    db = SessionLocal()
    try:
        officers = db.query(Officer).all()
        assert len(officers) > 0
        for off in officers:
            assert off.password_hash.startswith("$argon2id$"), f"Officer {off.badge_id} hash is not Argon2id: {off.password_hash[:15]}"
    finally:
        db.close()


def test_39_wrong_password_does_not_authenticate():
    """39. Wrong password fails authentication and does not produce token."""
    resp = client.post("/api/v1/auth/login", json={"badge_id": "SSB-0001", "password": "incorrect_admin_password"})
    assert resp.status_code == 401
    assert "access_token" not in resp.json()


def test_40_password_hashes_never_appear_in_api_responses():
    """40. Password hashes and credentials never appear in API responses."""
    # 1. Check /auth/login response
    login_resp = client.post("/api/v1/auth/login", json={"badge_id": "SSB-7741", "password": "officer123"})
    assert "password" not in str(login_resp.json()).lower() or "password_hash" not in str(login_resp.json())
    assert "$argon2" not in str(login_resp.json())

    # 2. Check /auth/me response
    token = login_resp.json()["access_token"]
    me_resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert "password_hash" not in me_resp.json()
    assert "$argon2" not in str(me_resp.json())

    # 3. Check /officers list response (even for admin)
    admin_token, _ = create_raw_db_session("SSB-0001", "ADMIN")
    officers_resp = client.get("/api/v1/officers", headers={"Authorization": f"Bearer {admin_token}"})
    assert officers_resp.status_code == 200
    for off in officers_resp.json():
        assert "password_hash" not in off
        assert "$argon2" not in str(off)


def test_41_officer_cannot_adjudicate_unauthorized_checkpoint_decision():
    """41. Officer cannot record decision on a screening belonging to an unauthorized checkpoint (403)."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    db = SessionLocal()
    unauth_log = None
    try:
        last_log = db.query(ScreeningLog).order_by(ScreeningLog.timestamp.desc()).first()
        prev_hash = last_log.record_hash if last_log else GENESIS_HASH
        unauth_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        rec_hash = compute_record_hash(
            record_id=unauth_id,
            timestamp_str=now,
            checkpoint_location="Jaigaon Remote Checkpost",
            officer_id="SSB-9999",
            document_type="PASSPORT",
            document_number="Z9988776",
            overall_risk_score=15.0,
            risk_level="LOW",
            officer_decision="PENDING",
            prev_log_hash=prev_hash
        )
        unauth_log = ScreeningLog(
            id=unauth_id,
            timestamp=now,
            checkpoint_id="CP-JAIGAON-99",
            checkpoint_location="Jaigaon Remote Checkpost",
            officer_id="SSB-9999",
            document_type="PASSPORT",
            document_number="Z9988776",
            holder_name="TEST TRAVELER",
            raw_document_image_path="",
            raw_live_photo_path="",
            extracted_data_json={},
            validation_flags_json=[],
            tampering_score=0.0,
            face_match_score=90.0,
            overall_risk_score=15.0,
            risk_level="LOW",
            officer_decision="PENDING",
            prev_log_hash=prev_hash,
            record_hash=rec_hash
        )
        db.add(unauth_log)
        db.commit()

        resp = client.post(
            "/api/v1/screening/record-decision",
            json={
                "screening_id": unauth_id,
                "decision": "APPROVE",
                "notes": "Unauthorized attempt"
            },
            headers={"Authorization": f"Bearer {token}"}
        )
        assert resp.status_code == 403
        assert "not authorized" in resp.json()["detail"].lower()
    finally:
        if unauth_log:
            db.delete(unauth_log)
            db.commit()
        db.close()


def test_42_officer_cannot_view_unauthorized_checkpoint_history():
    """42. Officer cannot retrieve screening details for an unauthorized checkpoint via /history (403)."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    db = SessionLocal()
    unauth_log = None
    try:
        last_log = db.query(ScreeningLog).order_by(ScreeningLog.timestamp.desc()).first()
        prev_hash = last_log.record_hash if last_log else GENESIS_HASH
        unauth_id = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        rec_hash = compute_record_hash(
            record_id=unauth_id,
            timestamp_str=now,
            checkpoint_location="Jaigaon Remote Checkpost",
            officer_id="SSB-9999",
            document_type="PASSPORT",
            document_number="Z9988776",
            overall_risk_score=15.0,
            risk_level="LOW",
            officer_decision="PENDING",
            prev_log_hash=prev_hash
        )
        unauth_log = ScreeningLog(
            id=unauth_id,
            timestamp=now,
            checkpoint_id="CP-JAIGAON-99",
            checkpoint_location="Jaigaon Remote Checkpost",
            officer_id="SSB-9999",
            document_type="PASSPORT",
            document_number="Z9988776",
            holder_name="TEST TRAVELER",
            raw_document_image_path="",
            raw_live_photo_path="",
            extracted_data_json={},
            validation_flags_json=[],
            tampering_score=0.0,
            face_match_score=90.0,
            overall_risk_score=15.0,
            risk_level="LOW",
            officer_decision="PENDING",
            prev_log_hash=prev_hash,
            record_hash=rec_hash
        )
        db.add(unauth_log)
        db.commit()

        resp = client.get(
            f"/api/v1/screening/history/{unauth_id}",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert resp.status_code == 403
        assert "not authorized" in resp.json()["detail"].lower()
    finally:
        if unauth_log:
            db.delete(unauth_log)
            db.commit()
        db.close()


def test_43_path_traversal_in_analyze_forensics_rejected():
    """43. Passing an arbitrary filesystem path to /analyze-forensics is rejected (400)."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    resp = client.post(
        "/api/v1/screening/analyze-forensics",
        data={"document_path": "../../conftest.py"},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 400
    assert "invalid or unauthorized document path" in resp.json()["detail"].lower()


def test_44_path_traversal_in_verify_face_rejected():
    """44. Passing an arbitrary filesystem path to /verify-face is rejected (400)."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    resp = client.post(
        "/api/v1/screening/verify-face",
        data={"document_path": "../../../Windows/win.ini"},
        files={"live_photo": ("sample.jpg", b"\xff\xd8\xff\xe0" + b"\x00" * 50, "image/jpeg")},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 400
    assert "invalid or unauthorized document path" in resp.json()["detail"].lower()


def test_45_empty_file_upload_rejected():
    """45. Uploading an empty 0-byte file returns 400 Bad Request."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    resp = client.post(
        "/api/v1/screening/scan",
        data={"officer_id": "SSB-7741"},
        files={"document_file": ("empty.jpg", b"", "image/jpeg")},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 400
    assert "empty" in resp.json()["detail"].lower()


def test_46_officer_cannot_screen_at_unauthorized_checkpoint_id():
    """46. Officer assigned to Raxaul cannot screen at unauthorized checkpoint ID (CP-BANBASA-01)."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    resp = client.post(
        "/api/v1/screening/scan",
        data={"checkpoint_id": "CP-BANBASA-01"},
        files={"document_file": ("doc.jpg", b"\xff\xd8\xff\xe0" + b"\x00" * 50, "image/jpeg")},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 403
    assert "not authorized to screen documents at checkpoint" in resp.json()["detail"].lower()


def test_47_officer_cannot_screen_at_unauthorized_checkpoint_location():
    """47. Officer assigned to Raxaul cannot screen at unauthorized checkpoint location."""
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    resp = client.post(
        "/api/v1/screening/scan",
        data={"checkpoint_location": "Banbasa Border Outpost (Indo-Nepal)"},
        files={"document_file": ("doc.jpg", b"\xff\xd8\xff\xe0" + b"\x00" * 50, "image/jpeg")},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert resp.status_code == 403
    assert "not authorized to screen documents at checkpoint" in resp.json()["detail"].lower()


def test_48_officer_cannot_spoof_officer_id_in_screening_scan():
    """48. Client cannot override authenticated officer badge in screening scan; server binds authentic badge."""
    import cv2
    import numpy as np
    token, _ = create_raw_db_session("SSB-7741", "OFFICER")
    
    # Generate minimal valid JPEG
    img = np.zeros((100, 100, 3), dtype=np.uint8)
    _, buf = cv2.imencode(".jpg", img)
    valid_bytes = buf.tobytes()

    created_id = None
    try:
        resp = client.post(
            "/api/v1/screening/scan",
            data={
                "officer_id": "SSB-9999", # Attempted spoof
                "checkpoint_location": "Raxaul Checkpoint Unit A"
            },
            files={"document_file": ("doc.jpg", valid_bytes, "image/jpeg")},
            headers={"Authorization": f"Bearer {token}"}
        )
        assert resp.status_code == 200
        data = resp.json()
        created_id = data["screening_id"]

        db = SessionLocal()
        try:
            saved_log = db.query(ScreeningLog).filter(ScreeningLog.id == created_id).first()
            assert saved_log is not None
            assert saved_log.officer_id == "SSB-7741"  # Bound to authentic session identity
        finally:
            db.close()
    finally:
        if created_id:
            db = SessionLocal()
            try:
                log_to_del = db.query(ScreeningLog).filter(ScreeningLog.id == created_id).first()
                if log_to_del:
                    db.delete(log_to_del)
                    db.commit()
            finally:
                db.close()


def test_49_ephemeral_multi_instance_session_propagation():
    """49. Multi-instance ephemeral runtime (e.g. Vercel) auto-registers valid authentic JWT sessions."""
    os.environ["EPHEMERAL_MULTI_INSTANCE"] = "1"
    new_jti = str(uuid.uuid4())
    token = create_access_token({
        "sub": "SSB-7741",
        "role": "OFFICER",
    }, jti=new_jti)

    try:
        # Token arrives at an instance where new_jti is not yet in DB
        db = SessionLocal()
        try:
            assert db.query(AuthSession).filter(AuthSession.jti == new_jti).first() is None
        finally:
            db.close()

        resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert resp.status_code == 200
        assert resp.json()["badge_id"] == "SSB-7741"

        # Verify session was registered in local instance DB
        db = SessionLocal()
        try:
            session = db.query(AuthSession).filter(AuthSession.jti == new_jti).first()
            assert session is not None
            assert session.badge_id == "SSB-7741"
            assert session.revoked_at is None
        finally:
            db.close()
    finally:
        os.environ.pop("EPHEMERAL_MULTI_INSTANCE", None)
        # Clean up created session
        db = SessionLocal()
        try:
            db.query(AuthSession).filter(AuthSession.jti == new_jti).delete()
            db.commit()
        finally:
            db.close()


def test_50_ephemeral_multi_instance_revocation_enforced():
    """50. Multi-instance ephemeral runtime still strictly rejects revoked sessions."""
    os.environ["EPHEMERAL_MULTI_INSTANCE"] = "1"
    revoked_jti = str(uuid.uuid4())
    token = create_access_token({
        "sub": "SSB-7741",
        "role": "OFFICER",
    }, jti=revoked_jti)

    # Insert pre-revoked session
    db = SessionLocal()
    try:
        off = db.query(Officer).filter(Officer.badge_id == "SSB-7741").first()
        now = datetime.now(timezone.utc)
        db.add(AuthSession(
            jti=revoked_jti,
            officer_id=off.id,
            badge_id=off.badge_id,
            issued_at=now,
            expires_at=now + timedelta(hours=1),
            revoked_at=now,
            last_seen_at=now
        ))
        db.commit()
    finally:
        db.close()

    try:
        resp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert resp.status_code == 401
        assert "revoked" in resp.json()["detail"].lower()
    finally:
        os.environ.pop("EPHEMERAL_MULTI_INSTANCE", None)
        db = SessionLocal()
        try:
            db.query(AuthSession).filter(AuthSession.jti == revoked_jti).delete()
            db.commit()
        finally:
            db.close()


def test_51_analyst_permissions_and_boundaries():
    """51. Analyst can access read-only audit/analytics but cannot perform unauthorized mutations."""
    login_resp = client.post("/api/v1/auth/login", json={"badge_id": "SSB-5099", "password": "analyst123"})
    assert login_resp.status_code == 200
    analyst_token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {analyst_token}"}

    # 1. Profile retrieval succeeds
    me_resp = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["role"] == "ANALYST"

    # 2. Border-wide audit logs inspection succeeds
    logs_resp = client.get("/api/v1/audit/logs", headers=headers)
    assert logs_resp.status_code == 200
    assert isinstance(logs_resp.json(), list)

    # 3. Cryptographic chain verification succeeds
    chain_resp = client.get("/api/v1/audit/verify-chain", headers=headers)
    assert chain_resp.status_code == 200
    assert chain_resp.json()["valid"] is True

    # 4. Prohibited mutation: recording screening decision -> 403 Forbidden
    dec_resp = client.post(
        "/api/v1/screening/record-decision",
        json={"screening_id": "fake-id", "officer_decision": "CLEARED"},
        headers=headers
    )
    assert dec_resp.status_code == 403

    # 5. Prohibited mutation: adding blacklisted document -> 403 Forbidden
    black_resp = client.post(
        "/api/v1/reference/blacklist",
        json={"document_type": "PASSPORT", "document_number": "Z9999999", "reason": "Test"},
        headers=headers
    )
    assert black_resp.status_code == 403

    # 6. Prohibited mutation: creating personnel -> 403 Forbidden
    off_resp = client.post(
        "/api/v1/officers",
        json={"badge_id": "SSB-9999", "full_name": "Test", "role": "OFFICER", "password": "test"},
        headers=headers
    )
    assert off_resp.status_code == 403

    # 7. Crucial check: 403 responses did NOT destroy or log out the session
    after_resp = client.get("/api/v1/auth/me", headers=headers)
    assert after_resp.status_code == 200
    assert after_resp.json()["badge_id"] == "SSB-5099"



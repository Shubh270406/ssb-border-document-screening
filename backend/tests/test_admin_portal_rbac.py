import uuid
import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def get_auth_token(badge_id: str, password: str = "officer123"):
    resp = client.post("/api/v1/auth/login", json={"badge_id": badge_id, "password": password})
    assert resp.status_code == 200, f"Login failed for {badge_id}: {resp.json()}"
    return resp.json()["access_token"]

@pytest.fixture(scope="module")
def officer_token():
    return get_auth_token("SSB-7741", "officer123")

@pytest.fixture(scope="module")
def supervisor_token():
    return get_auth_token("SSB-1002", "super123")

@pytest.fixture(scope="module")
def analyst_token():
    return get_auth_token("SSB-5099", "analyst123")

@pytest.fixture(scope="module")
def admin_token():
    return get_auth_token("SSB-0001", "admin123")


# ==============================================================================
# 1. Unauthenticated Access Rejections (401)
# ==============================================================================

def test_unauthenticated_officers_endpoint():
    resp = client.get("/api/v1/officers")
    assert resp.status_code == 401

def test_unauthenticated_security_events_endpoint():
    resp = client.get("/api/v1/auth/security-events")
    assert resp.status_code == 401

def test_unauthenticated_reference_documents_endpoint():
    resp = client.get("/api/v1/reference/documents")
    assert resp.status_code == 401

def test_unauthenticated_create_checkpoint_endpoint():
    resp = client.post("/api/v1/checkpoints", json={
        "checkpoint_code": "CP-TEST-99",
        "name": "Test Checkpoint",
        "location": "Test Frontier",
        "state": "Bihar",
        "district": "Test",
        "status": "ACTIVE"
    })
    assert resp.status_code == 401


# ==============================================================================
# 2. Officer (Operational) RBAC Boundary Enforcements (403)
# ==============================================================================

def test_officer_forbidden_from_officers_registry(officer_token):
    resp = client.get("/api/v1/officers", headers={"Authorization": f"Bearer {officer_token}"})
    assert resp.status_code == 403
    assert "ADMIN" in resp.json()["detail"]

def test_officer_forbidden_from_security_events(officer_token):
    resp = client.get("/api/v1/auth/security-events", headers={"Authorization": f"Bearer {officer_token}"})
    assert resp.status_code == 403

def test_officer_forbidden_from_reference_documents(officer_token):
    resp = client.get("/api/v1/reference/documents", headers={"Authorization": f"Bearer {officer_token}"})
    assert resp.status_code == 403

def test_officer_forbidden_from_creating_checkpoint(officer_token):
    resp = client.post("/api/v1/checkpoints", json={
        "checkpoint_code": "CP-TEST-99",
        "name": "Test Checkpoint",
        "location": "Test Frontier",
        "state": "Bihar",
        "district": "Test",
        "status": "ACTIVE"
    }, headers={"Authorization": f"Bearer {officer_token}"})
    assert resp.status_code == 403

def test_officer_forbidden_from_updating_officer(officer_token):
    resp = client.patch("/api/v1/officers/dummy-id", json={"status": "SUSPENDED"}, headers={"Authorization": f"Bearer {officer_token}"})
    assert resp.status_code == 403


# ==============================================================================
# 3. Supervisor (Station Lead) RBAC Boundary Enforcements (403)
# ==============================================================================

def test_supervisor_forbidden_from_officers_registry(supervisor_token):
    resp = client.get("/api/v1/officers", headers={"Authorization": f"Bearer {supervisor_token}"})
    assert resp.status_code == 403

def test_supervisor_forbidden_from_security_events(supervisor_token):
    resp = client.get("/api/v1/auth/security-events", headers={"Authorization": f"Bearer {supervisor_token}"})
    assert resp.status_code == 403

def test_supervisor_forbidden_from_reference_documents(supervisor_token):
    resp = client.get("/api/v1/reference/documents", headers={"Authorization": f"Bearer {supervisor_token}"})
    assert resp.status_code == 403


# ==============================================================================
# 4. Analyst (Intelligence) RBAC Boundary Enforcements (403)
# ==============================================================================

def test_analyst_forbidden_from_officers_registry(analyst_token):
    resp = client.get("/api/v1/officers", headers={"Authorization": f"Bearer {analyst_token}"})
    assert resp.status_code == 403

def test_analyst_forbidden_from_security_events(analyst_token):
    resp = client.get("/api/v1/auth/security-events", headers={"Authorization": f"Bearer {analyst_token}"})
    assert resp.status_code == 403

def test_analyst_forbidden_from_reference_documents(analyst_token):
    resp = client.get("/api/v1/reference/documents", headers={"Authorization": f"Bearer {analyst_token}"})
    assert resp.status_code == 403


# ==============================================================================
# 5. Administrator Privileged Control Plane Access (200 OK)
# ==============================================================================

def test_admin_allowed_officers_registry(admin_token):
    resp = client.get("/api/v1/officers", headers={"Authorization": f"Bearer {admin_token}"})
    assert resp.status_code == 200
    officers = resp.json()
    assert isinstance(officers, list)
    assert len(officers) > 0
    badges = [o["badge_id"] for o in officers]
    assert "SSB-7741" in badges
    assert "SSB-0001" in badges

def test_admin_allowed_security_events(admin_token):
    resp = client.get("/api/v1/auth/security-events", headers={"Authorization": f"Bearer {admin_token}"})
    assert resp.status_code == 200
    events = resp.json()
    assert isinstance(events, list)

def test_admin_allowed_reference_documents(admin_token):
    resp = client.get("/api/v1/reference/documents", headers={"Authorization": f"Bearer {admin_token}"})
    assert resp.status_code == 200
    docs = resp.json()
    assert isinstance(docs, list)

def test_admin_allowed_operational_endpoints(admin_token):
    # Admin is not unnecessarily restricted from inspecting operational audit logs
    resp = client.get("/api/v1/audit/logs?limit=5", headers={"Authorization": f"Bearer {admin_token}"})
    assert resp.status_code == 200


# ==============================================================================
# 6. Admin Mutation & Revocation Integrity
# ==============================================================================

def test_revoked_admin_token_rejected(admin_token):
    # Logout the admin
    logout_resp = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {admin_token}"})
    assert logout_resp.status_code == 200

    # Subsequent admin request must fail with 401
    resp = client.get("/api/v1/officers", headers={"Authorization": f"Bearer {admin_token}"})
    assert resp.status_code == 401


# ==============================================================================
# 7. Admin Lookout Watchlist RBAC Enforcements (/reference/blacklist)
# ==============================================================================

def test_unauthenticated_blacklist_endpoints():
    get_resp = client.get("/api/v1/reference/blacklist")
    assert get_resp.status_code == 401
    post_resp = client.post("/api/v1/reference/blacklist", json={
        "document_type": "PASSPORT",
        "document_number": "T9999999",
        "reason": "Test"
    })
    assert post_resp.status_code == 401

def test_officer_forbidden_from_reading_blacklist(officer_token):
    resp = client.get("/api/v1/reference/blacklist", headers={"Authorization": f"Bearer {officer_token}"})
    assert resp.status_code == 403
    assert "ADMIN" in resp.json()["detail"]

def test_officer_forbidden_from_mutating_blacklist(officer_token):
    resp = client.post("/api/v1/reference/blacklist", json={
        "document_type": "PASSPORT",
        "document_number": "T9999991",
        "reason": "Unauthorized officer mutation"
    }, headers={"Authorization": f"Bearer {officer_token}"})
    assert resp.status_code == 403
    assert "ADMIN" in resp.json()["detail"]

def test_supervisor_forbidden_from_reading_blacklist(supervisor_token):
    resp = client.get("/api/v1/reference/blacklist", headers={"Authorization": f"Bearer {supervisor_token}"})
    assert resp.status_code == 403
    assert "ADMIN" in resp.json()["detail"]

def test_supervisor_forbidden_from_mutating_blacklist(supervisor_token):
    resp = client.post("/api/v1/reference/blacklist", json={
        "document_type": "PASSPORT",
        "document_number": "T9999992",
        "reason": "Unauthorized supervisor mutation"
    }, headers={"Authorization": f"Bearer {supervisor_token}"})
    assert resp.status_code == 403
    assert "ADMIN" in resp.json()["detail"]

def test_analyst_forbidden_from_reading_blacklist(analyst_token):
    resp = client.get("/api/v1/reference/blacklist", headers={"Authorization": f"Bearer {analyst_token}"})
    assert resp.status_code == 403
    assert "ADMIN" in resp.json()["detail"]

def test_analyst_forbidden_from_mutating_blacklist(analyst_token):
    resp = client.post("/api/v1/reference/blacklist", json={
        "document_type": "PASSPORT",
        "document_number": "T9999993",
        "reason": "Unauthorized analyst mutation"
    }, headers={"Authorization": f"Bearer {analyst_token}"})
    assert resp.status_code == 403
    assert "ADMIN" in resp.json()["detail"]

def test_admin_allowed_reading_blacklist():
    token = get_auth_token("SSB-0001", "admin123")
    resp = client.get("/api/v1/reference/blacklist?limit=10", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)

def test_admin_allowed_mutating_blacklist():
    token = get_auth_token("SSB-0001", "admin123")
    test_doc_num = f"Z{uuid.uuid4().hex[:7].upper()}"
    resp = client.post("/api/v1/reference/blacklist", json={
        "document_type": "PASSPORT",
        "document_number": test_doc_num,
        "holder_name": "TEST SUSPECT",
        "reason": "Automated security test entry"
    }, headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 201
    assert resp.json()["document_number"] == test_doc_num

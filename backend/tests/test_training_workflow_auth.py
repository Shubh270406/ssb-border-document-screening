import pytest
import time
from fastapi.testclient import TestClient
from app.main import app
from app.core.security import create_access_token, decode_access_token
from app.core.config import SECRET_KEY, ALGORITHM

client = TestClient(app)

def login_user(badge_id: str, password: str = "officer123"):
    res = client.post("/api/v1/auth/login", json={"badge_id": badge_id, "password": password})
    assert res.status_code == 200, f"Login failed for {badge_id}: {res.text}"
    return res.json()["access_token"]

def test_01_unauthenticated_scenarios_rejected():
    """Unauthenticated request to /screening/scenarios must return 401."""
    res = client.get("/api/v1/screening/scenarios")
    assert res.status_code == 401, f"Expected 401, got {res.status_code}: {res.text}"
    assert "detail" in res.json()

def test_02_officer_can_access_scenarios():
    """Authorized Officer can retrieve all 5 calibrated benchmark scenarios."""
    token = login_user("SSB-7741", "officer123")
    res = client.get("/api/v1/screening/scenarios", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200, f"Expected 200, got {res.status_code}"
    data = res.json()
    assert len(data) == 5
    scenario_keys = [s["key"] for s in data]
    assert "sc1" in scenario_keys
    assert "sc2" in scenario_keys
    assert "sc3" in scenario_keys
    assert "sc4" in scenario_keys
    assert "sc5" in scenario_keys
    labels = [s["label"] for s in data]
    assert "Genuine Passport" in labels
    assert "Tampered Photo" in labels
    assert "Face Mismatch" in labels
    assert "Blacklisted Record" in labels
    assert "Tampered Aadhaar" in labels

def test_03_supervisor_can_access_scenarios():
    """Supervisor can access screening scenarios."""
    token = login_user("SSB-1002", "super123")
    res = client.get("/api/v1/screening/scenarios", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200, f"Expected 200, got {res.status_code}"
    assert len(res.json()) == 5

def test_04_analyst_cannot_access_screening_scenarios():
    """Analyst role is restricted from screening operational endpoints (403 Forbidden)."""
    token = login_user("SSB-5099", "analyst123")
    res = client.get("/api/v1/screening/scenarios", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403, f"Expected 403 Forbidden for Analyst, got {res.status_code}"

def test_05_admin_can_access_scenarios():
    """Admin has full operational access including scenarios."""
    token = login_user("SSB-0001", "admin123")
    res = client.get("/api/v1/screening/scenarios", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200, f"Expected 200 for Admin, got {res.status_code}"
    assert len(res.json()) == 5

def test_06_unauthenticated_sample_retrieval_rejected():
    """Unauthenticated access to sample fixtures must return 401."""
    res = client.get("/api/v1/screening/scenarios/SCENARIO_1_GENUINE_PASSPORT/sample/document")
    assert res.status_code == 401

def test_07_authenticated_sample_retrieval_success():
    """Authenticated Officer can retrieve binary image blobs for valid scenarios."""
    token = login_user("SSB-7741", "officer123")
    res_doc = client.get(
        "/api/v1/screening/scenarios/sc1/sample/document",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res_doc.status_code == 200
    assert res_doc.headers.get("content-type") == "image/jpeg"
    assert len(res_doc.content) > 1000

    res_live = client.get(
        "/api/v1/screening/scenarios/scenario_1_genuine_passport/sample/live_photo",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res_live.status_code == 200
    assert res_live.headers.get("content-type") == "image/jpeg"
    assert len(res_live.content) > 1000

def test_08_sample_retrieval_path_traversal_rejected():
    """Path traversal in scenario key or sample type must be safely rejected with 400 or 404."""
    token = login_user("SSB-7741", "officer123")
    res_traversal = client.get(
        "/api/v1/screening/scenarios/../../etc/passwd/sample/document",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res_traversal.status_code in [400, 404]

    res_invalid_type = client.get(
        "/api/v1/screening/scenarios/sc1/sample/invalid_type",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res_invalid_type.status_code == 400

def test_09_revoked_session_token_rejected():
    """Logged out token session is revoked and cannot access scenarios."""
    token = login_user("SSB-7741", "officer123")
    logout_res = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert logout_res.status_code == 200

    # Request with revoked token should be rejected with 401
    res = client.get("/api/v1/screening/scenarios", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 401

def test_10_forged_jwt_token_rejected():
    """Forged JWT signature must return 401."""
    token = login_user("SSB-7741", "officer123")
    parts = token.split(".")
    forged_token = f"{parts[0]}.{parts[1]}.forgedsignature123"
    res = client.get("/api/v1/screening/scenarios", headers={"Authorization": f"Bearer {forged_token}"})
    assert res.status_code == 401

def test_11_ephemeral_multi_instance_repeated_auth_me():
    """10 sequential /auth/me calls succeed consistently across ephemeral simulation."""
    token = login_user("SSB-7741", "officer123")
    for i in range(10):
        res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 200, f"Call {i+1} failed: {res.status_code}"
        assert res.json()["badge_id"] == "SSB-7741"

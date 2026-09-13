import uuid
from datetime import datetime, timezone
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import SessionLocal
from app.db.models import ScreeningLog, Officer, ForensicReport
from app.core.audit_chain import compute_record_hash, GENESIS_HASH, verify_audit_chain

client = TestClient(app)

def get_auth_token(badge_id: str = "SSB-7741", password: str = "officer123"):
    resp = client.post("/api/v1/auth/login", json={"badge_id": badge_id, "password": password})
    assert resp.status_code == 200
    return resp.json()["access_token"]

def test_identical_timestamp_audit_cascade_and_verification():
    """
    Verifies that when multiple records share the exact same timestamp (subsecond collision),
    adjudicating an earlier record deterministically cascades through all subsequent records,
    leaving the cryptographic SHA-256 chain 100% verified.
    """
    db = SessionLocal()
    fixed_ts = datetime(2026, 9, 12, 12, 0, 0, tzinfo=timezone.utc)
    
    # Clean any prior test logs for test isolation
    db.query(ForensicReport).delete()
    db.query(ScreeningLog).delete()
    db.commit()

    id1 = "11111111-0000-0000-0000-000000000001"
    id2 = "22222222-0000-0000-0000-000000000002"
    id3 = "33333333-0000-0000-0000-000000000003"

    hash1 = compute_record_hash(id1, fixed_ts, "Raxaul Checkpoint Unit A", "SSB-7741", "PASSPORT", "P100001", 15.0, "LOW", "PENDING", GENESIS_HASH)
    hash2 = compute_record_hash(id2, fixed_ts, "Raxaul Checkpoint Unit A", "SSB-7741", "PASSPORT", "P100002", 20.0, "LOW", "PENDING", hash1)
    hash3 = compute_record_hash(id3, fixed_ts, "Raxaul Checkpoint Unit A", "SSB-7741", "PASSPORT", "P100003", 25.0, "LOW", "PENDING", hash2)

    log1 = ScreeningLog(
        id=id1, timestamp=fixed_ts, checkpoint_location="Raxaul Checkpoint Unit A",
        officer_id="SSB-7741", document_type="PASSPORT", document_number="P100001",
        overall_risk_score=15.0, risk_level="LOW", officer_decision="PENDING",
        prev_log_hash=GENESIS_HASH, record_hash=hash1, raw_document_image_path="", raw_live_photo_path="",
        extracted_data_json={}, validation_flags_json=[]
    )
    log2 = ScreeningLog(
        id=id2, timestamp=fixed_ts, checkpoint_location="Raxaul Checkpoint Unit A",
        officer_id="SSB-7741", document_type="PASSPORT", document_number="P100002",
        overall_risk_score=20.0, risk_level="LOW", officer_decision="PENDING",
        prev_log_hash=hash1, record_hash=hash2, raw_document_image_path="", raw_live_photo_path="",
        extracted_data_json={}, validation_flags_json=[]
    )
    log3 = ScreeningLog(
        id=id3, timestamp=fixed_ts, checkpoint_location="Raxaul Checkpoint Unit A",
        officer_id="SSB-7741", document_type="PASSPORT", document_number="P100003",
        overall_risk_score=25.0, risk_level="LOW", officer_decision="PENDING",
        prev_log_hash=hash2, record_hash=hash3, raw_document_image_path="", raw_live_photo_path="",
        extracted_data_json={}, validation_flags_json=[]
    )
    db.add_all([log1, log2, log3])
    db.commit()
    db.close()

    # Step 1: Verify chain before decision
    token = get_auth_token("SSB-7741", "officer123")
    verify_resp = client.get("/api/v1/audit/verify-chain", headers={"Authorization": f"Bearer {token}"})
    assert verify_resp.status_code == 200, f"Chain verify failed: {verify_resp.text}"
    vdata = verify_resp.json()
    assert vdata["valid"] is True
    assert vdata["records_checked"] == 3

    # Step 2: Officer adjudicates log1 (earliest record with identical timestamp to log2 and log3)
    dec_resp = client.post(
        "/api/v1/screening/record-decision",
        json={
            "screening_id": id1,
            "officer_decision": "APPROVED",
            "officer_notes": "Adjudication under timestamp collision test"
        },
        headers={"Authorization": f"Bearer {token}"}
    )
    assert dec_resp.status_code == 200, f"Decision failed: {dec_resp.text}"

    # Step 3: Verify chain cascade completed through all 3 identical-timestamp records
    verify_after = client.get("/api/v1/audit/verify-chain", headers={"Authorization": f"Bearer {token}"})
    assert verify_after.status_code == 200
    vdata_after = verify_after.json()
    assert vdata_after["valid"] is True
    assert vdata_after["chain_verified"] is True
    assert vdata_after["records_checked"] == 3
    assert vdata_after["error_count"] == 0

    # Step 4: Verify Officer can access verify-chain (returns 200, not 403)
    assert verify_after.status_code == 200

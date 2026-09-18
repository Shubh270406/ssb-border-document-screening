import json
import uuid
import cv2
import numpy as np
import pytest
from pathlib import Path
from conftest import AuthenticatedTestClient, issue_test_jwt
from app.main import app
from app.core.config import SAMPLE_DOCUMENTS_DIR
from app.services.biometrics.face_matcher import FaceMatcherService
from app.services.biometrics.liveness_detector import LivenessDetectorService
from app.services.ocr.ocr_engine import OCREngine
from app.services.ocr.aadhaar_parser import AadhaarParser
from app.services.ocr.passport_parser import PassportParser
from app.core.database import SessionLocal
from app.db.models import ScreeningLog

client_officer = AuthenticatedTestClient(app, role="OFFICER", badge_id="SSB-7741")
client_admin = AuthenticatedTestClient(app, role="ADMIN", badge_id="SSB-0001")

SAMPLE_PASSPORT = SAMPLE_DOCUMENTS_DIR / "sample_passport_genuine.jpg"
SAMPLE_TRAVELER = SAMPLE_DOCUMENTS_DIR / "sample_traveler_match.jpg"
SAMPLE_AADHAAR = SAMPLE_DOCUMENTS_DIR / "sample_aadhaar_genuine.jpg"


def _create_blank_image(width=400, height=300):
    """Creates a blank synthetic image with no human face."""
    img = np.full((height, width, 3), 220, dtype=np.uint8)
    cv2.putText(img, "OFFICIAL PASS NO PHOTO", (30, 150), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (40, 40, 40), 2)
    _, encoded = cv2.imencode(".jpg", img)
    return encoded.tobytes()


# ==============================================================================
# 1. Missing Document Face -> Fail Closed
# ==============================================================================
def test_missing_document_face_fails_closed():
    """When document face cannot be localized, similarity must be None and status DOCUMENT_FACE_UNAVAILABLE."""
    blank_doc_bytes = _create_blank_image()
    with open(SAMPLE_TRAVELER, "rb") as f_live:
        res = client_officer.post(
            "/api/v1/screening/scan",
            files={
                "document_file": ("no_face_doc.jpg", blank_doc_bytes, "image/jpeg"),
                "live_photo_file": ("traveler.jpg", f_live.read(), "image/jpeg"),
            },
            data={"checkpoint_location": "Raxaul Checkpoint"},
        )

    assert res.status_code == 200
    data = res.json()
    face_v = data["face_verification"]

    assert face_v["similarity_score"] is None
    assert face_v["match_status"] == "DOCUMENT_FACE_UNAVAILABLE"
    assert any(f["code"] == "DOCUMENT_FACE_UNAVAILABLE" for f in data["validation_flags"])
    # Must NOT trigger severe face mismatch penalty
    assert not any(f["code"] == "FACE_MISMATCH" for f in data["validation_flags"])


# ==============================================================================
# 2. Missing Live Face -> Fail Closed
# ==============================================================================
def test_missing_live_face_fails_closed():
    """When live photo has no detectable face, similarity must be None and status LIVE_FACE_NOT_DETECTED."""
    blank_live_bytes = _create_blank_image()
    with open(SAMPLE_PASSPORT, "rb") as f_doc:
        res = client_officer.post(
            "/api/v1/screening/scan",
            files={
                "document_file": ("passport.jpg", f_doc.read(), "image/jpeg"),
                "live_photo_file": ("no_face_live.jpg", blank_live_bytes, "image/jpeg"),
            },
            data={"checkpoint_location": "Raxaul Checkpoint"},
        )

    assert res.status_code == 200
    data = res.json()
    face_v = data["face_verification"]

    assert face_v["similarity_score"] is None
    assert face_v["match_status"] == "LIVE_FACE_NOT_DETECTED"
    assert any(f["code"] == "LIVE_FACE_NOT_DETECTED" for f in data["validation_flags"])


# ==============================================================================
# 3. Null Biometric Score -> No Arbitrary Crop Fallback
# ==============================================================================
def test_null_biometric_score_no_fabricated_percentage():
    """Direct service call must return None when either face crop is None. Never generate arbitrary numeric score."""
    face_service = FaceMatcherService()
    blank_img = np.full((300, 400, 3), 200, dtype=np.uint8)

    crop_none = face_service.crop_face(blank_img)
    assert crop_none is None, "Non-face image must return None, NEVER an arbitrary slice."

    # Direct similarity score calculation
    assert face_service.calculate_similarity_score(None, np.ones((96, 96, 3), dtype=np.uint8)) is None
    assert face_service.calculate_similarity_score(np.ones((96, 96, 3), dtype=np.uint8), None) is None
    assert face_service.calculate_similarity_score(None, None) is None


# ==============================================================================
# 4. No Blink -> Liveness Not Verified
# ==============================================================================
def test_no_blink_liveness_not_verified():
    """Telemetry with blinks < 4 must fail closed with liveness_passed = None and state INCOMPLETE."""
    liveness_service = LivenessDetectorService()
    sample_img = cv2.imread(str(SAMPLE_TRAVELER))

    telemetry = {
        "challengeTelemetry": {
            "center_verified": True,
            "turn_left_verified": True,
            "turn_right_verified": True,
            "return_center_verified": True,
            "blinks_verified_count": 2,  # Only 2 blinks!
        },
        "livenessVerified": False,
    }

    passed, msg, steps = liveness_service.verify_liveness(sample_img, telemetry)
    assert passed is None
    assert steps["state"] == "INCOMPLETE"
    assert steps["blink"] is False
    assert "4 blinks" in msg


# ==============================================================================
# 5. No Left Turn -> Liveness Not Verified
# ==============================================================================
def test_no_left_turn_liveness_not_verified():
    """Telemetry without verified left turn must fail closed."""
    liveness_service = LivenessDetectorService()
    sample_img = cv2.imread(str(SAMPLE_TRAVELER))

    telemetry = {
        "challengeTelemetry": {
            "center_verified": True,
            "turn_left_verified": False,
            "turn_right_verified": True,
            "return_center_verified": True,
            "blinks_verified_count": 4,
        },
        "livenessVerified": False,
    }

    passed, msg, steps = liveness_service.verify_liveness(sample_img, telemetry)
    assert passed is None
    assert steps["state"] == "INCOMPLETE"
    assert steps["turn_head"] is False


# ==============================================================================
# 6. No Right Turn -> Liveness Not Verified
# ==============================================================================
def test_no_right_turn_liveness_not_verified():
    """Telemetry without verified right turn must fail closed."""
    liveness_service = LivenessDetectorService()
    sample_img = cv2.imread(str(SAMPLE_TRAVELER))

    telemetry = {
        "challengeTelemetry": {
            "center_verified": True,
            "turn_left_verified": True,
            "turn_right_verified": False,
            "return_center_verified": True,
            "blinks_verified_count": 4,
        },
        "livenessVerified": False,
    }

    passed, msg, steps = liveness_service.verify_liveness(sample_img, telemetry)
    assert passed is None
    assert steps["state"] == "INCOMPLETE"
    assert steps["turn_head"] is False


# ==============================================================================
# 7. Missing Telemetry -> Liveness Not Verified
# ==============================================================================
def test_missing_telemetry_liveness_not_verified():
    """When liveness telemetry is None, verify_liveness must return None with state INCOMPLETE."""
    liveness_service = LivenessDetectorService()
    sample_img = cv2.imread(str(SAMPLE_TRAVELER))

    passed, msg, steps = liveness_service.verify_liveness(sample_img, None)
    assert passed is None
    assert steps["state"] == "INCOMPLETE"
    assert "incomplete" in msg.lower()


# ==============================================================================
# 8. Manual Override Provenance
# ==============================================================================
def test_manual_override_provenance():
    """Manual override must produce liveness_passed = None and state MANUAL_OVERRIDE, never pretending to be verified."""
    liveness_service = LivenessDetectorService()
    sample_img = cv2.imread(str(SAMPLE_TRAVELER))

    telemetry = {
        "is_manual_override": True,
        "verificationMethod": "MANUAL_OPERATOR_OVERRIDE_UNVERIFIED",
        "challengeTelemetry": {"is_manual_override": True},
    }

    passed, msg, steps = liveness_service.verify_liveness(sample_img, telemetry)
    assert passed is None
    assert steps["state"] == "MANUAL_OVERRIDE"
    assert "manual operator override" in msg.lower()


# ==============================================================================
# 9. Unknown Document != Passport
# ==============================================================================
def test_unknown_document_not_passport():
    """Documents with no passport/Aadhaar/DL/VoterID evidence must classify as UNKNOWN, never PASSPORT."""
    ocr_engine = OCREngine()
    blank_doc = np.full((600, 800, 3), 240, dtype=np.uint8)
    cv2.putText(blank_doc, "GENERIC MEMBERSHIP CARD XYZ", (50, 100), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 2)
    cv2.putText(blank_doc, "CARDHOLDER: JOHN DOE", (50, 200), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)

    result = ocr_engine.extract_document_data(blank_doc)
    assert result["document_type"] == "UNKNOWN", f"Expected UNKNOWN but got {result['document_type']}"
    assert any(f["code"] == "UNKNOWN_DOCUMENT_FORMAT" for f in result["validation_flags"])


# ==============================================================================
# 10. Aadhaar -> AadhaarParser
# ==============================================================================
def test_aadhaar_to_aadhaar_parser():
    """Aadhaar text lines must trigger AadhaarParser and NEVER PassportParser."""
    aadhaar_parser = AadhaarParser()
    passport_parser = PassportParser()

    aadhaar_lines = [
        "GOVERNMENT OF INDIA",
        "भारत सरकार",
        "Shubh Singh",
        "DOB: 27/04/2006",
        "Male",
        "5489 1234 5678",
    ]
    raw_text = "\n".join(aadhaar_lines)

    assert aadhaar_parser.detect(aadhaar_lines, raw_text) is True
    assert passport_parser.detect(aadhaar_lines, raw_text) is False


# ==============================================================================
# 11. Existing RBAC
# ==============================================================================
def test_rbac_authorization():
    """Officer role must be permitted for operational routes, but forbidden from admin-only routes."""
    # Officer can access operational checkpoints
    res_officer = client_officer.get("/api/v1/checkpoints")
    assert res_officer.status_code == 200

    # Officer forbidden from admin officer registry
    res_forbidden = client_officer.get("/api/v1/officers")
    assert res_forbidden.status_code == 403

    # Admin can access admin officer registry
    res_admin = client_admin.get("/api/v1/officers")
    assert res_admin.status_code == 200


# ==============================================================================
# 12. Checkpoint Authorization
# ==============================================================================
def test_checkpoint_authorization():
    """Screening requests automatically bind to the officer's authorized checkpoint."""
    with open(SAMPLE_PASSPORT, "rb") as f_doc:
        res = client_officer.post(
            "/api/v1/screening/scan",
            files={"document_file": ("passport.jpg", f_doc.read(), "image/jpeg")},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["checkpoint_location"] == "Jogbani Screening Unit"
    assert data["checkpoint_id"] is not None


# ==============================================================================
# 13. Authentication Token Security
# ==============================================================================
def test_authentication_token_security():
    """Unauthenticated requests without valid Bearer token must receive HTTP 401."""
    from starlette.testclient import TestClient
    unauth_client = TestClient(app)

    res = unauth_client.post("/api/v1/screening/scan")
    assert res.status_code == 401


# ==============================================================================
# 14. Audit SHA-256 Chain
# ==============================================================================
def test_audit_sha256_chain():
    """Screening log creation must establish valid cryptographic SHA-256 record_hash and prev_log_hash link."""
    with open(SAMPLE_PASSPORT, "rb") as f_doc:
        res = client_officer.post(
            "/api/v1/screening/scan",
            files={"document_file": ("passport.jpg", f_doc.read(), "image/jpeg")},
            data={"checkpoint_location": "Raxaul Checkpoint"},
        )
    assert res.status_code == 200
    data = res.json()

    screening_id = data["screening_id"]
    db = SessionLocal()
    try:
        log = db.query(ScreeningLog).filter(ScreeningLog.id == screening_id).first()
        assert log is not None
        assert log.record_hash is not None
        assert len(log.record_hash) == 64  # Valid SHA-256 hex string
        assert log.prev_log_hash is not None
    finally:
        db.close()

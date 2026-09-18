import pytest
from conftest import AuthenticatedTestClient
from pathlib import Path
from app.main import app
from app.core.config import SAMPLE_DOCUMENTS_DIR

client = AuthenticatedTestClient(app, role="OFFICER", badge_id="SSB-7741")

SAMPLE_DOC = SAMPLE_DOCUMENTS_DIR / "sample_passport_genuine.jpg"
SAMPLE_LIVE = SAMPLE_DOCUMENTS_DIR / "sample_traveler_match.jpg"

def test_mode_a_no_input_blocked():
    """MODE A: No document and no biometric must return HTTP 400."""
    res = client.post("/api/v1/screening/scan", data={
        "checkpoint_location": "Raxaul Checkpoint"
    })
    assert res.status_code == 400
    assert "Screening requires an identity document and/or traveler biometric input." in res.json()["detail"]

def test_mode_b_face_only_never_invents_document_data():
    """MODE B: Traveler biometric captured with NO document must NOT produce passport/document identity data."""
    assert SAMPLE_LIVE.exists(), f"Missing test fixture: {SAMPLE_LIVE}"

    with open(SAMPLE_LIVE, "rb") as f_live:
        res = client.post("/api/v1/screening/scan", files={
            "live_photo_file": ("traveler_face.jpg", f_live, "image/jpeg")
        }, data={
            "checkpoint_location": "Raxaul Checkpoint",
            "live_source": "camera"
        })

    assert res.status_code == 200
    data = res.json()

    # 1. Provenance and Mode
    assert data["screening_mode"] == "BIOMETRIC_ONLY"
    assert data["input_provenance"]["document"]["provided"] is False
    assert data["input_provenance"]["traveler"]["provided"] is True
    assert data["input_provenance"]["traveler"]["source"] == "camera"

    # 2. Document Data Provenance Invariant: Document data must NOT exist
    assert data["document_type"] == "NOT_PROVIDED"
    assert data["extracted_fields"] == {}
    assert data["raw_document_url"] is None

    # 3. Document Forensics must NOT be run
    assert data["tampering"]["overall_tampering_score"] == 0.0
    assert data["tampering"]["heatmap_url"] is None

    # 4. Biometrics
    assert data["face_verification"]["similarity_score"] is None
    assert data["face_verification"]["match_status"] == "NOT_RUN"
    assert data["face_verification"]["duplicate_identity_flag"] is False
    assert data["face_verification"]["liveness_passed"] is None  # Fail closed when telemetry is omitted

    # 5. Risk Assessment: Must NOT flag FACE_MISMATCH or document tampering
    flag_codes = [f["code"] for f in data["validation_flags"]]
    assert "FACE_MISMATCH" not in flag_codes
    assert "PHOTO_BOUNDARY_ANOMALY" not in flag_codes
    assert "MRZ_CHECKSUM_MISMATCH" not in flag_codes
    assert "PASSPORT_NUMBER_MISMATCH" not in flag_codes
    assert "DOB_MRZ_MISMATCH" not in flag_codes

    # 6. Reference Match: When no match is enrolled, must be None
    assert data["reference_match"] is None
    assert data["face_verification"]["reference_match_flag"] is False

def test_mode_b_with_enrolled_reference_match():
    """MODE B when traveler biometric matches an enrolled reference identity."""
    from app.core.database import SessionLocal
    from app.db.models import TravelerBiometric
    from app.services.biometrics.face_matcher import FaceMatcherService
    import uuid
    import cv2

    face_service = FaceMatcherService()
    img = cv2.imread(str(SAMPLE_LIVE))
    face_crop = face_service.crop_face(img)
    emb = face_service.compute_embedding(face_crop)

    db = SessionLocal()
    try:
        # Enroll test biometric with unique document number
        unique_doc = f"TEST_ENROLLED_{uuid.uuid4().hex[:6]}"
        test_bio = TravelerBiometric(
            id=str(uuid.uuid4()),
            document_number=unique_doc,
            holder_name="ENROLLED TRAVELER A",
            face_embedding=emb.tobytes(),
            embedding_engine=face_service.get_active_engine_name(),
            embedding_dimension=len(emb)
        )
        db.add(test_bio)
        db.commit()

        with open(SAMPLE_LIVE, "rb") as f_live:
            res = client.post("/api/v1/screening/scan", files={
                "live_photo_file": ("traveler_face.jpg", f_live, "image/jpeg")
            }, data={
                "checkpoint_location": "Raxaul Checkpoint",
                "live_source": "camera"
            })

        assert res.status_code == 200
        data = res.json()

        # Hard invariant: document is NOT PROVIDED even if reference matches
        assert data["document_type"] == "NOT_PROVIDED"
        assert data["extracted_fields"] == {}

        # Reference match is explicitly labeled
        assert data["reference_match"] is not None
        assert data["reference_match"]["source"] == "Synthetic Reference Database"
        assert "Biometric Cosine Similarity" in data["reference_match"]["match_basis"]
        assert data["reference_match"]["reference_holder_name"] == "ENROLLED TRAVELER A"
        assert data["reference_match"]["document_number_on_record"] == unique_doc
        assert data["face_verification"]["reference_match_flag"] is True
    finally:
        db.query(TravelerBiometric).filter(TravelerBiometric.document_number == unique_doc).delete()
        db.commit()
        db.close()

def test_mode_b_unlisted_face_low_risk():
    """MODE B with an unlisted face: No reference match, risk level is LOW."""
    sample_mismatch = SAMPLE_DOCUMENTS_DIR / "sample_traveler_mismatch.jpg"
    assert sample_mismatch.exists()

    with open(sample_mismatch, "rb") as f_live:
        res = client.post("/api/v1/screening/scan", files={
            "live_photo_file": ("neutral_traveler.jpg", f_live, "image/jpeg")
        }, data={
            "checkpoint_location": "Raxaul Checkpoint",
            "live_source": "camera"
        })

    assert res.status_code == 200
    data = res.json()
    assert data["screening_mode"] == "BIOMETRIC_ONLY"
    assert data["document_type"] == "NOT_PROVIDED"
    assert data["extracted_fields"] == {}
    assert data["risk_assessment"]["risk_level"] == "LOW"
    assert data["risk_assessment"]["overall_risk_score"] < 40.0
    assert data["face_verification"]["reference_match_flag"] is False
    assert data["face_verification"]["similarity_score"] is None
    assert data["face_verification"]["match_status"] == "NOT_RUN"

def test_mode_c_document_only_runs_ocr_and_forensics_no_biometrics():
    """MODE C: Document provided with NO traveler biometric."""
    assert SAMPLE_DOC.exists(), f"Missing test fixture: {SAMPLE_DOC}"

    with open(SAMPLE_DOC, "rb") as f_doc:
        res = client.post("/api/v1/screening/scan", files={
            "document_file": ("passport.jpg", f_doc, "image/jpeg")
        }, data={
            "checkpoint_location": "Raxaul Checkpoint",
            "document_source": "upload"
        })

    assert res.status_code == 200
    data = res.json()

    # 1. Mode and Provenance
    assert data["screening_mode"] == "DOCUMENT_ONLY"
    assert data["input_provenance"]["document"]["provided"] is True
    assert data["input_provenance"]["traveler"]["provided"] is False

    # 2. Document Pipeline must have run
    assert data["document_type"] == "PASSPORT"
    assert "passport_number" in data["extracted_fields"]
    assert data["raw_document_url"] is not None
    assert data["raw_live_photo_url"] is None

    # 3. Biometric Comparison must NOT be run
    assert data["face_verification"]["similarity_score"] is None
    assert data["face_verification"]["match_status"] == "NOT_RUN"

    # 4. Informational flag for missing biometric
    flag_codes = [f["code"] for f in data["validation_flags"]]
    assert "BIOMETRIC_NOT_PROVIDED" in flag_codes
    assert "FACE_MISMATCH" not in flag_codes

def test_mode_d_full_workflow():
    """MODE D: Both document and live traveler provided."""
    with open(SAMPLE_DOC, "rb") as f_doc, open(SAMPLE_LIVE, "rb") as f_live:
        res = client.post("/api/v1/screening/scan", files={
            "document_file": ("passport.jpg", f_doc, "image/jpeg"),
            "live_photo_file": ("traveler.jpg", f_live, "image/jpeg")
        }, data={
            "checkpoint_location": "Raxaul Checkpoint"
        })

    assert res.status_code == 200
    data = res.json()

    assert data["screening_mode"] == "FULL"
    assert data["document_type"] == "PASSPORT"
    assert data["face_verification"]["match_status"] in ["MATCH", "REVIEW", "MISMATCH"]
    assert data["face_verification"]["similarity_score"] is not None
    assert data["raw_document_url"] is not None
    assert data["raw_live_photo_url"] is not None

def test_synthetic_scenario_mode_flagged():
    """Test synthetic test scenario explicitly marked."""
    with open(SAMPLE_DOC, "rb") as f_doc, open(SAMPLE_LIVE, "rb") as f_live:
        res = client.post("/api/v1/screening/scan", files={
            "document_file": ("passport.jpg", f_doc, "image/jpeg"),
            "live_photo_file": ("traveler.jpg", f_live, "image/jpeg")
        }, data={
            "checkpoint_location": "Raxaul Checkpoint",
            "scenario_key": "genuine_passport"
        })

    assert res.status_code == 200
    data = res.json()

    assert data["screening_mode"] == "SYNTHETIC"
    assert data["scenario_key"] == "genuine_passport"
    assert data["input_provenance"]["screening_mode"] == "SYNTHETIC"

def test_camera_provenance_labels():
    """Verify document camera vs traveler camera source provenance labeling."""
    with open(SAMPLE_LIVE, "rb") as f_live:
        res = client.post("/api/v1/screening/scan", files={
            "live_photo_file": ("traveler.jpg", f_live, "image/jpeg")
        }, data={
            "checkpoint_location": "Raxaul Checkpoint",
            "live_source": "camera"
        })
    assert res.status_code == 200
    data = res.json()
    assert data["input_provenance"]["traveler"]["source"] == "camera"
    assert data["input_provenance"]["document"]["provided"] is False

    with open(SAMPLE_DOC, "rb") as f_doc:
        res = client.post("/api/v1/screening/scan", files={
            "document_file": ("passport.jpg", f_doc, "image/jpeg")
        }, data={
            "checkpoint_location": "Raxaul Checkpoint",
            "document_source": "camera"
        })
    assert res.status_code == 200
    data = res.json()
    assert data["input_provenance"]["document"]["source"] == "camera"
    assert data["input_provenance"]["traveler"]["provided"] is False

def test_duplicate_identity_requires_conflicting_record():
    """Verify duplicate identity is asserted only when enrolled face maps to a different document number."""
    from app.core.database import SessionLocal
    from app.db.models import TravelerBiometric
    from app.services.biometrics.face_matcher import FaceMatcherService
    import uuid
    import cv2

    face_service = FaceMatcherService()
    img = cv2.imread(str(SAMPLE_LIVE))
    face_crop = face_service.crop_face(img)
    emb = face_service.compute_embedding(face_crop)

    db = SessionLocal()
    unique_doc = f"CONFLICTING_DOC_{uuid.uuid4().hex[:6]}"
    try:
        # Enrol biometric under a conflicting document number
        test_bio = TravelerBiometric(
            id=str(uuid.uuid4()),
            document_number=unique_doc,
            holder_name="DUPLICATE PERSON",
            face_embedding=emb.tobytes(),
            embedding_engine=face_service.get_active_engine_name(),
            embedding_dimension=len(emb)
        )
        db.add(test_bio)
        db.commit()

        # In Mode B (no document presented): Duplicate identity is NEVER asserted
        with open(SAMPLE_LIVE, "rb") as f_live:
            res_b = client.post("/api/v1/screening/scan", files={
                "live_photo_file": ("traveler.jpg", f_live, "image/jpeg")
            }, data={"checkpoint_location": "Raxaul Checkpoint"})
        assert res_b.status_code == 200
        assert res_b.json()["face_verification"]["duplicate_identity_flag"] is False

        # In Mode D (full document presented with genuine passport P1234567 != CONFLICTING_DOC):
        # Duplicate identity CAN be detected if biometric matches the conflicting record
        with open(SAMPLE_DOC, "rb") as f_doc, open(SAMPLE_LIVE, "rb") as f_live:
            res_d = client.post("/api/v1/screening/scan", files={
                "document_file": ("passport.jpg", f_doc, "image/jpeg"),
                "live_photo_file": ("traveler.jpg", f_live, "image/jpeg")
            }, data={"checkpoint_location": "Raxaul Checkpoint"})
        assert res_d.status_code == 200
        data_d = res_d.json()
        assert data_d["face_verification"]["duplicate_identity_flag"] is True
        assert data_d["face_verification"]["duplicate_matched_doc"] in [unique_doc, "K9876543"]
    finally:
        db.query(TravelerBiometric).filter(TravelerBiometric.document_number == unique_doc).delete()
        db.commit()
        db.close()

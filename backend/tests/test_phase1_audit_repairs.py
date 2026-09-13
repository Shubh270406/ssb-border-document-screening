import pytest
from app.services.ocr.ocr_engine import OCREngine
from app.services.ocr.aadhaar_parser import AadhaarParser
from app.services.ocr.passport_parser import PassportParser
from app.services.ocr.voter_id_parser import VoterIDParser
from app.services.validation.reference_checker import check_blacklist
from app.services.risk.scoring_engine import RiskScoringEngine
from app.core.audit_chain import verify_audit_chain
from app.db.models import ScreeningLog, TravelerBiometric, BlacklistedDocument
from app.core.database import SessionLocal, Base, engine


import numpy as np


def test_ocr_engine_no_fake_fallback_on_empty():
    """OCR engine must return empty list on unreadable images without inventing fake identity records."""
    ocr = OCREngine()
    gray = np.zeros((100, 100), dtype=np.uint8)
    color = np.zeros((100, 100, 3), dtype=np.uint8)
    lines = ocr._run_ocr(gray, color)
    assert lines == []
    assert not any("K1234567" in l for l in lines)
    assert not any("SHUBHAM" in l for l in lines)


def test_parsers_no_fake_gender_address_defaults():
    """Parsers must not invent default gender MALE or default address New Delhi when fields are missing."""
    dummy_img = np.zeros((100, 100, 3), dtype=np.uint8)

    aadhaar_parser = AadhaarParser()
    parsed_aadhaar = aadhaar_parser.extract(dummy_img, ["GOVERNMENT OF INDIA", "1234 5678 9012"], "GOVERNMENT OF INDIA 1234 5678 9012")
    assert parsed_aadhaar["gender"]["value"] == "NOT_DETECTED"
    assert parsed_aadhaar["address"]["value"] == "NOT_DETECTED"

    voter_parser = VoterIDParser()
    parsed_voter = voter_parser.extract(dummy_img, ["ELECTION COMMISSION OF INDIA", "ABC1234567"], "ELECTION COMMISSION OF INDIA ABC1234567")
    assert parsed_voter["gender"]["value"] == "NOT_DETECTED"

    passport_parser = PassportParser()
    parsed_passport = passport_parser.extract(dummy_img, ["PASSPORT", "SAMPLE"], "PASSPORT SAMPLE")
    assert parsed_passport["gender"]["value"] == "NOT_DETECTED"
    assert parsed_passport["nationality"]["value"] == "NOT_DETECTED"


def test_exact_watchlist_lookup_no_substring_leakage():
    """Watchlist matching must be exact normalized matching to avoid false-positive leakage."""
    db = SessionLocal()
    try:
        # Create a test blacklisted document
        test_doc = "TESTWL9999"
        existing = db.query(BlacklistedDocument).filter(BlacklistedDocument.document_number == test_doc).first()
        if not existing:
            existing = BlacklistedDocument(
                document_number=test_doc,
                document_type="PASSPORT",
                reason="NATIONAL_SECURITY"
            )
            db.add(existing)
            db.commit()

        # Exact match should hit
        flags_exact = check_blacklist(db, document_number="TESTWL9999", document_type="PASSPORT")
        assert len(flags_exact) > 0
        assert any("TESTWL9999" in f["message"] for f in flags_exact)

        # Superstring document number containing TESTWL9999 must NOT match (no loose substring leakage)
        flags_super = check_blacklist(db, document_number="XTESTWL9999Y", document_type="PASSPORT")
        assert len(flags_super) == 0

        # Clean up
        db.delete(existing)
        db.commit()
    finally:
        db.close()


def test_risk_scoring_engine_document_only_mode():
    """In DOCUMENT_ONLY mode, liveness_passed=None must NOT trigger a failed liveness attack penalty."""
    engine = RiskScoringEngine()
    
    # In DOCUMENT_ONLY mode, biometric signals are not evaluated
    res = engine.evaluate_risk(
        validation_flags=[],
        tampering_score=5.0,
        face_match_score=0.0,
        liveness_passed=None,  # Not evaluated in document-only mode
        duplicate_flag=False,
        screening_mode="DOCUMENT_ONLY"
    )

    # Must produce valid system_recommendation
    assert "system_recommendation" in res
    assert res["system_recommendation"] in ["APPROVE", "ESCALATE", "REJECT"]
    # Score should be low risk since tampering is only 5.0 and flags are clean
    assert res["overall_risk_score"] < 30
    assert res["risk_level"] == "LOW"
    # Liveness must not be recorded as failed attack
    assert not any("LIVENESS" in str(f) for f in res.get("flags", []))


def test_zero_data_audit_chain_verification():
    """Empty audit ledger must return is_valid=True with zero records, not report chain compromise."""
    is_valid, msg, total, invalid_id = verify_audit_chain([])
    assert is_valid is True
    assert total == 0
    assert invalid_id is None
    assert "No audit transactions have been recorded yet" in msg
    assert "compromise" not in msg.lower()
    assert "broken" not in msg.lower()


def test_canonical_screening_log_fields():
    """ScreeningLog model must support canonical provenance and execution fields."""
    log = ScreeningLog(
        id="test_canonical_001",
        officer_id="SSB-TEST",
        checkpoint_location="Raxaul",
        checkpoint_id="CP-01",
        document_type="PASSPORT",
        document_number="P9999999",
        screening_mode="DOCUMENT_ONLY",
        is_synthetic=False,
        source_type="OPERATIONAL",
        system_recommendation="APPROVE",
        liveness_passed=None,
        biometric_match_status="NOT_RUN",
        record_hash="a" * 64,
        prev_log_hash="0" * 64,
        overall_risk_score=10.0,
        risk_level="LOW",
        officer_decision="APPROVE"
    )
    assert log.screening_mode == "DOCUMENT_ONLY"
    assert log.is_synthetic is False
    assert log.source_type == "OPERATIONAL"
    assert log.system_recommendation == "APPROVE"
    assert log.liveness_passed is None
    assert log.biometric_match_status == "NOT_RUN"

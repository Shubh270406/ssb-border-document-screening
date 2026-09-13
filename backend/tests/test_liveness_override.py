import numpy as np
import pytest
from app.services.biometrics.liveness_detector import LivenessDetectorService
from app.services.risk.scoring_engine import RiskScoringEngine, ValidationFlag

def test_manual_liveness_override_marked_unverified():
    """Manual operator override must return None (unverified), not True (fake verified) or False (spoofed)."""
    service = LivenessDetectorService()
    dummy_frame = np.ones((200, 200, 3), dtype=np.uint8) * 128
    
    passed, msg, steps = service.verify_liveness(
        dummy_frame,
        challenge_state={"livenessVerified": False, "telemetry": {}}
    )
    
    assert passed is None
    assert "manual operator override" in msg.lower()
    assert steps["state"] == "MANUAL_OVERRIDE"

def test_manual_liveness_override_not_penalized_as_spoofing():
    """Manual override must add an informational MEDIUM flag, not the 75.0 HIGH risk spoofing floor."""
    engine = RiskScoringEngine()
    
    summary = engine.evaluate_risk(
        validation_flags=[],
        tampering_score=10.0,
        face_match_score=85.0,
        liveness_passed=None,
        duplicate_flag=False,
        screening_mode="FULL",
        liveness_steps={"state": "MANUAL_OVERRIDE"}
    )
    
    assert summary["overall_risk_score"] < 65.0
    assert summary["risk_level"] in ["LOW", "MEDIUM"]
    flag_codes = [f.code for f in summary["flags"]]
    assert "LIVENESS_UNVERIFIED_OVERRIDE" in flag_codes
    assert "LIVENESS_FAILED" not in flag_codes

def test_failed_presentation_liveness_is_flagged_as_spoof():
    """True failed liveness (print attack / low texture) must trigger LIVENESS_FAILED and 75.0 floor."""
    engine = RiskScoringEngine()
    
    summary = engine.evaluate_risk(
        validation_flags=[],
        tampering_score=10.0,
        face_match_score=85.0,
        liveness_passed=False,
        duplicate_flag=False,
        screening_mode="FULL",
        liveness_steps={"state": "FAILED"}
    )
    
    assert summary["overall_risk_score"] >= 75.0
    assert summary["risk_level"] == "HIGH"
    flag_codes = [f.code for f in summary["flags"]]
    assert "LIVENESS_FAILED" in flag_codes
    assert "LIVENESS_UNVERIFIED_OVERRIDE" not in flag_codes

def test_document_only_liveness_none_not_penalized():
    """DOCUMENT_ONLY mode with liveness_passed=None must not trigger liveness or biometric penalties."""
    engine = RiskScoringEngine()
    
    summary = engine.evaluate_risk(
        validation_flags=[],
        tampering_score=10.0,
        face_match_score=0.0,
        liveness_passed=None,
        duplicate_flag=False,
        screening_mode="DOCUMENT_ONLY"
    )
    
    flag_codes = [f.code for f in summary["flags"]]
    assert "LIVENESS_FAILED" not in flag_codes
    assert "BIOMETRIC_NOT_PROVIDED" in flag_codes
    assert summary["overall_risk_score"] < 40.0

def test_simulated_liveness_telemetry_marked_unverified():
    """Simulated telemetry in training mode must return None (unverified), never True (verified)."""
    service = LivenessDetectorService()
    dummy_frame = np.ones((200, 200, 3), dtype=np.uint8) * 128
    
    passed, msg, steps = service.verify_liveness(
        dummy_frame,
        challenge_state={"is_simulated": True, "verificationMethod": "SIMULATED_TRAINING_UNVERIFIED"}
    )
    
    assert passed is None
    assert "simulated" in msg.lower()
    assert steps["state"] == "SIMULATED_UNVERIFIED"

def test_simulated_liveness_not_penalized_as_spoofing():
    """Simulated telemetry must be marked unverified without triggering the 75.0 spoofing floor."""
    engine = RiskScoringEngine()
    
    summary = engine.evaluate_risk(
        validation_flags=[],
        tampering_score=10.0,
        face_match_score=85.0,
        liveness_passed=None,
        duplicate_flag=False,
        screening_mode="FULL",
        liveness_steps={"state": "SIMULATED_UNVERIFIED"}
    )
    
    assert summary["overall_risk_score"] < 65.0
    assert summary["risk_level"] in ["LOW", "MEDIUM"]
    flag_codes = [f.code for f in summary["flags"]]
    assert "LIVENESS_FAILED" not in flag_codes

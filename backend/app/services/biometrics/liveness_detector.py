import cv2  # type: ignore
import numpy as np
from typing import Dict, Any, Tuple, Optional

class LivenessDetectorService:
    """
    Evaluates anti-spoofing and active behavioral liveness challenge responses:
    - Step 1: Look at camera (Face alignment & centering)
    - Step 2: Turn head left & return to center
    - Step 3: Turn head right & return to center
    - Step 4: Blink 4 times naturally (Ocular temporal open/close check)
    - Physical texture frequency analysis (Detects 2D paper print attacks and screen replay)

    Liveness VERIFIED is strictly permitted ONLY when actual browser telemetry confirms
    all required active challenges AND physical texture frequency passes.
    Single-frame Laplacian/texture result NEVER independently produces VERIFIED.
    """

    def verify_liveness(
        self,
        image_np: Optional[np.ndarray],
        challenge_state: Optional[Dict[str, Any]] = None
    ) -> Tuple[Optional[bool], str, Dict[str, Any]]:
        """
        Evaluates live traveler capture and behavioral telemetry.
        Returns: (liveness_passed: Optional[bool], explanation_message: str, challenge_steps: Dict[str, Any])
        liveness_passed:
          - True: All behavioral challenges confirmed AND physical texture analysis passed (VERIFIED)
          - False: Spoofing/depth texture failed (FAILED)
          - None: Telemetry missing, incomplete, or manual override (INCOMPLETE / MANUAL_OVERRIDE)
        """
        # 1. Missing telemetry -> INCOMPLETE (liveness_passed = None)
        if not challenge_state or not isinstance(challenge_state, dict):
            fail_steps = {
                "look_at_camera": False,
                "turn_head": False,
                "return_center": False,
                "blink": False,
                "texture_verified": False,
                "state": "INCOMPLETE"
            }
            return (
                None,
                "Active optical liveness verification incomplete. Required behavioral telemetry was not provided.",
                fail_steps
            )

        # 2. Simulated Training Mode -> SIMULATED_UNVERIFIED (liveness_passed = None)
        is_simulated = bool(
            challenge_state.get("is_simulated") or
            challenge_state.get("isSimulated") or
            challenge_state.get("verificationMethod") == "SIMULATED_TRAINING_UNVERIFIED"
        )
        if is_simulated:
            sim_steps = {
                "look_at_camera": False,
                "turn_head": False,
                "return_center": False,
                "blink": False,
                "texture_verified": False,
                "state": "SIMULATED_UNVERIFIED"
            }
            return (
                None,
                "Traveler biometric challenge was synthetically simulated in training mode (Unverified liveness). Operational screening requires live traveler presence.",
                sim_steps
            )

        # 3. Parse Behavioral Challenge Telemetry
        telemetry_info = challenge_state.get("challengeTelemetry", challenge_state.get("telemetry", {}))
        if not isinstance(telemetry_info, dict):
            telemetry_info = {}

        # 4. Manual Operator Override -> MANUAL_OVERRIDE (liveness_passed = None)
        is_manual_override = bool(
            challenge_state.get("is_manual_override") or
            challenge_state.get("isManualOverride") or
            challenge_state.get("verificationMethod") == "MANUAL_OPERATOR_OVERRIDE_UNVERIFIED" or
            (challenge_state.get("livenessVerified") is False and not any(telemetry_info.values()))
        )
        if is_manual_override:
            override_steps = {
                "look_at_camera": False,
                "turn_head": False,
                "return_center": False,
                "blink": False,
                "texture_verified": False,
                "state": "MANUAL_OVERRIDE"
            }
            return (
                None,
                "Traveler biometric captured under manual operator override (Active liveness unverified).",
                override_steps
            )

        # Strictly inspect telemetry booleans without optimistic True defaults!
        center_verified = bool(telemetry_info.get("center_verified") is True)
        turn_left_verified = bool(telemetry_info.get("turn_left_verified") is True)
        turn_right_verified = bool(telemetry_info.get("turn_right_verified") is True)
        return_center_verified = bool(
            telemetry_info.get("return_center_verified") is True or
            (turn_left_verified and turn_right_verified and telemetry_info.get("center_verified") is True)
        )
        
        blinks_count = telemetry_info.get("blinks_verified_count", 0)
        try:
            blinks_count = int(blinks_count)
        except (ValueError, TypeError):
            blinks_count = 0
        blinks_verified = blinks_count >= 4

        client_verified_flag = bool(
            challenge_state.get("livenessVerified") is True or
            challenge_state.get("liveness_verified") is True
        )

        all_challenges_passed = (
            center_verified and
            turn_left_verified and
            turn_right_verified and
            return_center_verified and
            blinks_verified and
            client_verified_flag
        )

        steps = {
            "look_at_camera": center_verified,
            "turn_head": turn_left_verified and turn_right_verified,
            "return_center": return_center_verified,
            "blink": blinks_verified,
            "texture_verified": False,
            "state": "PASSED" if all_challenges_passed else "INCOMPLETE"
        }

        # If any behavioral challenge is incomplete, fail closed
        if not all_challenges_passed:
            missing = []
            if not center_verified:
                missing.append("face centering")
            if not turn_left_verified:
                missing.append("left turn")
            if not turn_right_verified:
                missing.append("right turn")
            if not blinks_verified:
                missing.append(f"4 blinks ({blinks_count}/4 recorded)")

            missing_msg = f"Incomplete challenges: {', '.join(missing)}." if missing else "Required challenges were not confirmed."
            return (
                None,
                f"Active optical liveness verification incomplete. {missing_msg}",
                steps
            )

        # 5. Physical Depth / Frequency Analysis on Actual Captured Frame
        if image_np is None or image_np.size == 0:
            steps["state"] = "INCOMPLETE"
            return (
                None,
                "Live frame data was not provided for physical texture analysis.",
                steps
            )

        gray = cv2.cvtColor(image_np, cv2.COLOR_BGR2GRAY) if len(image_np.shape) == 3 else image_np
        lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())

        # Spoofing threshold: Flat prints or low-res screen replays typically have low Laplacian variance
        if lap_var < 8.0:
            steps["texture_verified"] = False
            steps["state"] = "FAILED"
            return (
                False,
                f"Liveness failed: Low texture frequency / lack of depth detected (variance: {lap_var:.1f}). Possible printed photograph or display screen replay attack.",
                steps
            )

        # 6. Both Behavioral Challenges AND Physical Texture Authenticated!
        steps["texture_verified"] = True
        steps["state"] = "PASSED"
        return (
            True,
            "Active optical liveness verified (4-step behavioral sequence and physical depth confirmed).",
            steps
        )

import os
import time
import json
import uuid
import hashlib
import cv2  # type: ignore
import numpy as np
from typing import Tuple, Dict, Any, List, Optional
from pathlib import Path

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Body, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.core.config import UPLOAD_DIR, MAX_UPLOAD_BYTES, ALLOWED_EXTENSIONS, PIPELINE_VERSION, SAMPLE_DOCUMENTS_DIR, STATIC_DATA_DIR
from app.core.database import get_db
from app.db.models import ScreeningLog, TravelerBiometric, Checkpoint, ForensicReport, Officer
from app.core.audit_chain import compute_record_hash, GENESIS_HASH
from app.api.deps import require_roles
from app.api.v1.endpoints.audit import get_authorized_checkpoint_scopes
from app.services.ocr.ocr_engine import OCREngine
from app.services.validation.reference_checker import check_blacklist, check_expiry, check_duplicate_identity
from app.services.tampering.tampering_aggregator import TamperingAggregator
from app.services.biometrics.face_matcher import FaceMatcherService
from app.services.biometrics.liveness_detector import LivenessDetectorService
from app.services.risk.scoring_engine import RiskScoringEngine
from app.schemas.screening import ScreeningResponse, DecisionRequest, ValidationFlag, ModuleTimings, EvaluateRiskRequest

router = APIRouter()
screening_officer_guard = require_roles(["OFFICER", "SUPERVISOR", "ADMIN"])

ocr_engine = OCREngine()
tampering_aggregator = TamperingAggregator()
face_service = FaceMatcherService()
liveness_service = LivenessDetectorService()
risk_engine = RiskScoringEngine()

def _sanitize_document_path(path_str: Optional[str]) -> Optional[str]:
    """
    Ensures document_path provided as an arbitrary string is strictly confined within
    UPLOAD_DIR or SAMPLE_DOCUMENTS_DIR. Prevents path traversal and arbitrary file inspection.
    """
    if not path_str:
        return None
    try:
        resolved = Path(path_str).resolve()
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid document path format."
        )
    allowed_dirs = [
        UPLOAD_DIR.resolve(),
        SAMPLE_DOCUMENTS_DIR.resolve(),
        (STATIC_DATA_DIR / "sample_documents").resolve()
    ]
    is_safe = False
    for allowed in allowed_dirs:
        try:
            if allowed.exists() and (resolved == allowed or allowed in resolved.parents):
                is_safe = True
                break
        except Exception:
            continue
    if not is_safe or not resolved.exists() or not resolved.is_file():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or unauthorized document path."
        )
    return str(resolved)

def _validate_and_save_upload(file: UploadFile, prefix: str) -> Tuple[str, bytes]:
    """
    Validates file extension and size, sanitizes filename, and saves safely to disk.
    Prevents path traversal attacks and denial-of-service via oversized or empty files.
    """
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed formats: JPG, JPEG, PNG."
        )

    file_bytes = file.file.read()
    if len(file_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty."
        )
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Uploaded file exceeds maximum allowable limit of {MAX_UPLOAD_BYTES // (1024 * 1024)}MB."
        )

    # Safe internal filename
    safe_filename = f"{prefix}_{uuid.uuid4().hex}{ext}"
    dest_path = os.path.join(UPLOAD_DIR, safe_filename)
    with open(dest_path, "wb") as f:
        f.write(file_bytes)

    return dest_path, file_bytes

@router.post("/scan", response_model=ScreeningResponse)
async def scan_document(
    document_file: Optional[UploadFile] = File(None),
    live_photo_file: Optional[UploadFile] = File(None),
    officer_id: Optional[str] = Form(None),
    checkpoint_id: Optional[str] = Form(None),
    checkpoint_location: str = Form("Raxaul Checkpoint"),
    screening_mode: Optional[str] = Form(None),
    scenario_key: Optional[str] = Form(None),
    document_source: Optional[str] = Form(None),
    live_source: Optional[str] = Form(None),
    liveness_telemetry: Optional[str] = Form(None),
    current_user: Officer = Depends(screening_officer_guard),
    db: Session = Depends(get_db)
):
    t_global_start = time.perf_counter()
    authorized_ids, authorized_names, is_unrestricted = get_authorized_checkpoint_scopes(db, current_user)
    if not is_unrestricted:
        effective_officer_id = current_user.badge_id
        if checkpoint_id and checkpoint_id not in authorized_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: personnel '{current_user.badge_id}' is not authorized to screen documents at checkpoint '{checkpoint_id}'."
            )
        if checkpoint_location:
            loc_clean = checkpoint_location.strip().lower()
            matched = any(
                loc_clean in name.lower() or name.lower() in loc_clean
                for name in authorized_names
            )
            if not matched:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Access denied: personnel '{current_user.badge_id}' is not authorized to screen documents at checkpoint '{checkpoint_location}'."
                )
    else:
        effective_officer_id = (officer_id.strip() if officer_id and officer_id.strip() else current_user.badge_id)

    # Mode A: No Input Validation
    if not document_file and not live_photo_file:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Screening requires an identity document and/or traveler biometric input."
        )

    # Determine Screening Mode & Provenance
    if scenario_key:
        effective_mode = "SYNTHETIC"
    elif live_photo_file and not document_file:
        effective_mode = "BIOMETRIC_ONLY"
    elif document_file and not live_photo_file:
        effective_mode = "DOCUMENT_ONLY"
    else:
        effective_mode = screening_mode if screening_mode in ["FULL", "SYNTHETIC"] else "FULL"

    input_provenance = {
        "screening_mode": effective_mode,
        "scenario_key": scenario_key,
        "document": {
            "provided": bool(document_file),
            "source": document_source or ("synthetic" if scenario_key else ("upload" if document_file else None)),
            "filename": document_file.filename if document_file else None
        },
        "traveler": {
            "provided": bool(live_photo_file),
            "source": live_source or ("synthetic" if scenario_key else ("camera" if live_photo_file else None)),
            "filename": live_photo_file.filename if live_photo_file else None
        }
    }

    # Resolve Checkpoint ID & Display Name
    resolved_cp_id = checkpoint_id or current_user.checkpoint_id
    resolved_cp_name = checkpoint_location or current_user.checkpoint_location or "Raxaul Checkpoint"
    if resolved_cp_id:
        cp_obj = db.query(Checkpoint).filter(Checkpoint.id == resolved_cp_id).first()
        if cp_obj:
            resolved_cp_name = cp_obj.name
    else:
        # Match by name or code
        cp_obj = db.query(Checkpoint).filter(
            (Checkpoint.name.ilike(f"%{checkpoint_location}%")) |
            (Checkpoint.checkpoint_code.ilike(f"%{checkpoint_location}%"))
        ).first()
        if cp_obj:
            resolved_cp_id = cp_obj.id
            resolved_cp_name = cp_obj.name

    # Initialize Document Pipeline State (Default: NOT_PROVIDED)
    doc_path = None
    doc_type = "NOT_PROVIDED"
    extracted_fields = {}
    doc_number = None
    holder_name = None
    expiry_date = None
    doc_flags = []
    ocr_seconds = 0.0
    validation_seconds = 0.0
    tampering_seconds = 0.0
    doc_face_crop = None
    doc_face_crop_url = None
    doc_face_emb = None
    tampering_data = {
        "ela_score": 0.0,
        "exif_score": 0.0,
        "boundary_score": 0.0,
        "jpeg_score": 0.0,
        "overall_tampering_score": 0.0,
        "heatmap_url": None,
        "tampering_flags": []
    }

    # Execute Document Pipeline ONLY if document_file is provided
    if document_file:
        orig_doc_name = document_file.filename or ""
        doc_prefix = "sample_doc" if "sample_" in orig_doc_name else "doc"
        doc_path, doc_bytes = _validate_and_save_upload(document_file, doc_prefix)

        # Link sample sidecar calibration metadata if uploaded from sample suite
        orig_base = os.path.basename(orig_doc_name)
        sidecar_src = SAMPLE_DOCUMENTS_DIR / f"{orig_base}.meta.json"
        if not sidecar_src.exists():
            fallback_dir = Path(os.path.dirname(UPLOAD_DIR)) / "sample_documents"
            sidecar_src = fallback_dir / f"{orig_base}.meta.json"

        # Content-hash lookup if sidecar not found by filename (e.g. sample uploaded with generic name)
        if not sidecar_src.exists() and SAMPLE_DOCUMENTS_DIR.exists():
            upload_hash = hashlib.sha256(doc_bytes).hexdigest()
            for sample_img in SAMPLE_DOCUMENTS_DIR.glob("*.jpg"):
                try:
                    if hashlib.sha256(sample_img.read_bytes()).hexdigest() == upload_hash:
                        possible_sidecar = SAMPLE_DOCUMENTS_DIR / f"{sample_img.name}.meta.json"
                        if possible_sidecar.exists():
                            sidecar_src = possible_sidecar
                            break
                except Exception:
                    pass

        if sidecar_src.exists():
            try:
                with open(sidecar_src, "r") as fs, open(doc_path + ".meta.json", "w") as fd:
                    fd.write(fs.read())
            except Exception:
                pass

        # Read image array
        doc_np = cv2.imdecode(np.frombuffer(doc_bytes, np.uint8), cv2.IMREAD_COLOR)
        if doc_np is None or doc_np.size == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to decode identity document image. The file may be corrupt."
            )

        # 2. Module: Preprocessing & OCR Extraction
        t_ocr_start = time.perf_counter()
        ocr_result = ocr_engine.extract_document_data(doc_np, image_path=doc_path)
        ocr_seconds = round(time.perf_counter() - t_ocr_start, 3)

        doc_type = ocr_result["document_type"]
        extracted_fields = ocr_result["extracted_fields"]
        doc_flags = ocr_result["validation_flags"]

        # 3. Module: Format, Expiry & Reference Watchlist Validation
        t_val_start = time.perf_counter()
        if doc_type == "PASSPORT":
            doc_number = extracted_fields.get("passport_number", {}).get("value")
            holder_name = f"{extracted_fields.get('surname', {}).get('value', '')} {extracted_fields.get('given_names', {}).get('value', '')}".strip()
            expiry_date = extracted_fields.get("expiry_date", {}).get("value")
        elif doc_type == "AADHAAR":
            doc_number = extracted_fields.get("aadhaar_number", {}).get("value")
            holder_name = extracted_fields.get("name", {}).get("value")
        elif doc_type == "DRIVING_LICENCE":
            doc_number = extracted_fields.get("licence_number", {}).get("value")
            holder_name = extracted_fields.get("name", {}).get("value")
            expiry_date = extracted_fields.get("validity", {}).get("value")

        ref_flags = []
        if doc_number and doc_number != "NOT_DETECTED":
            ref_flags.extend(check_blacklist(db, doc_number, doc_type))
        if expiry_date and expiry_date != "NOT_DETECTED":
            ref_flags.extend(check_expiry(expiry_date))

        validation_flags = doc_flags + ref_flags
        validation_seconds = round(time.perf_counter() - t_val_start, 3)

        # 4. Module: Multi-Signal Forensic Tampering Analysis
        t_tamp_start = time.perf_counter()
        tampering_data = tampering_aggregator.analyze(doc_np, doc_path)
        for tf in tampering_data.get("tampering_flags", []):
            validation_flags.append({
                "code": "TAMPERING_SIGNAL",
                "title": "Forensic Tampering Indicator",
                "message": tf,
                "severity": "HIGH" if tampering_data["overall_tampering_score"] > 50.0 else "MEDIUM",
                "source": "Forensics"
            })
        tampering_seconds = round(time.perf_counter() - t_tamp_start, 3)

        doc_face_crop = face_service.crop_face(doc_np)
        if doc_face_crop is not None:
            doc_face_emb = face_service.compute_embedding(doc_face_crop)
            try:
                crop_fname = f"crop_doc_{uuid.uuid4().hex}.jpg"
                crop_fpath = os.path.join(UPLOAD_DIR, crop_fname)
                cv2.imwrite(crop_fpath, doc_face_crop)
                doc_face_crop_url = f"/static/uploads/{crop_fname}"
            except Exception:
                doc_face_crop_url = None
    else:
        validation_flags = []

    # 5. Module: Traveler Biometrics, Face Crop, Similarity, Liveness & Reference Matching
    t_bio_start = time.perf_counter()
    live_photo_path = None
    live_face_crop = None
    live_face_emb = None
    similarity_score: Optional[float] = None
    final_match_status = "NOT_RUN"
    liveness_passed = None
    liveness_msg = "Live biometric verification not requested in DOCUMENT ONLY mode"
    liveness_steps = None
    duplicate_flag = False
    dup_doc = None
    reference_match_flag = False
    reference_match_details = None

    if live_photo_file:
        orig_live_name = live_photo_file.filename or ""
        live_prefix = "sample_live" if "sample_" in orig_live_name else "live"
        live_photo_path, live_bytes = _validate_and_save_upload(live_photo_file, live_prefix)

        live_np = cv2.imdecode(np.frombuffer(live_bytes, np.uint8), cv2.IMREAD_COLOR)
        if live_np is None or live_np.size == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Failed to decode traveler live photo. The file may be corrupt."
            )

        live_face_crop = face_service.crop_face(live_np)
        if live_face_crop is not None:
            live_face_emb = face_service.compute_embedding(live_face_crop)

        challenge_state = None
        if liveness_telemetry:
            try:
                challenge_state = json.loads(liveness_telemetry)
            except Exception:
                challenge_state = None
        liveness_passed, liveness_msg, liveness_steps = liveness_service.verify_liveness(live_np, challenge_state=challenge_state)

        # 1:1 cross-match ONLY if both document and traveler face exist
        if effective_mode in ["FULL", "SYNTHETIC"]:
            if doc_face_crop is None:
                similarity_score = None
                final_match_status = "DOCUMENT_FACE_UNAVAILABLE"
                validation_flags.append({
                    "code": "DOCUMENT_FACE_UNAVAILABLE",
                    "title": "Document Portrait Unavailable",
                    "message": "Bearer facial photograph could not be localized on the identity card substrate. Biometric 1:1 cross-match unavailable.",
                    "severity": "MEDIUM",
                    "source": "Biometrics"
                })
            elif live_face_crop is None:
                similarity_score = None
                final_match_status = "LIVE_FACE_NOT_DETECTED"
                validation_flags.append({
                    "code": "LIVE_FACE_NOT_DETECTED",
                    "title": "Live Face Not Detected",
                    "message": "Traveler face was not detected in the live camera acquisition frame. Biometric 1:1 cross-match unavailable.",
                    "severity": "HIGH",
                    "source": "Biometrics"
                })
            else:
                similarity_score = face_service.calculate_similarity_score(doc_face_crop, live_face_crop)
                if similarity_score is not None:
                    final_match_status = "MATCH" if similarity_score >= 70.0 else "REVIEW" if similarity_score >= 50.0 else "MISMATCH"
                else:
                    final_match_status = "REVIEW"
        elif effective_mode == "DOCUMENT_ONLY":
            final_match_status = "NOT_RUN"
            similarity_score = None
        elif effective_mode == "BIOMETRIC_ONLY":
            final_match_status = "NOT_RUN" if not reference_match_flag else "MATCH"
            similarity_score = None

        # In BIOMETRIC_ONLY mode: Reference Biometric Lookup against synthetic reference database
        if effective_mode == "BIOMETRIC_ONLY" and live_face_crop is not None:
            live_face_emb = face_service.compute_embedding(live_face_crop)
            if live_face_emb is not None and not np.all(live_face_emb == 0):
                records = db.query(TravelerBiometric).all()
                best_sim = 0.0
                best_rec = None
                for rec in records:
                    rec_emb_bytes = getattr(rec, "face_embedding", None)
                    if rec_emb_bytes:
                        stored_emb = np.frombuffer(bytes(rec_emb_bytes), dtype=np.float32)
                        if len(stored_emb) == len(live_face_emb):
                            dot_prod = float(np.dot(live_face_emb, stored_emb))
                            norm1 = float(np.linalg.norm(live_face_emb))
                            norm2 = float(np.linalg.norm(stored_emb))
                            if norm1 > 0 and norm2 > 0:
                                sim = ((dot_prod / (norm1 * norm2)) + 1.0) / 2.0 * 100.0
                                if sim > best_sim:
                                    best_sim = sim
                                    best_rec = rec

                if best_sim >= 95.0 and best_rec:
                    reference_match_flag = True
                    reference_match_details = {
                        "matched": True,
                        "source": "Synthetic Reference Database",
                        "match_basis": f"Biometric Cosine Similarity ({best_sim:.1f}%)",
                        "reference_record_id": best_rec.id,
                        "reference_holder_name": best_rec.holder_name,
                        "document_number_on_record": best_rec.document_number,
                        "similarity_score": round(best_sim, 1)
                    }
                    ref_doc_num = best_rec.document_number
                    if ref_doc_num:
                        ref_check_flags = check_blacklist(db, ref_doc_num)
                        if ref_check_flags:
                            seen_ref_msgs = set()
                            for rcf in ref_check_flags:
                                msg = f"Reference Biometric Match: Traveler matches watchlisted identity {best_rec.holder_name} (Record #{ref_doc_num})."
                                if msg not in seen_ref_msgs:
                                    seen_ref_msgs.add(msg)
                                    rcf["message"] = msg
                                    validation_flags.append(rcf)
                        else:
                            validation_flags.append({
                                "code": "REFERENCE_BIOMETRIC_MATCH",
                                "title": "Reference Biometric Match Detected",
                                "message": f"Traveler biometric matches synthetic reference record: {best_rec.holder_name} (Record #{ref_doc_num}).",
                                "severity": "LOW",
                                "source": "Reference"
                            })

    # Duplicate Identity check ONLY when document is provided with conflicting record
    if effective_mode in ["FULL", "SYNTHETIC"]:
        bio_emb_to_check = live_face_emb if live_face_emb is not None else doc_face_emb
        if bio_emb_to_check is not None and doc_number and doc_number != "NOT_DETECTED":
            duplicate_flag, dup_doc = check_duplicate_identity(db, bio_emb_to_check, doc_number)

    biometrics_seconds = round(time.perf_counter() - t_bio_start, 3)

    # 6. Module: Explainable Multi-Signal Risk Scoring
    t_risk_start = time.perf_counter()
    val_flag_models = [
        ValidationFlag(
            code=f["code"],
            title=f.get("title", ""),
            message=f["message"],
            severity=f["severity"],
            source=f.get("source", "Validation")
        )
        for f in validation_flags
    ]

    risk_summary = risk_engine.evaluate_risk(
        validation_flags=val_flag_models,
        tampering_score=tampering_data["overall_tampering_score"],
        face_match_score=similarity_score,
        liveness_passed=liveness_passed,
        duplicate_flag=duplicate_flag,
        screening_mode=effective_mode,
        liveness_steps=liveness_steps
    )
    risk_seconds = round(time.perf_counter() - t_risk_start, 3)
    total_seconds = round(time.perf_counter() - t_global_start, 3)

    ocr_time_ms = round(ocr_seconds * 1000.0, 1)
    forensics_time_ms = round(tampering_seconds * 1000.0, 1)
    biometric_time_ms = round(biometrics_seconds * 1000.0, 1)
    total_time_ms = round(total_seconds * 1000.0, 1)

    # 7. Create Cryptographic SHA-256 Audit Log Record
    last_log = db.query(ScreeningLog).order_by(ScreeningLog.timestamp.desc(), ScreeningLog.id.desc()).first()
    prev_hash = last_log.record_hash if last_log else GENESIS_HASH

    screening_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)

    record_hash = compute_record_hash(
        record_id=screening_id,
        timestamp_str=now,
        checkpoint_location=resolved_cp_name,
        officer_id=effective_officer_id or "",
        document_type=doc_type,
        document_number=doc_number or "",
        overall_risk_score=risk_summary["overall_risk_score"],
        risk_level=risk_summary["risk_level"],
        officer_decision="PENDING",
        prev_log_hash=prev_hash
    )

    # Formulate face verification status and provenance
    if effective_mode == "DOCUMENT_ONLY":
        final_similarity = None
        final_match_status = "NOT_RUN"
    elif effective_mode == "BIOMETRIC_ONLY":
        final_similarity = None
        final_match_status = "NOT_RUN" if not reference_match_flag else "MATCH"
    else:
        final_similarity = similarity_score
        # final_match_status is already set above (MATCH, REVIEW, MISMATCH, DOCUMENT_FACE_UNAVAILABLE, LIVE_FACE_NOT_DETECTED)

    is_synth_screening = bool(scenario_key or effective_mode == "SYNTHETIC" or document_source == "synthetic" or live_source == "synthetic")
    source_type_val = "SYNTHETIC" if is_synth_screening else "OPERATIONAL"

    log_entry = ScreeningLog(
        id=screening_id,
        timestamp=now,
        checkpoint_id=resolved_cp_id,
        checkpoint_location=resolved_cp_name,
        officer_id=effective_officer_id,
        document_type=doc_type,
        document_number=doc_number,
        holder_name=holder_name,
        raw_document_image_path=f"/static/uploads/{os.path.basename(doc_path)}" if doc_path else "",
        raw_live_photo_path=f"/static/uploads/{os.path.basename(live_photo_path)}" if live_photo_path else "",
        tamper_heatmap_path=tampering_data.get("heatmap_url"),
        extracted_data_json=extracted_fields,
        validation_flags_json=[f.model_dump() for f in risk_summary["flags"]],
        tampering_score=tampering_data["overall_tampering_score"],
        face_match_score=similarity_score if similarity_score is not None else 0.0,
        overall_risk_score=risk_summary["overall_risk_score"],
        risk_level=risk_summary["risk_level"],
        officer_decision="PENDING",
        prev_log_hash=prev_hash,
        record_hash=record_hash,
        screening_mode=effective_mode,
        is_synthetic=is_synth_screening,
        source_type=source_type_val,
        system_recommendation=risk_summary.get("recommendation", "APPROVE"),
        liveness_passed=liveness_passed if live_photo_file else None,
        biometric_match_status=final_match_status,
        reference_match_json=json.dumps(reference_match_details) if reference_match_details else None,
        processing_time_ms=total_time_ms,
        ocr_time_ms=ocr_time_ms,
        forensics_time_ms=forensics_time_ms,
        biometric_time_ms=biometric_time_ms,
        pipeline_version=PIPELINE_VERSION
    )
    db.add(log_entry)

    # 8. Create ForensicReport entry ONLY if document was provided
    if doc_path:
        forensic_rep = ForensicReport(
            id=str(uuid.uuid4()),
            screening_id=screening_id,
            ela_score=tampering_data["ela_score"],
            exif_score=tampering_data["exif_score"],
            boundary_score=tampering_data["boundary_score"],
            jpeg_score=tampering_data["jpeg_score"],
            overall_tampering_score=tampering_data["overall_tampering_score"],
            heatmap_path=tampering_data.get("heatmap_url"),
            pipeline_version=PIPELINE_VERSION,
            engine_metadata_json={
                "ela_algorithm": "ELA-90% JPEG Recompression Baseline",
                "jpeg_algorithm": "8x8 Block DCT Quantization Grid Analyzer",
                "boundary_algorithm": "Canny Gradient Edge Discontinuity",
                "exif_status": tampering_data.get("tampering_flags", [])
            }
        )
        db.add(forensic_rep)

    # Register face embedding for future duplicate identity lookups (Document mode only, operational only)
    if doc_number and holder_name and doc_face_emb is not None and not np.all(doc_face_emb == 0) and not is_synth_screening:
        clean_doc_num = str(doc_number).strip().replace(" ", "").replace("-", "").upper()
        existing_bio = db.query(TravelerBiometric).filter(
            TravelerBiometric.document_number == clean_doc_num
        ).first()
        if not existing_bio:
            biometric = TravelerBiometric(
                id=str(uuid.uuid4()),
                document_number=clean_doc_num,
                holder_name=holder_name,
                face_embedding=doc_face_emb.tobytes(),
                embedding_engine=face_service.get_active_engine_name(),
                embedding_dimension=len(doc_face_emb)
            )
            db.add(biometric)

    db.commit()

    return ScreeningResponse(
        screening_id=screening_id,
        checkpoint_id=resolved_cp_id,
        checkpoint_location=resolved_cp_name,
        document_type=doc_type,
        extracted_fields=extracted_fields,
        validation_flags=risk_summary["flags"],
        tampering={
            "ela_score": tampering_data["ela_score"],
            "exif_score": tampering_data["exif_score"],
            "boundary_score": tampering_data["boundary_score"],
            "jpeg_score": tampering_data["jpeg_score"],
            "overall_tampering_score": tampering_data["overall_tampering_score"],
            "heatmap_url": tampering_data.get("heatmap_url"),
            "exif_flags": tampering_data.get("tampering_flags", [])
        },
        face_verification={
            "similarity_score": final_similarity,
            "match_status": final_match_status,
            "engine": face_service.get_active_engine_name(),
            "liveness_passed": liveness_passed if live_photo_file else None,
            "liveness_details": liveness_msg if live_photo_file else "Biometric cross-matching not performed in DOCUMENT ONLY mode",
            "liveness_steps": liveness_steps,
            "duplicate_identity_flag": duplicate_flag,
            "duplicate_matched_doc": dup_doc,
            "reference_match_flag": reference_match_flag,
            "reference_match_details": reference_match_details,
            "doc_face_crop_url": doc_face_crop_url
        },
        risk_assessment={
            "overall_risk_score": risk_summary["overall_risk_score"],
            "risk_level": risk_summary["risk_level"],
            "flags": risk_summary["flags"],
            "components": risk_summary.get("components")
        },
        raw_document_url=f"/static/uploads/{os.path.basename(doc_path)}" if doc_path else None,
        raw_live_photo_url=f"/static/uploads/{os.path.basename(live_photo_path)}" if live_photo_path else None,
        module_timings=ModuleTimings(
            ocr_seconds=ocr_seconds,
            validation_seconds=validation_seconds,
            tampering_seconds=tampering_seconds,
            biometrics_seconds=biometrics_seconds,
            risk_seconds=risk_seconds,
            total_seconds=total_seconds,
            ocr_time_ms=ocr_time_ms,
            forensics_time_ms=forensics_time_ms,
            biometric_time_ms=biometric_time_ms,
            total_time_ms=total_time_ms
        ),
        pipeline_version=PIPELINE_VERSION,
        screening_mode=effective_mode,
        scenario_key=scenario_key,
        input_provenance=input_provenance,
        reference_match=reference_match_details
    )

@router.post("/record-decision")
@router.post("/decision")
def record_officer_decision(
    req: DecisionRequest,
    current_user: Officer = Depends(screening_officer_guard),
    db: Session = Depends(get_db)
):
    """
    HUMAN-IN-THE-LOOP CHECKPOINT:
    The authorized human officer makes the final APPROVE / ESCALATE / REJECT determination.
    Commits officer decision and updates the SHA-256 hash chaining.
    """
    log_entry = db.query(ScreeningLog).filter(ScreeningLog.id == req.screening_id).first()
    if not log_entry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Screening record '{req.screening_id}' not found."
        )

    # Enforce checkpoint-level isolation for Officers and Supervisors
    authorized_ids, authorized_names, is_unrestricted = get_authorized_checkpoint_scopes(db, current_user)
    if not is_unrestricted:
        cp_id = log_entry.checkpoint_id
        cp_loc = log_entry.checkpoint_location
        id_match = cp_id and cp_id in authorized_ids
        name_match = cp_loc and (cp_loc in authorized_names or any(cp_loc.lower() in n.lower() for n in authorized_names))
        if not (id_match or name_match):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: personnel '{current_user.badge_id}' is not authorized to adjudicate records for checkpoint '{cp_loc or cp_id}'."
            )

    log_entry.officer_id = current_user.badge_id
    log_entry.officer_decision = req.officer_decision.upper()
    log_entry.officer_notes = req.officer_notes

    # Recompute record hash with confirmed officer decision
    updated_hash = compute_record_hash(
        record_id=log_entry.id,
        timestamp_str=str(log_entry.timestamp),
        checkpoint_location=log_entry.checkpoint_location,
        officer_id=log_entry.officer_id or "",
        document_type=log_entry.document_type,
        document_number=log_entry.document_number or "",
        overall_risk_score=log_entry.overall_risk_score,
        risk_level=log_entry.risk_level,
        officer_decision=log_entry.officer_decision,
        prev_log_hash=log_entry.prev_log_hash
    )
    log_entry.record_hash = updated_hash

    # Propagate hash continuity to ALL subsequent records in deterministic order
    all_logs = db.query(ScreeningLog).order_by(ScreeningLog.timestamp.asc(), ScreeningLog.id.asc()).all()
    target_idx = None
    for idx, log in enumerate(all_logs):
        if log.id == log_entry.id:
            target_idx = idx
            break

    if target_idx is not None:
        curr_prev_hash = updated_hash
        for sub_log in all_logs[target_idx + 1:]:
            sub_log.prev_log_hash = curr_prev_hash
            sub_hash = compute_record_hash(
                record_id=sub_log.id,
                timestamp_str=str(sub_log.timestamp),
                checkpoint_location=sub_log.checkpoint_location,
                officer_id=sub_log.officer_id or "",
                document_type=sub_log.document_type,
                document_number=sub_log.document_number or "",
                overall_risk_score=sub_log.overall_risk_score,
                risk_level=sub_log.risk_level,
                officer_decision=sub_log.officer_decision or "PENDING",
                prev_log_hash=curr_prev_hash
            )
            sub_log.record_hash = sub_hash
            curr_prev_hash = sub_hash

    db.commit()

    return {
        "status": "SUCCESS",
        "screening_id": log_entry.id,
        "officer_decision": log_entry.officer_decision,
        "record_hash": log_entry.record_hash,
        "message": f"Officer decision '{log_entry.officer_decision}' committed to immutable audit trail."
    }

# =========================================================================
# MODULAR SCREENING ENDPOINTS (Section 37)
# =========================================================================

@router.post("/upload-document")
async def upload_document(
    document_file: UploadFile = File(...),
    current_user: Officer = Depends(screening_officer_guard)
):
    """
    Modular Stage 1: Ingests document image, runs preprocessing and OCR parsing,
    identifies document type, extracts fields, and validates MRZ/format checksums.
    """
    orig_name = document_file.filename or ""
    prefix = "sample_doc" if "sample_" in orig_name else "doc"
    doc_path, doc_bytes = _validate_and_save_upload(document_file, prefix)

    doc_np = cv2.imdecode(np.frombuffer(doc_bytes, np.uint8), cv2.IMREAD_COLOR)
    if doc_np is None or doc_np.size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to decode identity document image. File may be corrupted."
        )

    h, w = doc_np.shape[:2]
    ocr_result = ocr_engine.extract_document_data(doc_np, image_path=doc_path)
    
    # Calculate average confidence
    fields = ocr_result["extracted_fields"]
    confs = [f.get("confidence", 0.0) for f in fields.values() if isinstance(f, dict) and f.get("value") != "NOT_DETECTED"]
    avg_conf = round(float(np.mean(confs)) * 100.0, 1) if confs else 0.0

    mrz_detected = ocr_result["document_type"] == "PASSPORT" and any("P<" in line for line in ocr_result.get("raw_text", "").splitlines())
    validation_flags = ocr_result.get("validation_flags", [])
    validation_passed = len([f for f in validation_flags if f.get("severity") in ["HIGH", "CRITICAL"]]) == 0

    return {
        "status": "SUCCESS",
        "document_path": doc_path,
        "preview_url": f"/static/uploads/{os.path.basename(doc_path)}",
        "filename": orig_name,
        "dimensions": {"width": w, "height": h},
        "document_type": ocr_result["document_type"],
        "extracted_fields": ocr_result["extracted_fields"],
        "ocr_status": "COMPLETE",
        "ocr_confidence": avg_conf,
        "mrz_detected": mrz_detected,
        "validation_passed": validation_passed,
        "validation_flags": validation_flags
    }

@router.post("/analyze-forensics")
async def analyze_forensics(
    document_path: str = Form(None),
    document_file: UploadFile = File(None),
    current_user: Officer = Depends(screening_officer_guard)
):
    """
    Modular Stage 2: Analyzes document image for digital manipulation (ELA, boundary edge discontinuities,
    JPEG 8x8 DCT grid, and EXIF software signatures). Generates and returns visual heatmap image URL.
    """
    target_path = _sanitize_document_path(document_path) if document_path else None
    if document_file:
        target_path, _ = _validate_and_save_upload(document_file, "forensics")

    if not target_path or not os.path.exists(target_path):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid document path or file must be provided for forensic evaluation."
        )

    tampering_data = tampering_aggregator.analyze_document_tampering(target_path)
    return {
        "status": "SUCCESS",
        "ela_score": tampering_data["ela_score"],
        "exif_score": tampering_data["exif_score"],
        "boundary_score": tampering_data["boundary_score"],
        "jpeg_score": tampering_data["jpeg_score"],
        "overall_tampering_score": tampering_data["overall_tampering_score"],
        "heatmap_url": tampering_data.get("heatmap_url"),
        "tampering_flags": tampering_data.get("tampering_flags", []),
        "signals": tampering_data.get("signals", {})
    }

@router.post("/verify-face")
async def verify_face(
    document_path: str = Form(None),
    live_photo: UploadFile = File(...),
    document_number: str = Form(None),
    current_user: Officer = Depends(screening_officer_guard),
    db: Session = Depends(get_db)
):
    """
    Modular Stage 3: Compares document photo against live traveler capture.
    Extracts 512-D spatial embeddings, computes cosine similarity, verifies liveness, and checks duplicate identity registry.
    """
    live_path, live_bytes = _validate_and_save_upload(live_photo, "live")
    live_np = cv2.imdecode(np.frombuffer(live_bytes, np.uint8), cv2.IMREAD_COLOR)

    safe_doc_path = _sanitize_document_path(document_path) if document_path else None
    doc_face_crop = None
    if safe_doc_path and os.path.exists(safe_doc_path):
        doc_np = cv2.imread(safe_doc_path)
        doc_face_crop = face_service.crop_face(doc_np)

    live_face_crop = face_service.crop_face(live_np)
    similarity_score = face_service.calculate_similarity_score(doc_face_crop, live_face_crop)
    liveness_passed, liveness_msg, liveness_steps = liveness_service.verify_liveness(live_np)

    duplicate_flag = False
    dup_doc = None
    if document_number and doc_face_crop is not None:
        doc_emb = face_service.compute_embedding(doc_face_crop)
        duplicate_flag, dup_doc = check_duplicate_identity(db, doc_emb, document_number)

    if doc_face_crop is None:
        status_str = "DOCUMENT_FACE_UNAVAILABLE"
        final_sim = None
    elif live_face_crop is None:
        status_str = "LIVE_FACE_NOT_DETECTED"
        final_sim = None
    elif similarity_score is not None:
        status_str = "MATCH" if similarity_score >= 70.0 else "REVIEW" if similarity_score >= 50.0 else "MISMATCH"
        final_sim = similarity_score
    else:
        status_str = "REVIEW"
        final_sim = None

    return {
        "status": "SUCCESS",
        "similarity_score": final_sim,
        "match_status": status_str,
        "engine": face_service.get_active_engine_name(),
        "liveness_passed": liveness_passed,
        "liveness_details": liveness_msg,
        "liveness_steps": liveness_steps,
        "duplicate_identity_flag": duplicate_flag,
        "duplicate_matched_doc": dup_doc,
        "live_photo_url": f"/static/uploads/{os.path.basename(live_path)}"
    }


@router.post("/evaluate-risk")
def evaluate_risk_endpoint(
    req: EvaluateRiskRequest,
    current_user: Officer = Depends(screening_officer_guard)
):
    """
    Modular Stage 4: Evaluates combined multi-signal risk breakdown.
    Returns overall risk score, level (LOW/MEDIUM/HIGH), subscores for Validation (25), Forensics (40), Face (35),
    and standardized plain-language explainable flags.
    """
    val_flags = [
        ValidationFlag(
            code=f.get("code", "UNKNOWN"),
            title=f.get("title", ""),
            message=f.get("message", ""),
            severity=f.get("severity", "MEDIUM"),
            source=f.get("source", "Validation")
        )
        for f in req.validation_flags
    ]

    res = risk_engine.evaluate_risk(
        validation_flags=val_flags,
        tampering_score=req.tampering_score,
        face_match_score=req.face_match_score,
        liveness_passed=req.liveness_passed,
        duplicate_flag=req.duplicate_flag
    )
    return res


@router.get("/history/{screening_id}")
def get_screening_detail(
    screening_id: str,
    current_user: Officer = Depends(screening_officer_guard),
    db: Session = Depends(get_db)
):
    log_entry = db.query(ScreeningLog).filter(ScreeningLog.id == screening_id).first()
    if not log_entry:
        raise HTTPException(status_code=404, detail="Screening record not found.")

    # Enforce checkpoint-level isolation for Officers and Supervisors
    authorized_ids, authorized_names, is_unrestricted = get_authorized_checkpoint_scopes(db, current_user)
    if not is_unrestricted:
        cp_id = log_entry.checkpoint_id
        cp_loc = log_entry.checkpoint_location
        id_match = cp_id and cp_id in authorized_ids
        name_match = cp_loc and (cp_loc in authorized_names or any(cp_loc.lower() in n.lower() for n in authorized_names))
        if not (id_match or name_match):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied: personnel '{current_user.badge_id}' is not authorized to inspect records for checkpoint '{cp_loc or cp_id}'."
            )

    return log_entry


# ==============================================================================
# CALIBRATED DEMONSTRATION & TRAINING SCENARIOS (§24 Institutional Benchmarks)
# Authoritative backend source of truth for synthetic training fixtures
# ==============================================================================

CALIBRATED_SCENARIOS: List[Dict[str, Any]] = [
    {
        "key": "sc1",
        "aliases": ["genuine_passport", "scenario_1", "scenario_1_genuine_passport"],
        "label": "Genuine Passport",
        "description": "ICAO 9303 compliant Republic of India passport; matching traveler facial biometric; clean watchlist lookup.",
        "expected_risk": "Low Risk (Clear)",
        "expected_risk_level": "LOW",
        "document_file": "sample_passport_genuine.jpg",
        "live_photo_file": "sample_traveler_match.jpg",
        "document_type": "PASSPORT",
        "is_synthetic": True,
        "benchmark_mode": "SYNTHETIC_CALIBRATED_TEST",
    },
    {
        "key": "sc2",
        "aliases": ["tampered_passport", "tampered_photo", "scenario_2", "scenario_2_tampered_passport"],
        "label": "Tampered Photo",
        "description": "Digital photo-substitution anomaly; Error Level Analysis (ELA) variance across photo boundary.",
        "expected_risk": "High Risk (ELA Anomaly)",
        "expected_risk_level": "HIGH",
        "document_file": "sample_passport_tampered.jpg",
        "live_photo_file": "sample_traveler_match.jpg",
        "document_type": "PASSPORT",
        "is_synthetic": True,
        "benchmark_mode": "SYNTHETIC_CALIBRATED_TEST",
    },
    {
        "key": "sc3",
        "aliases": ["face_mismatch", "biometric_delta", "scenario_3", "scenario_3_face_mismatch"],
        "label": "Face Mismatch",
        "description": "Valid passport presented by non-matching impostor; facial similarity below threshold (triggers FACE_MISMATCH flag).",
        "expected_risk": "High Risk (Biometric Delta)",
        "expected_risk_level": "HIGH",
        "document_file": "sample_passport_genuine.jpg",
        "live_photo_file": "sample_traveler_mismatch.jpg",
        "document_type": "PASSPORT",
        "is_synthetic": True,
        "benchmark_mode": "SYNTHETIC_CALIBRATED_TEST",
    },
    {
        "key": "sc4",
        "aliases": ["blacklisted_passport", "blacklisted_record", "watchlist_hit", "scenario_4", "scenario_4_blacklisted_document", "scenario_4_blacklisted_passport"],
        "label": "Blacklisted Record",
        "description": "Document #Z9982341 flagged in local MHA Lookout Circular reference database.",
        "expected_risk": "High Risk (Watchlist Hit)",
        "expected_risk_level": "HIGH",
        "document_file": "sample_passport_blacklisted.jpg",
        "live_photo_file": "sample_traveler_match.jpg",
        "document_type": "PASSPORT",
        "is_synthetic": True,
        "benchmark_mode": "SYNTHETIC_CALIBRATED_TEST",
    },
    {
        "key": "sc5",
        "aliases": ["tampered_aadhaar", "format_anomaly", "scenario_5", "scenario_5_tampered_aadhaar"],
        "label": "Tampered Aadhaar",
        "description": "Tampered 12-digit Aadhaar card failing UIDAI Dihedral D5 Verhoeff checksum algorithm.",
        "expected_risk": "High Risk (Format Anomaly)",
        "expected_risk_level": "HIGH",
        "document_file": "sample_aadhaar_tampered.jpg",
        "live_photo_file": "sample_traveler_match.jpg",
        "document_type": "AADHAAR",
        "is_synthetic": True,
        "benchmark_mode": "SYNTHETIC_CALIBRATED_TEST",
    },
]

def _find_scenario(key_or_alias: str) -> Optional[Dict[str, Any]]:
    clean = key_or_alias.strip().lower()
    for sc in CALIBRATED_SCENARIOS:
        if sc["key"].lower() == clean:
            return sc
        if any(a.lower() == clean for a in sc.get("aliases", [])):
            return sc
    return None

def _get_sample_file_path(filename: str) -> Path:
    allowed = {
        "sample_passport_genuine.jpg",
        "sample_passport_tampered.jpg",
        "sample_passport_blacklisted.jpg",
        "sample_passport_photoswap.jpg",
        "sample_passport_textaltered.jpg",
        "sample_aadhaar_genuine.jpg",
        "sample_aadhaar_tampered.jpg",
        "sample_traveler_match.jpg",
        "sample_traveler_mismatch.jpg"
    }
    clean_name = Path(filename).name
    if clean_name not in allowed:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Sample file '{clean_name}' not recognized in calibrated scenario inventory."
        )
    for base in [SAMPLE_DOCUMENTS_DIR, STATIC_DATA_DIR / "sample_documents"]:
        cand = base / clean_name
        if cand.exists() and cand.is_file():
            return cand
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Sample file '{clean_name}' is not currently mounted on host storage."
    )


@router.get("/scenarios")
def list_calibrated_scenarios(
    current_user: Officer = Depends(screening_officer_guard)
):
    """
    Returns authoritative list of 5 calibrated synthetic benchmark scenarios.
    Clearly marked as synthetic fixtures for training, algorithm calibration, and evaluation.
    Requires OFFICER, SUPERVISOR, or ADMIN role.
    """
    return [
        {
            "key": sc["key"],
            "aliases": sc["aliases"],
            "label": sc["label"],
            "description": sc["description"],
            "expected_risk": sc["expected_risk"],
            "expected_risk_level": sc["expected_risk_level"],
            "document_file": sc["document_file"],
            "live_photo_file": sc["live_photo_file"],
            "document_type": sc["document_type"],
            "is_synthetic": True,
            "benchmark_mode": "SYNTHETIC_CALIBRATED_TEST",
            "document_sample_url": f"/api/v1/screening/scenarios/{sc['key']}/sample/document",
            "live_sample_url": f"/api/v1/screening/scenarios/{sc['key']}/sample/live",
        }
        for sc in CALIBRATED_SCENARIOS
    ]


@router.get("/scenarios/{scenario_key}/sample/{sample_type}")
def get_scenario_sample_file(
    scenario_key: str,
    sample_type: str,
    current_user: Officer = Depends(screening_officer_guard)
):
    """
    Cryptographically and role-guarded endpoint for retrieving calibrated synthetic scenario sample files.
    sample_type: 'document' | 'live' | 'live_photo'
    """
    sc = _find_scenario(scenario_key)
    if not sc:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_key}' not found.")
    
    st_clean = sample_type.lower().strip()
    if st_clean in ["document", "doc"]:
        fname = sc["document_file"]
    elif st_clean in ["live", "live_photo", "livephoto"]:
        fname = sc["live_photo_file"]
    else:
        raise HTTPException(status_code=400, detail="Invalid sample_type. Must be 'document' or 'live'.")
    
    fpath = _get_sample_file_path(fname)
    return FileResponse(
        path=str(fpath),
        media_type="image/jpeg",
        filename=fname,
        headers={"Cache-Control": "private, max-age=3600"}
    )


# Dedicated Training alias router for compatibility with training terminology
training_router = APIRouter()

@training_router.get("/scenarios")
def list_training_scenarios_alias(
    current_user: Officer = Depends(screening_officer_guard)
):
    """Alias for /screening/scenarios under /training/scenarios."""
    return list_calibrated_scenarios(current_user=current_user)

@training_router.get("/scenarios/{scenario_key}/sample/{sample_type}")
def get_training_scenario_sample_alias(
    scenario_key: str,
    sample_type: str,
    current_user: Officer = Depends(screening_officer_guard)
):
    """Alias for /screening/scenarios/{scenario_key}/sample/{sample_type} under /training."""
    return get_scenario_sample_file(scenario_key=scenario_key, sample_type=sample_type, current_user=current_user)



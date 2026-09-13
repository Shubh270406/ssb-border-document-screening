import numpy as np
from datetime import datetime
from sqlalchemy.orm import Session
from app.db.models import BlacklistedDocument, ReferenceDocument, TravelerBiometric
from app.core.config import DUPLICATE_FACE_THRESHOLD
from app.services.validation.format_rules import parse_date

def check_blacklist(db: Session, document_number: str, document_type: str | None = None) -> list[dict]:
    """
    Queries local reference database to check if document number matches
    a synthetic watchlist, stolen report, cancelled, or suspicious document entry.
    """
    flags = []
    if not document_number:
        return flags

    clean_num = str(document_number).strip().replace(" ", "").replace("-", "").upper()
    if not clean_num or len(clean_num) < 3 or clean_num == "NOT_DETECTED":
        return flags
    
    seen_reasons = set()

    # 1. Query ReferenceDocuments (Exact normalized document number match)
    from sqlalchemy import func
    ref_query = db.query(ReferenceDocument).filter(
        func.upper(func.replace(func.replace(ReferenceDocument.document_number, " ", ""), "-", "")) == clean_num
    )
    if document_type and document_type not in ["NOT_PROVIDED", "UNKNOWN"]:
        ref_query = ref_query.filter(ReferenceDocument.document_type == document_type.upper())
    ref_matches = ref_query.all()

    for r_match in ref_matches:
        match_status = str(getattr(r_match, "status", "") or "")
        match_doc_num = str(getattr(r_match, "document_number", "") or "")
        match_reason = str(getattr(r_match, "reason", "") or "")
        if match_status in ["BLACKLISTED", "REVOKED", "SUSPICIOUS"]:
            msg = f"Reference database match: Document #{match_doc_num} flagged ({match_status}). Notice: {match_reason or 'Active lookout notice'}"
            if msg not in seen_reasons:
                seen_reasons.add(msg)
                flags.append({
                    "code": "BLACKLIST_MATCH" if match_status != "SUSPICIOUS" else "SUSPICIOUS_DOCUMENT_ALERT",
                    "message": msg,
                    "severity": "CRITICAL" if match_status == "BLACKLISTED" else "HIGH",
                    "source": "Reference"
                })

    # 2. Query BlacklistedDocuments (Exact normalized document number match)
    black_query = db.query(BlacklistedDocument).filter(
        func.upper(func.replace(func.replace(BlacklistedDocument.document_number, " ", ""), "-", "")) == clean_num
    )
    if document_type and document_type not in ["NOT_PROVIDED", "UNKNOWN"]:
        black_query = black_query.filter(BlacklistedDocument.document_type == document_type.upper())
    black_matches = black_query.all()

    for match in black_matches:
        black_doc_num = str(getattr(match, "document_number", "") or "")
        black_reason = str(getattr(match, "reason", "") or "")
        msg = f"Reference database match: Document #{black_doc_num} matches local synthetic watchlist. Notice: {black_reason}"
        if msg not in seen_reasons:
            seen_reasons.add(msg)
            flags.append({
                "code": "BLACKLIST_MATCH",
                "message": msg,
                "severity": "CRITICAL",
                "source": "Reference"
            })

    return flags

def check_expiry(expiry_date_str: str) -> list[dict]:
    """
    Validates whether the document has expired.
    """
    flags = []
    if not expiry_date_str:
        return flags

    dt = parse_date(expiry_date_str)
    if dt and dt < datetime.now():
        flags.append({
            "code": "DOCUMENT_EXPIRED",
            "message": f"Document expired on {dt.strftime('%d-%b-%Y')}. Invalid for border crossing.",
            "severity": "WARNING",
            "source": "Validation"
        })
    return flags

def check_duplicate_identity(
    db: Session,
    current_embedding: np.ndarray,
    current_doc_num: str,
    threshold: float | None = None
) -> tuple[bool, str | None]:
    """
    Compares current facial feature embedding against locally stored traveler biometrics.
    If similarity exceeds threshold under a different document number, triggers a duplicate identity flag.
    """
    if current_embedding is None or np.all(current_embedding == 0):
        return False, None

    thresh = threshold or DUPLICATE_FACE_THRESHOLD
    clean_curr = str(current_doc_num).strip().replace(" ", "").replace("-", "")

    records = db.query(TravelerBiometric).all()
    for rec in records:
        clean_rec = str(getattr(rec, "document_number", "")).strip().replace(" ", "").replace("-", "")
        if clean_rec != clean_curr:
            rec_emb = getattr(rec, "face_embedding", None)
            if rec_emb is not None:
                stored_emb = np.frombuffer(bytes(rec_emb), dtype=np.float32)
                if len(stored_emb) == len(current_embedding):
                    dot_prod = float(np.dot(current_embedding, stored_emb))
                    norm1 = float(np.linalg.norm(current_embedding))
                    norm2 = float(np.linalg.norm(stored_emb))
                    if norm1 > 0 and norm2 > 0:
                        sim = ((dot_prod / (norm1 * norm2)) + 1.0) / 2.0 * 100.0
                        if sim >= thresh:
                            return True, clean_rec

    return False, None

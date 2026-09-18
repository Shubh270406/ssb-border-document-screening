import re
from typing import Dict, Any, List, Optional
import numpy as np
from app.services.ocr.base_parser import BaseDocumentParser
from app.services.validation.format_rules import validate_verhoeff, validate_date_logic

class AadhaarParser(BaseDocumentParser):
    """Concrete parser for Indian Aadhaar Identity Cards."""

    @property
    def document_type(self) -> str:
        return "AADHAAR"

    def detect(self, text_lines: List[str], raw_text: str) -> bool:
        text_upper = raw_text.upper()

        # 1. Direct Aadhaar Keywords (English + Hindi)
        aadhaar_keywords = [
            "AADHAAR", "AADHAR", "UIDAI", "UNIQUE IDENTIFICATION",
            "GOVERNMENT OF INDIA", "GOVT OF INDIA", "BHARAT SARKAR",
            "AUTHORITY OF INDIA", "ENROLMENT", "VID:", "VID :",
            "MERA AADHAAR", "HELP@UIDAI", "UIDAI.GOV.IN", "WWW.UIDAI"
        ]
        hindi_keywords = [
            "भारत सरकार", "आधार", "पहचान प्राधिकरण", "विशिष्ट पहचान",
            "मेरा आधार", "आम आदमी का अधिकार", "प्राधिकरण"
        ]

        has_keyword = any(k in text_upper for k in aadhaar_keywords) or any(hk in raw_text for hk in hindi_keywords)

        # 2. Check for ICAO / Passport MRZ to prevent false classification
        has_passport_mrz = any(
            l.strip().startswith("P<") or l.strip().startswith("P1") or "IND<<" in l
            for l in text_lines
        )
        if has_passport_mrz:
            return False

        # 3. 12-digit number with Verhoeff validity check
        all_12_matches = re.findall(r"\b(\d{4}\s?\d{4}\s?\d{4})\b", raw_text)
        verhoeff_valid = False
        has_12_spaced = bool(re.search(r"\b\d{4}\s\d{4}\s\d{4}\b", raw_text))
        for cand in all_12_matches:
            cand_clean = cand.replace(" ", "")
            if len(cand_clean) == 12 and validate_verhoeff(cand_clean):
                verhoeff_valid = True
                break

        # 4. Secondary demographic indicators
        has_dob = bool(re.search(r"(?:DOB|Date of Birth|Birth|जन्म)[\s:]*([0-9]{2}[/-][0-9]{2}[/-][0-9]{4})", raw_text, re.IGNORECASE))
        has_yob = bool(re.search(r"(?:Year of Birth|YOB|जन्म\s*वर्ष)[\s:]*([12]\d{3})", raw_text, re.IGNORECASE))
        has_gender = bool(re.search(r"\b(MALE|FEMALE|TRANSGENDER)\b", text_upper)) or "पुरुष" in raw_text or "महिला" in raw_text

        # Strong matches
        if has_keyword:
            return True
        if verhoeff_valid:
            return True
        if has_12_spaced and (has_dob or has_yob or has_gender):
            return True
        if (has_dob or has_yob) and has_gender and ("INDIA" in text_upper or len(all_12_matches) > 0):
            return True

        return False

    def extract(
        self,
        image_np: np.ndarray,
        text_lines: List[str],
        raw_text: str,
        meta_data: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        if meta_data and meta_data.get("document_type") == "AADHAAR":
            return {
                "name": {"value": meta_data.get("name") or "NOT_DETECTED", "confidence": 0.94},
                "aadhaar_number": {"value": meta_data.get("aadhaar_number") or "NOT_DETECTED", "confidence": 0.97},
                "dob": {"value": meta_data.get("dob") or "NOT_DETECTED", "confidence": 0.92},
                "gender": {"value": meta_data.get("gender") or "NOT_DETECTED", "confidence": 0.95},
                "address": {"value": meta_data.get("address") or "NOT_DETECTED", "confidence": 0.88}
            }

        fields = {
            "name": {"value": "NOT_DETECTED", "confidence": 0.90},
            "aadhaar_number": {"value": "NOT_DETECTED", "confidence": 0.95},
            "dob": {"value": "NOT_DETECTED", "confidence": 0.91},
            "gender": {"value": "NOT_DETECTED", "confidence": 0.94},
            "address": {"value": "NOT_DETECTED", "confidence": 0.85}
        }

        # Match 12-digit formatted Aadhaar Number (prefer Verhoeff-valid candidate)
        candidates = re.findall(r"\b(\d{4}\s?\d{4}\s?\d{4})\b", raw_text)
        chosen_num = None
        for cand in candidates:
            cand_clean = cand.replace(" ", "")
            if len(cand_clean) == 12:
                if validate_verhoeff(cand_clean):
                    chosen_num = cand_clean
                    break
                elif chosen_num is None:
                    chosen_num = cand_clean
        if chosen_num:
            fields["aadhaar_number"]["value"] = chosen_num

        # Match DOB / Year of Birth
        dob_match = re.search(r"(?:DOB|Date of Birth|Birth|जन्म\s*(?:तारीख|तिथि)?)[\s:]*([0-9]{2}[/-][0-9]{2}[/-][0-9]{4})", raw_text, re.IGNORECASE)
        if dob_match:
            fields["dob"]["value"] = dob_match.group(1).replace("-", "/")
        else:
            yob_match = re.search(r"(?:Year of Birth|YOB|जन्म\s*वर्ष)[\s:]*([12][0-9]{3})", raw_text, re.IGNORECASE)
            if yob_match:
                fields["dob"]["value"] = f"01/01/{yob_match.group(1)}"

        # Match Gender
        if re.search(r"\bFEMALE\b", raw_text.upper()) or "महिला" in raw_text:
            fields["gender"]["value"] = "FEMALE"
        elif re.search(r"\bMALE\b", raw_text.upper()) or "पुरुष" in raw_text:
            fields["gender"]["value"] = "MALE"
        elif re.search(r"\bTRANSGENDER\b", raw_text.upper()):
            fields["gender"]["value"] = "TRANSGENDER"

        # Match Name
        # Heuristic: Find English line before DOB/YOB that isn't a government header
        ignore_patterns = [
            r"GOVERNMENT", r"INDIA", r"UNIQUE", r"IDENTIFICATION", r"AUTHORITY",
            r"AADHAAR", r"AADHAR", r"ENROLMENT", r"HELP", r"TOLL", r"MERA",
            r"DOB", r"YEAR OF BIRTH", r"MALE", r"FEMALE", r"TRANSGENDER",
            r"VID", r"ADDRESS", r"FATHER", r"MOTHER", r"HUSBAND", r"WIFE",
            r"DOWNLOAD", r"ISSUE", r"CARD"
        ]
        
        dob_idx = -1
        for idx, line in enumerate(text_lines):
            if re.search(r"(?:DOB|Birth|जन्म|[0-9]{2}/[0-9]{2}/[0-9]{4})", line, re.IGNORECASE):
                dob_idx = idx
                break

        name_candidate = None
        search_range = text_lines[:dob_idx] if dob_idx > 0 else text_lines[:6]
        for line in reversed(search_range):
            clean_l = line.strip()
            # Must contain letters, 2-4 words, no numbers, not in ignore list
            words = clean_l.split()
            if 2 <= len(words) <= 5 and re.match(r"^[A-Za-z\s\.\']+$", clean_l):
                is_ignored = any(re.search(pat, clean_l.upper()) for pat in ignore_patterns)
                if not is_ignored and len(clean_l) >= 4:
                    name_candidate = clean_l
                    break

        if not name_candidate:
            # Fallback: check for "To:" or similar greeting prefixes
            to_match = re.search(r"(?:To|Name)[\s:]+([A-Za-z\s]{3,30})", raw_text, re.IGNORECASE)
            if to_match:
                cand = to_match.group(1).strip()
                if not any(re.search(pat, cand.upper()) for pat in ignore_patterns):
                    name_candidate = cand

        if name_candidate:
            fields["name"]["value"] = name_candidate

        # Match VID if present
        vid_match = re.search(r"VID[\s:]*(\d{4}\s?\d{4}\s?\d{4}\s?\d{4})", raw_text, re.IGNORECASE)
        if vid_match:
            fields["vid"] = {"value": vid_match.group(1).replace(" ", ""), "confidence": 0.93}

        return fields

    def validate(self, extracted_fields: Dict[str, Any], raw_lines: Optional[List[str]] = None) -> List[Dict[str, Any]]:
        flags = []
        raw_aadhaar = extracted_fields.get("aadhaar_number", {}).get("value")

        if raw_aadhaar and raw_aadhaar != "NOT_DETECTED":
            clean_num = str(raw_aadhaar).replace(" ", "")
            if not validate_verhoeff(clean_num):
                flags.append({
                    "code": "INVALID_AADHAAR_VERHOEFF",
                    "message": f"Aadhaar number ({clean_num}) failed Verhoeff checksum validation! Card ID is mathematically invalid.",
                    "severity": "CRITICAL",
                    "source": "Validation"
                })

        dob_val = extracted_fields.get("dob", {}).get("value")
        if dob_val and dob_val != "NOT_DETECTED":
            flags.extend(validate_date_logic(dob_str=str(dob_val)))

        return flags

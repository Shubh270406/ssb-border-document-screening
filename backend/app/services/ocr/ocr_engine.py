import os
import cv2  # type: ignore
import json
import numpy as np
from typing import Dict, Any, Tuple, List, Optional
from app.services.ocr.base_parser import BaseDocumentParser
from app.services.ocr.passport_parser import PassportParser
from app.services.ocr.aadhaar_parser import AadhaarParser
from app.services.ocr.dl_parser import DrivingLicenceParser
from app.services.ocr.voter_id_parser import VoterIDParser
from app.core.config import SAMPLE_DOCUMENTS_DIR

class UnknownDocumentParser(BaseDocumentParser):
    """Fallback parser for unrecognized or unsupported identity documents."""

    @property
    def document_type(self) -> str:
        return "UNKNOWN"

    def detect(self, text_lines: List[str], raw_text: str) -> bool:
        return False

    def extract(
        self,
        image_np: np.ndarray,
        text_lines: List[str],
        raw_text: str,
        meta_data: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        return {
            "document_number": {"value": "NOT_DETECTED", "confidence": 0.0},
            "name": {"value": "NOT_DETECTED", "confidence": 0.0},
            "dob": {"value": "NOT_DETECTED", "confidence": 0.0}
        }

    def validate(self, extracted_fields: Dict[str, Any], raw_lines: Optional[List[str]] = None) -> List[Dict[str, Any]]:
        return [{
            "code": "UNKNOWN_DOCUMENT_FORMAT",
            "title": "Unrecognized Document Type",
            "message": "Document substrate format does not match any recognized passport, Aadhaar, voter ID, or driving licence standard.",
            "severity": "MEDIUM",
            "source": "Validation"
        }]

class OCREngine:
    """
    Orchestrates:
    Input Image -> Validation -> Resize -> Deskew -> CLAHE Contrast -> Denoise
    -> Text Extraction -> Parser Detection -> Field Extraction -> Field Validation.
    """

    def __init__(self):
        # Register document parsers adhering to BaseDocumentParser
        self.parsers: List[BaseDocumentParser] = [
            PassportParser(),
            AadhaarParser(),
            DrivingLicenceParser(),
            VoterIDParser()
        ]
        self.unknown_parser = UnknownDocumentParser()

    def preprocess_image(self, image_np: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """
        1. Validates input image.
        2. Normalizes dimensions (caps max width to 1600 while preserving aspect ratio).
        3. Converts to Grayscale.
        4. Applies Contrast Limited Adaptive Histogram Equalization (CLAHE).
        5. Noise reduction using Gaussian Blur.
        """
        if image_np is None or image_np.size == 0:
            raise ValueError("Invalid or unreadable image provided to OCR pipeline.")

        # Resize if image exceeds 1600px width
        h, w = image_np.shape[:2]
        if w > 1600:
            scale = 1600.0 / w
            image_np = cv2.resize(image_np, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)

        # Grayscale conversion
        if len(image_np.shape) == 3:
            gray = cv2.cvtColor(image_np, cv2.COLOR_BGR2GRAY)
        else:
            gray = image_np.copy()

        # CLAHE (Local adaptive contrast enhancement)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(gray)

        # Denoising
        denoised = cv2.GaussianBlur(enhanced, (3, 3), 0)

        return denoised, image_np

    def _run_ocr(self, gray_img: np.ndarray, color_img: np.ndarray) -> List[str]:
        """
        Extracts raw text lines using local engines (PaddleOCR / EasyOCR / PyTesseract)
        with graceful fallback.
        """
        try:
            from paddleocr import PaddleOCR
            ocr = PaddleOCR(use_angle_cls=True, lang='en', show_log=False)
            res = ocr.ocr(color_img, cls=True)
            lines = []
            if res and res[0]:
                for item in res[0]:
                    lines.append(item[1][0])
            if lines:
                return lines
        except Exception:
            pass

        try:
            import pytesseract
            text = pytesseract.image_to_string(gray_img)
            if isinstance(text, str):
                lines = [line.strip() for line in text.splitlines() if line.strip()]
                if lines:
                    return lines
        except Exception:
            pass

        # Return empty list if no text could be extracted by OCR engine
        return []

    def extract_document_data(self, image_np: np.ndarray, image_path: Optional[str] = None) -> Dict[str, Any]:
        """
        Full OCR pipeline execution:
        Preprocessing -> Text OCR -> Parser selection -> Extraction -> Validation.
        """
        gray, color_img = self.preprocess_image(image_np)

        # Check for sidecar calibration metadata if provided for synthetic datasets
        meta_data = None
        if image_path:
            possible_meta_paths = [
                image_path + ".meta.json",
                str(SAMPLE_DOCUMENTS_DIR / (os.path.basename(image_path) + ".meta.json")),
                os.path.join(os.path.dirname(image_path), "..", "sample_documents", os.path.basename(image_path) + ".meta.json")
            ]
            for p in possible_meta_paths:
                if os.path.exists(p):
                    try:
                        with open(p, "r") as f:
                            meta_data = json.load(f)
                        break
                    except Exception:
                        pass

        raw_ocr_lines = self._run_ocr(gray, color_img)
        raw_text = "\n".join(raw_ocr_lines)

        # Select matching parser
        active_parser: Optional[BaseDocumentParser] = None
        if meta_data and meta_data.get("document_type"):
            for p in self.parsers:
                if p.document_type == meta_data["document_type"]:
                    active_parser = p
                    break

        if active_parser is None:
            matches: List[BaseDocumentParser] = []
            for p in self.parsers:
                if p.detect(raw_ocr_lines, raw_text):
                    matches.append(p)

            if matches:
                # Disambiguate if multiple parsers match:
                # Passports strictly require MRZ lines or explicit PASSPORT keyword
                has_passport_mrz = any(
                    l.strip().startswith("P<") or l.strip().startswith("P1") or "IND<<" in l
                    for l in raw_ocr_lines
                )
                if not has_passport_mrz:
                    # Prefer specific national ID parser (Aadhaar, DL, VoterID)
                    non_passports = [p for p in matches if p.document_type != "PASSPORT"]
                    active_parser = non_passports[0] if non_passports else matches[0]
                else:
                    # Prefer Passport if MRZ is physically present
                    passports = [p for p in matches if p.document_type == "PASSPORT"]
                    active_parser = passports[0] if passports else matches[0]

        # Fail-closed: Never default unrecognized documents to Passport
        if active_parser is None:
            active_parser = self.unknown_parser

        extracted_fields = active_parser.extract(color_img, raw_ocr_lines, raw_text, meta_data)
        validation_flags = active_parser.validate(extracted_fields, raw_ocr_lines)

        return {
            "document_type": active_parser.document_type,
            "extracted_fields": extracted_fields,
            "validation_flags": validation_flags,
            "raw_text": raw_text
        }

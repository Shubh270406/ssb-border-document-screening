# SSB Border Document Screening Console (SIH26188)
### Operational Identity Document Screening & Biometric Verification Workstation for Sashastra Seema Bal (SSB) Checkpoints

> [!IMPORTANT]
> **Prototype Notice:**  
> **This prototype is designed for offline/local demonstration and decision support. It is not an operational border-security deployment.**  
> All citizen names, identity numbers, facial images, and watchlist entries included in this repository are **100% synthetic demonstration reference data**.

---

## 1. Executive Summary

The **SSB Border Document Screening Console** is an automated, offline-capable, explainable identity screening workstation engineered specifically for **Sashastra Seema Bal (SSB)** personnel deployed along sensitive land border crossings (such as Raxaul, Raniganj, Panitanki, and eastern land transit posts).

The workstation ingests scanned or camera-captured identity documents (Passport, Aadhaar Card, Driving Licence) alongside a live traveler photograph, executes multi-signal forensic and biometric analysis in **under 10 seconds** (typically **0.15–0.40 seconds** on standard hardware), and presents an explainable risk assessment (**LOW**, **MEDIUM**, **HIGH**) accompanied by itemized plain-language reason codes.

### Core Architecture Principle: Human-in-the-Loop Authority
> **Operational Rule:** The system is an operational decision-support tool. It **NEVER autonomously approves, rejects, or detains a traveler**. The statutory authority remains solely with the on-duty SSB officer, who must review the explainable signals and commit an explicit **APPROVE**, **ESCALATE**, or **REJECT** determination into an immutable, SHA-256 hash-chained audit ledger.

---

## 2. Dual Deployment Modes & Quick Start

### MODE A — Standalone Offline Workstation (Default Demo Mode)
- **Database**: Embedded SQLite with WAL mode (`backend/data/sih_screening.db`)
- **AI Inference**: 100% Local / Offline (`OpenCV-SpatialGradient-512D` or local `ArcFaceONNXAdapter`)
- **Internet Requirement**: **ZERO** (completely air-gapped)
- **Startup**:
  ```bat
  start-dev.bat
  ```
  This launches FastAPI (`http://localhost:8000`) and React Vite (`http://localhost:5173`) in separate command windows.
  To terminate cleanly: `stop-dev.bat`.

---

### MODE B — Enterprise Multi-Checkpoint Deployment (Docker Compose)
- **Database**: PostgreSQL with connection pooling (`DATABASE_URL=postgresql+psycopg://postgres:postgres@db:5432/sih_screening`)
- **Architecture**: Multi-container stack orchestrated via Docker Compose:
  - `web`: Nginx reverse proxy serving the production React SPA bundle and proxying `/api/` & `/static/` to the backend.
  - `api`: Production FastAPI application with Alembic auto-migrations.
  - `db`: PostgreSQL 16 database with health checks and persistent volume storage.
- **Startup**:
  ```bash
  docker compose up --build -d
  ```
- **Access**:
  - Web Console: `http://localhost:80`
  - Backend API: `http://localhost:8000`
  - Health Probe: `http://localhost:8000/api/v1/system/health`

---

### MODE C — Single-Container Ephemeral Cloud Deployment (Vercel Container)
- **Container**: `Dockerfile.vercel` multi-stage build combining compiled React SPA and FastAPI service.
- **Default Database**: Ephemeral SQLite (`/tmp/sih_data/sih_screening.db`) fast-seeded from image template `backend/data/sih_screening.db`.
- **Multi-Instance Session Sync**: HMAC-SHA256 signed JWT claims (with JTI and active personnel verification) enable seamless session auto-registration across dynamically spawned serverless containers.
- **Persistence Limitation & Production PostgreSQL Compatibility**: In default SQLite mode on Vercel, local `/tmp` storage is ephemeral to each container instance. While individual container lifecycles retain full screening and audit functionality, cross-container data replication across cold starts requires an external persistent database. The backend automatically switches to enterprise connection-pooled PostgreSQL whenever `DATABASE_URL` is set to a valid PostgreSQL connection string (e.g., Supabase, Neon, AWS RDS, or Cloud SQL).

---

## 3. Personnel Roles & Access Matrix

| Role | Badge ID | Authorized Clearances | Primary Checkpoint |
|---|---|---|---|
| **Border Officer** | `SSB-7741` | Screening, Review Queue, Station Overview | Raxaul Checkpoint Unit A (Indo-Nepal) |
| **Supervisor** | `SSB-1002` | Screening, Secondary Review, Audit, Analytics | Raniganj Integrated Checkpost (Indo-Bangladesh) |
| **Senior Analyst** | `SSB-5099` | Audit Ledger, Forensics Analytics, Station Overview | Panitanki Land Port Unit |
| **Commandant (Admin)** | `SSB-0001` | Admin Control Plane (`/admin/*`) & Operational Station | SSB HQ Command Center (Multi-CP Grid) |

*(Note: Passwords are encrypted with Argon2id hashes in accordance with MHA/SSB cybersecurity standards. In local development environments, personnel accounts are provisioned via seed fixtures).*

---

## 3.1. Admin Control Plane Separation & Role-Aware Architecture

The system enforces architectural separation between the **Operational Workstation** and the **Admin Control Plane**:

```
PUBLIC
│
├── /login ────────────────── Operational Authentication Entry Point
│   ├── OFFICER    ─────────► /screening (Hero Operational Interface)
│   ├── SUPERVISOR ─────────► /review    (Secondary Adjudication Queue)
│   ├── ANALYST    ─────────► /analytics (Screening Forensics Intelligence)
│   └── ADMIN      ─────────► /admin     (Admin Control Plane Dashboard)
│
├── OPERATIONAL WORKSTATION ── Checkpoint Terminal Interface
│   ├── /screening            Document Forensics & Biometric Screening
│   ├── /review & /reviews    Review Queue & Secondary Adjudication
│   ├── /audit                Cryptographic Audit Ledger & Chain Verification
│   ├── /analytics            Cross-Checkpoint Trends & Forensics Telemetry
│   └── /dashboard            Station Multi-Terminal Overview
│
└── ADMIN CONTROL PLANE ────── Restricted System Administration (/admin/*)
    ├── /admin/login          Dedicated Admin Login (rejects non-admin roles)
    ├── /admin                Command Dashboard & Readiness Telemetry
    ├── /admin/officers       Personnel Directory & Activation Controls (Mutable)
    ├── /admin/checkpoints    Checkpoint Terminal Deployment (Mutable)
    ├── /admin/roles          Institutional RBAC Clearance Matrix (Read-Only)
    ├── /admin/reference-data Synthetic Benchmark Reference Dataset (Read-Only)
    ├── /admin/watchlists     Lookout Circulars Registry (Mutable, Synthetic)
    ├── /admin/configuration  Deterministic Forensics & Biometric Thresholds (Read-Only)
    ├── /admin/audit          Security Audit Trail & SHA-256 Chain Verification
    └── /admin/system-health  Live Subsystem Diagnostics (OCR, ArcFace, Liveness)
```

### Security & Clearance Boundaries:
1. **Frontend Route Protection**: Unauthenticated requests to `/admin/*` redirect to `/admin/login`. Authenticated non-admin personnel (`OFFICER`, `SUPERVISOR`, `ANALYST`) visiting `/admin` receive a clean **403 Forbidden** security screen and cannot view control-plane modules.
2. **Operational Nav Cleanup**: The legacy Administration sidebar item is completely removed from operational navigation. Only authenticated `ADMIN` users receive a discrete entry point to the Control Plane.
3. **Server-Side Authorization**: Every administrative API endpoint (`/api/v1/officers`, `/api/v1/checkpoints` mutations, `/api/v1/auth/security-events`, `/api/v1/reference/documents`) strictly enforces server-side `require_roles(["ADMIN"])`. Frontend checks never act as the sole security boundary.
4. **Synthetic Data Policy**: All watchlist records, lookout circulars, and reference documents are explicitly labeled **SYNTHETIC / DEMO** to prevent confusion with operational national security intelligence.
5. **No Metric Fabrication**: All dashboard metrics, subsystem states, and audit chain statuses are queried live from the host Python runtime. No fake AI accuracy percentages or fabricated uptime counts are generated.

---

## 4. Five Calibrated Demonstration Benchmarks

The workstation includes 1-click calibrated scenario loaders under the collapsible **DEMO / TEST SCENARIOS** drawer on `/scan`:

| Scenario | Document File | Traveler Photo | Expected Risk | Core Analytical Explanation |
|---|---|---|---|---|
| **1. Genuine Passport** | `sample_passport_genuine.jpg` | `sample_traveler_match.jpg` | **LOW RISK** (< 30) | ICAO 9303 MRZ valid; 88%+ face similarity; clean watchlist check. |
| **2. Tampered Photo / MRZ** | `sample_passport_tampered.jpg` | `sample_traveler_match.jpg` | **HIGH RISK** (> 70) | Photo boundary discontinuity, ELA compression variance, MRZ check digit failure. |
| **3. Identity Face Mismatch** | `sample_passport_genuine.jpg` | `sample_traveler_mismatch.jpg` | **HIGH RISK** (> 70) | Biometric facial similarity < 20%; triggers `FACE_MISMATCH` flag. |
| **4. Blacklisted Document** | `sample_passport_blacklisted.jpg` | `sample_traveler_match.jpg` | **HIGH RISK** (88) | Document `Z9982341` flagged in local reference lookout circular DB. |
| **5. Tampered Aadhaar** | `sample_aadhaar_tampered.jpg` | `sample_traveler_match.jpg` | **CHECKSUM ERROR** | Mathematical Dihedral D5 Verhoeff checksum algorithm failure. |

---

## 5. System Architecture & Diagnostics

```
                    ┌──────────────────────────────────────────────────────────┐
                    │       SSB Border Workstation (React 18 + Vite)           │
                    │   01 SCAN  →  02 ANALYZE  →  03 REVIEW  →  04 DECIDE     │
                    │   AI INFERENCE MODE: LOCAL / OFFLINE (Zero Cloud Cost)   │
                    └────────────────────────────┬─────────────────────────────┘
                                                 │ Multipart Form-Data
                                                 ▼
┌────────────────────────────────────────────────────────────────────────────────────────────┐
│                           FastAPI Backend Service (Python 3.10+)                           │
│                                                                                            │
│  1. OCR & Structured Parsing Engine (Tesseract / PaddleOCR / Local Regex Parsers)          │
│     ├─ PassportParser: ICAO 9303 TD3 MRZ Parsing & Composite Checksums                    │
│     ├─ AadhaarParser: 12-Digit Extraction & Mathematical Verhoeff D5 Checksum              │
│     └─ DrivingLicenceParser: State Code & Sarathi Format Logic                             │
│                                                                                            │
│  2. Multi-Signal Forensic Tampering Analysis                                               │
│     ├─ Error Level Analysis (ELA at 90% recompression baseline)                            │
│     ├─ Photo Boundary Edge Discontinuity (Canny Gradient Analysis)                         │
│     ├─ JPEG Artifact Analysis (8x8 Block DCT Quantization Grid Discontinuities)            │
│     ├─ EXIF Metadata Anomaly Detection (Editing signatures, timestamp anomalies)           │
│     └─ Generated Heatmap Image Overlay (/static/heatmaps/...)                              │
│                                                                                            │
│  3. Biometric Verification & Liveness Challenge Engine                                     │
│     ├─ Primary: ArcFaceONNXAdapter (InsightFace 512-D Cosine Similarity)                   │
│     ├─ Fallback: OpenCVGradient512DFallback (Offline Luminance + Sobel 512-D)              │
│     ├─ Engine Transparency: Explicitly reports active engine in API & UI                   │
│     └─ 4-Step Operator Liveness Flow (Look at Camera -> Turn -> Center -> Blink)           │
│                                                                                            │
│  4. Explainable Multi-Signal Risk Assessment                                               │
│     ├─ Component Breakdown: Validation (25%) | Forensics (40%) | Biometrics (35%)          │
│     ├─ Security Floor Overrides (Lookout circular matches, severe mismatches)              │
│     └─ Plain-Language Flag Catalog with Human-Readable Explanations                        │
│                                                                                            │
│  5. Security, PII Masking & Immutable SHA-256 Ledger                                       │
│     ├─ Server-side PII Masking: Passports (P*****67), Aadhaar (XXXX XXXX 9012)             │
│     ├─ CSV Audit Export: GET /api/v1/audit/export with Content-Disposition header          │
│     └─ Cryptographic Audit Chaining: SHA-256 record_hash and prev_log_hash linkage         │
└──────────────────────────────────────────────┬─────────────────────────────────────────────┘
                                               │ SQLAlchemy Engine Abstraction
                                               ▼
                         ┌────────────────────────────────────────────┐
                         │ Dual DB: SQLite (WAL) or PostgreSQL 16+    │
                         │ - checkpoints (Arbitrary border units)     │
                         │ - officers (Personnel & Checkpoint links)  │
                         │ - reference_documents (Watchlists)         │
                         │ - traveler_biometrics (512-D Embeddings)   │
                         │ - forensic_reports (Signal sub-telemetry)  │
                         │ - screening_logs (SHA-256 Hash Chain)      │
                         └────────────────────────────────────────────┘
```

---

## 6. Biometric Grounding & Fallback Architecture

The biometric subsystem enforces strict architectural honesty:
1. **`ArcFaceONNXAdapter`**: Loaded if `backend/app/core/assets/arcface_r50.onnx` and `onnxruntime` are available. Reports: `"ArcFace-InsightFace-512D (Production Mode)"`.
2. **`OpenCVGradient512DFallback`**: Zero-dependency local fallback utilizing 256 luminance + 256 Sobel spatial gradient magnitude features. Reports: `"OpenCV-SpatialGradient-512D (Offline Fallback)"`.
3. **Liveness Verification**: Supports 4-step operator prompt flow (`LOOK AT CAMERA`, `TURN HEAD`, `RETURN CENTER`, `BLINK`). When cameras are unavailable or denied in the browser, fallback photo upload is supported without interrupting the screening workflow.

---

## 7. Security, PII Masking & Audit Trail Integrity

### Server-Side PII Protection
In compliance with data privacy standards for border workstations:
- `GET /api/v1/audit/logs` returns `@computed_field def masked_document_number`.
  - Passport: `P1234567` → `P*****67`
  - Aadhaar: `1234 5678 9012` → `XXXX XXXX 9012`
  - Driving Licence: `DL-14-20200012345` → `DL-14****2345`
- Original unmasked values remain stored in the SQLite ledger to ensure deterministic SHA-256 record hash verification.
- Terminal stdout / logging sanitizes sensitive identification fields.

### Cryptographic Audit Verification
- **Endpoint**: `GET /api/v1/audit/verify-chain`
- **Output**: Returns `valid`, `is_valid`, `records_checked`, `total_records`, `verification_timestamp`, and `first_invalid_record`.
- Validates both individual `record_hash` integrity and sequential `prev_log_hash` parent linkage.

### CSV Audit Export
- **Endpoint**: `GET /api/v1/audit/export`
- **Headers**: `Content-Disposition: attachment; filename="ssb_audit_logs_<timestamp>.csv"`
- **Columns**: `timestamp`, `checkpoint`, `officer`, `document_type`, `masked_document_number`, `risk_score`, `risk_level`, `decision`, `major_flags`.

---

## 8. Automated Test Suite (160/160 Passing)

Execute the full backend test suite:
```powershell
.\venv\Scripts\python.exe -m pytest -q
```

### Verified Test Categories (160 Automated Tests):
- `tests/test_admin_portal_rbac.py` (20 Tests):
  - Strict 401 unauthenticated access rejection across all administrative endpoints.
  - Complete 403 Forbidden enforcement on `/api/v1/officers`, `/api/v1/checkpoints`, `/api/v1/auth/security-events`, and `/api/v1/reference/documents` for operational roles (`OFFICER`, `SUPERVISOR`, `ANALYST`).
  - Full privileged operational oversight and registry manipulation for verified `ADMIN` accounts.
  - Revoked admin session token rejection.
- `tests/test_training_workflow_auth.py` (11 Tests):
  - Unauthenticated rejection on `/screening/scenarios` and `/screening/scenarios/{key}/sample/{type}` (401).
  - Authenticated scenario retrieval for `OFFICER`, `SUPERVISOR`, and `ADMIN`.
  - Analyst role restriction (403 Forbidden).
  - Strict sample allowlist and path traversal prevention (`../../etc/passwd` rejection).
  - Revoked session token rejection and forged signature rejection.
  - Ephemeral multi-instance session verification across repeated `/auth/me` requests.
- `tests/test_auth_security.py` (51 Tests):
  - Argon2id password hashing and automatic legacy hash migration.
  - JWT claim validation (sub, role, jti, exp) and HMAC-SHA256 signature verification.
  - Session revocation, lockout, and checkpoint switching security.
- `tests/test_release_candidate_matrix.py` (15 Tests):
  - Cross-module end-to-end regression validation for all document types and biometric models.
- `tests/test_checkpoints_and_officers.py`: Multi-checkpoint creation, retrieval, and status filtering.
- `tests/test_audit_chain.py`: Genesis anchor, unbroken hash chain, tampered record detection, and PII masking.
- `tests/test_api.py`: CSV audit export, upload constraints, biometric engine reporting, and decision recording.
- `tests/test_ocr.py`: Document classification, MRZ extraction, and fallback parsing.
- `tests/test_validation.py`: ICAO 9303 checksums, Aadhaar Verhoeff D5 mathematical checks, watchlist lookups.
- `tests/test_tampering.py`: Error Level Analysis (ELA), JPEG 8x8 DCT grid, boundary Canny gradients, heatmap generation.
- `tests/test_risk_engine.py`: Weighted 25/40/35 risk model, floor escalations, and plain-language flag catalogs.
- `tests/test_screening_system.py`: End-to-end integration pipeline tests (all 5 calibrated scenarios).

---

## 9. Frontend Production Build

Validate the frontend bundle:
```powershell
cd frontend
npm run build
```
Build output completes in **< 1 second** with zero compilation errors.

---

## 10. Operational Guidelines & Institutional Standards

1. **Human-in-the-Loop**: All automated scores are advisory. The interface highlights `SYSTEM ASSESSMENT` and explicitly prompts for `OFFICER DECISION REQUIRED`.
2. **Explainable Terminology**: The console uses non-prejudicial terminology:
   - *"Potential manipulation indicator"* instead of *"Forgery detected"*
   - *"Reference database match"* instead of *"Criminal detected"*
   - *"Face similarity below threshold"* instead of *"Fake person"*
   - *"Limited metadata available"* for scanned documents rather than declaring tampering.
3. **100% Offline Capability**: All OCR, forensic signal calculations, biometric comparisons, and audit chain operations run locally without external cloud network requests.


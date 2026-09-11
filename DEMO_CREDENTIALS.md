# ECLIPSE SSB BORDER DOCUMENT SCREENING CONSOLE
## SIH26188 — Synthetic Demonstration Credentials & Role Matrix

> [!IMPORTANT]
> **DEVELOPMENT & EVALUATION BENCHMARK FIXTURES ONLY**
> All personnel names, badge identifiers, checkpoint assignments, and passwords listed below are synthetic evaluation fixtures seeded in `backend/app/db/init_db.py`.
> Production systems must never utilize demonstration credentials or expose passwords in client-side bundles.

---

## 1. Verified Role Credentials

| Role | Badge ID | Full Name | Primary Checkpoint | Assigned Terminals | Password | Intended Landing Route |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **OFFICER** | `SSB-7741` | Inspector R. K. Sharma | `CP-RAXAUL-01` | Raxaul, Jogbani | `officer123` | `/screening` |
| **OFFICER** | `SSB-7742` | Sub-Inspector Priya Nair | `CP-RAXAUL-01` | Raxaul | `officer123` | `/screening` |
| **OFFICER** | `SSB-7743` | Inspector Dinesh Kumar | `CP-RANIGANJ-01` | Raniganj, Hili | `officer123` | `/screening` |
| **SUPERVISOR** | `SSB-1002` | Asst. Commandant A. Verma | `CP-RANIGANJ-01` | Raniganj, Hili, Mahadipur | `super123` | `/review` |
| **SUPERVISOR** | `SSB-1003` | Asst. Commandant K. S. Rawat | `CP-RAXAUL-01` | Raxaul, Jogbani, Bhitthamore | `super123` | `/review` |
| **ANALYST** | `SSB-5099` | Senior Analyst P. Singh | `CP-PANITANKI-01` | Panitanki, Raxaul, Jaigaon, Raniganj | `analyst123` | `/analytics` |
| **ANALYST** | `SSB-5100` | Senior Analyst Ritu Saxena | `CP-SONAULI-01` | Sonauli, Banbasa, Rupaidiha, Bhitthamore | `analyst123` | `/analytics` |
| **ADMIN** | `SSB-0001` | Commandant M. S. Rawat | `CP-RAXAUL-01` | All Border Checkpoints (Unrestricted) | `admin123` | `/admin` (Admin Control Plane) |
| **ADMIN** | `SSB-0002` | DIG V. K. Malhotra | `CP-RAXAUL-01` | All Border Checkpoints (Unrestricted) | `admin123` | `/admin` (Admin Control Plane) |

---

## 2. Role-Based Access Control (RBAC) & Routing Matrix

| Section / Capability | Route | OFFICER | SUPERVISOR | ANALYST | ADMIN |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Screening Station** | `/screening` | ✅ Full | ✅ Scoped Review | ❌ Forbidden (403) | ✅ Full Override |
| **Review Queue** | `/review` | ❌ Redirect | ✅ Scoped | ❌ Forbidden (403) | ✅ Full |
| **Audit Ledger** | `/audit` | ✅ Scoped | ✅ Full Chain | ✅ Full Chain | ✅ Full Chain |
| **Screening Analytics** | `/analytics` | ❌ Redirect | ❌ Redirect | ✅ Full Intelligence | ✅ Full Intelligence |
| **Station Overview** | `/station` | ✅ Scoped | ✅ Regional | ✅ Sector-wide | ✅ Border-wide |
| **Admin Control Plane** | `/admin/*` | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden | ✅ Full Control |
| **Admin Login** | `/admin/login` | — | — | — | ✅ Authorized |

---

## 3. Calibrated Training Scenarios

The system includes 5 standard calibrated demonstration scenarios accessible on `/screening` when logged in as an authorized screening officer:

1. **Scenario 1 — Genuine Passport (`sample_passport_genuine.jpg` + `sample_traveler_match.jpg`)**:
   - Expected Risk: `LOW`
   - Verified MRZ checksums, valid photo boundaries, matching facial biometrics.
2. **Scenario 2 — Tampered Passport (`sample_passport_tampered.jpg` + `sample_traveler_match.jpg`)**:
   - Expected Risk: `HIGH`
   - Digital alteration anomalies detected via Error Level Analysis (ELA) and DCT coefficient analysis.
3. **Scenario 3 — Face Mismatch (`sample_passport_genuine.jpg` + `sample_traveler_mismatch.jpg`)**:
   - Expected Risk: `HIGH`
   - Genuine passport document presented by non-matching impostor traveler.
4. **Scenario 4 — Blacklisted Passport (`sample_passport_blacklisted.jpg` + `sample_traveler_match.jpg`)**:
   - Expected Risk: `HIGH`
   - Document identifier matches national lookout circular / INTERPOL red notice watchlists.
5. **Scenario 5 — Tampered Aadhaar (`sample_aadhaar_tampered.jpg` + `sample_traveler_match.jpg`)**:
   - Expected Risk: `HIGH`
   - Tampered numeric UIDAI identifier failing the Verhoeff checksum algorithm with photo boundary anomalies.

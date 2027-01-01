# Agro Detector administrator, authentication and email integration

**FYP F26CS070 · 1 January 2027**

The application runs with FastAPI, React and the existing MongoDB Atlas Cluster0. The requested primary address belongs to the only saved farmer. Its role and password remain unchanged. Administrator login was verified with a disposable Atlas account in a rolled-back transaction. Gmail authenticated the application and accepted a test message. Inbox receipt awaits confirmation.

## Results by task

| Task | Status | Evidence or remaining dependency |
|---|---|---|
| Project audit and backend configuration | COMPLETED AND VERIFIED | Reviewed the existing routes, environment names, persistence, browser client, permissions and test harness. Reused the existing signing key, database, collections and installed packages. |
| Administrator provisioning command | COMPLETED AND VERIFIED | New and existing account tests cover idempotence, wrong password, preserved hash and profile, session revocation and login. The Atlas test created a disposable admin and exercised protected endpoints. |
| Requested permanent administrator | BLOCKED — MANUAL ACTION REQUIRED | The current Agro Detector password must be entered at the local hidden prompt. No password reset, role change or verification override was performed on the saved account. |
| Login, logout and authorization | COMPLETED AND VERIFIED | Guest requests return 401 and farmer requests to administrator routes return 403. Atlas checks confirmed session revocation for both roles. |
| Dashboard, users and detections | COMPLETED AND VERIFIED | Real database counts, user search and filters, status changes, role checks, recent activity, detection references and empty states. The Atlas detection list was empty. The local integration test used an actual uploaded image with a manual label. |
| Contact storage and review | COMPLETED AND VERIFIED | Browser review persisted across reload. Atlas checked creation and resolution. Tests covered malformed input, duplicate prevention, database failure, selective retry and uncertain submission. |
| Gmail SMTP authorization and test submission | COMPLETED AND VERIFIED | Gmail negotiated TLS 1.3, authenticated the configured sender and accepted one test message for the team address. The hidden prompt saved the App Password in the ignored backend environment. FastAPI restarted and the API and Atlas health checks passed. |
| Welcome and verification email | IMPLEMENTED — LIVE VERIFICATION PENDING | Captured a real template and followed its link in Chrome. Verified expiry, invalid input, resend cooldown, reuse prevention and account state. Gmail submission and receipt remain pending. |
| Password reset email | IMPLEMENTED — LIVE VERIFICATION PENDING | Captured mail, changed the password, invalidated sessions and signed in with the new password. Unknown addresses receive the same response. Live Gmail delivery remains pending. |
| Contact notification and visitor confirmation | IMPLEMENTED — LIVE VERIFICATION PENDING | Captured both messages and checked recipient, Reply-To, reference, HTML escaping, throttling and provider states. No external email was sent. |
| Atlas integration | COMPLETED AND VERIFIED | Verified the selected database, all 17 collections, 55 indexes, authenticated operations, authorization and rollback. No test accounts, submissions or tokens remained. |
| Frontend integration and responsive layouts | COMPLETED AND VERIFIED | Chrome exercised Vite, Uvicorn and isolated MongoDB. Dashboard, users, detections and contact messages fit 320, 375, 768, 1024 and 1440 pixels. Live public pages and guest redirect passed against Atlas. |
| Live workflow with the permanent account and real inboxes | BLOCKED — MANUAL ACTION REQUIRED | Requires administrator provisioning and recipient confirmation. |

## How the implementation works

### Accounts and permissions

Public registration normalizes email and mobile numbers, permits only farmer accounts and reserves the configured primary address. The local provisioning command verifies an existing account's password or requests a new profile and hidden password. It never grants access from an email match at login. Promotion preserves the existing record, changes its session version, revokes previous sessions and records an audit event.

The backend uses Argon2id and a signed 30-minute session cookie with HttpOnly, SameSite Strict, an /api path and Secure in production. MongoDB stores a session identifier, version, expiry and revocation state. The API checks the active account for each private request. Expired sessions require a fresh login. Origin checks, restricted CORS, request limits and typed input validation remain in place.

Administrators cannot suspend or demote themselves. The primary administrator is protected from changes by peers. Only the primary can manage other administrators. Changing roles requires a verified administrator, and promotion requires a verified recipient. The browser asks for confirmation. Both status and role changes invalidate existing sessions. A concurrent role change prevents a stale farmer self-deactivation request from affecting the promoted account.

### Email and contact handling

Registration and recovery use background workers. The verification and recovery links use the trusted frontend origin, with random tokens in a fragment that the browser removes on opening. Only digests are persisted. Atomic token consumption checks purpose, expiry and prior use. The API also checks the account version, address and status. Recovery links last 15 minutes, verification links 24 hours. Each purpose has a one-minute account cooldown in addition to IP limits. Enabling email preferences requires verification.

Contact data is validated and stored before notification. Matching requests within five minutes return the existing reference. The notification includes the sender, subject, message, time and reference. Visitor confirmations are limited to one per recipient per UTC hour and skipped for the team inbox. An administrator may retry only failed or unconfigured team notifications. The API atomically marks a retry pending. A lost connection during transmission can leave acceptance unknown. Check the mailbox and provider before retrying uncertain outcomes. SMTP acceptance alone cannot confirm inbox receipt.

### API and database

The [generated API index](docs/API.md) covers all 76 method and path combinations. One new operation, `POST /api/admin/contact-messages/{id}/retry`, reuses the existing message record. The following existing routes support this phase.

| Workflow | Routes under /api |
|---|---|
| Session and account | POST /auth/register, /auth/login, /auth/logout · GET /auth/me · GET, PATCH and DELETE /users/me · PUT /users/me/password |
| Account mail | POST /auth/forgot-password, /auth/reset-password, /auth/request-verification, /auth/verify |
| Administration | GET /admin/dashboard, /admin/users, /admin/detections, /admin/activity-logs · PATCH /admin/users/{id} · POST /admin/users/{id}/notifications |
| Contact | POST /contact · GET /admin/contact-messages · PATCH /admin/contact-messages/{id} |
| Health | GET /health, /health/database, /health/services |

The [database dictionary](docs/DATABASE.md) describes the 17 collections. The phase uses users, user_sessions, password_reset_tokens, notifications, contact_messages, activity_logs and detections. Dashboard totals also read feedback, datasets, models and diseases. Both account link purposes use the existing token collection. Only user_sessions and password_reset_tokens have TTL indexes. The unique email, mobile and token hash indexes remain intact. No normalized email duplicates were found.

Four additional indexes cover users.verified, activity_logs by actor_role and descending creation date, and separate sparse unique contact submission and confirmation keys. Legacy contact records without those keys remain valid. The final Atlas inspection counted one user, zero detections, zero contact messages and zero temporary account tokens.

## Verification and corrections

The three automated suites passed **72 tests** in total. Browser integration against the local API is included in the Python count.

| Check | Status | Observed result |
|---|---|---|
| Ruff and TypeScript | COMPLETED AND VERIFIED | Ruff passed on the backend, scripts and tests. The frontend lint command runs TypeScript with no emit and passed. |
| Python and local browser integration | COMPLETED AND VERIFIED | 28 passed. The local browser used FastAPI, Chrome, Vite, temporary MongoDB and a private pipe for intercepted mail. One Starlette warning concerns future TestClient compatibility with HTTPX. |
| Vitest and Testing Library | COMPLETED AND VERIFIED | 21 passed across two test files. |
| Playwright regression suite | COMPLETED AND VERIFIED | 23 passed with isolated UI fixtures, including English and Urdu layouts. These tests do not establish external mail delivery. |
| Production compilation and offline browser preview | COMPLETED AND VERIFIED | TypeScript and Vite built successfully. Chrome checked 47 cached public assets, offline navigation, exclusion of API responses and the administrator sign-in boundary. |
| Live read-only browser check | COMPLETED AND VERIFIED | Three Atlas reference records matched the page at the live development origin. Checks included 320, 375 and 1440 pixel layouts, guest redirection and service health. |
| Atlas transaction check | COMPLETED AND VERIFIED | FastAPI TestClient with Atlas verified registration, both account link purposes, reset login, guest and farmer restrictions, administrator provisioning and login, totals, record lists, suspension, reactivation, contact resolution and logout. Mail was captured. |
| Git and configuration review | COMPLETED AND VERIFIED | Private files are ignored and the diff whitespace check passed. Scanned Git-visible files, built assets and local history for configured values and selected credential patterns. No matches were found. This targeted scan cannot rule out every possible secret. |

### Issues addressed

- The development machine's public IP had changed. Added only its current address to the existing Atlas access list. Preserved existing entries, database credentials and TLS verification.
- Logout had opened a separate database connection outside the test transaction. It now uses the normal FastAPI database dependency. The Atlas test rejects unscoped connections, checks revoked sessions, aborts all test writes and checks for residual records.
- The original browser check sampled layout immediately after resizing and once reported 1451 pixels at a 1440-pixel viewport. It passed on rerun. The revised check waits for fonts and browser layout, then requires the document to fit the viewport within two seconds. No scrolling was hidden. The user list refreshes when opened.
- The [guided Gmail setup](docs/OPERATIONS.md#email) resolved the missing SMTP credential. The 12 administrator and mail tests passed, including three new checks for accepted, failed and uncertain setup submissions. Only successful SMTP acceptance allows saving a new password. The live test subject was **Agro Detector SMTP test**.

## File inventory

| Area | Files |
|---|---|
| Added | `ADMIN_EMAIL_INTEGRATION_REPORT.md`, `backend/scripts/atlas_check.py`, `backend/tests/test_admin_mail.py` |
| Backend | `backend/.env.example`, `backend/app/{auth,config,database,documents,mail,records,schemas}.py`, `backend/scripts/manage.py`, `scripts/agro.ps1` |
| Tests | `backend/tests/browser.mjs`, `backend/tests/{conftest,test_api,test_browser,test_integration}.py` |
| Client | `src/components/ui.tsx`, `src/contexts/AppContext.tsx`, `src/pages/admin/{Dashboard,Operations,Users}.tsx`, `src/pages/auth/AuthPage.tsx`, `src/pages/farmer/Settings.tsx`, `src/pages/public/ContactForm.tsx`, `src/services/{api,workspace}.ts`, `src/types/index.ts` |
| Documentation | `README.md`, `backend/README.md`, `docs/{API,ARCHITECTURE,DATABASE,IMPLEMENTATION,OPERATIONS}.md` |

The local ignored backend environment holds the private configuration. No new package or dependency change was needed. No Git commit, push, record deletion or unrelated provider integration was performed.

## Remaining private steps

1. Run `.\scripts\agro.ps1 admin` and enter the existing Agro Detector password privately. This moves the existing farmer into the administrator workspace. The command checks login, dashboard, users, messages, detections and logout.
2. Confirm receipt of **Agro Detector SMTP test** in the team inbox or spam folder. Gmail setup is already complete on the development machine.
3. Use an authorized test mailbox to confirm the verification, recovery and contact messages. Compare the contact reference with the dashboard. Keep passwords and links private.

## Reproduction

Run from the project root in PowerShell. For separate services, use a terminal for each command. The combined launcher is an alternative.

```powershell
.\scripts\agro.ps1 backend
.\scripts\agro.ps1 frontend
# Combined launcher
.\start-agro-detector.bat
```

The local tests require Chrome and a local mongod executable. The Atlas browser check requires the development services running. The transaction check uses the configured Atlas connection and captured mail.

```powershell
.\scripts\agro.ps1 check
.\scripts\agro.ps1 test
npm.cmd run test:e2e
node scripts/verify-production.mjs
node backend/tests/atlas-smoke.mjs
Push-Location backend
try { .\.venv\Scripts\python.exe -m scripts.atlas_check } finally { Pop-Location }
```

The local test command includes the browser integration workflow. To repeat that workflow alone, use `.\scripts\agro.ps1 integration`. See [operations](docs/OPERATIONS.md) for setup, configuration, troubleshooting and deployment considerations.

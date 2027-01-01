# Windows installation and operations

## First start

Use a VS Code terminal in the Agro Detector project root. The verified machine used Python 3.14, Node 24, Google Chrome and Windows PowerShell. Use Python 3.11 or later, Node 22.12 or later and npm. No TensorFlow installation is needed.

```powershell
.\scripts\agro.ps1 setup
.\scripts\agro.ps1 check
.\scripts\agro.ps1 seed
.\start-agro-detector.bat
```

Setup reuses or creates `backend/.venv`, installs requirements and npm packages, prepares a missing backend environment from the example, and generates a random JWT key when blank. Configure Atlas before the check on a fresh checkout. The current machine already has the URI. Do not replace a working URI when installing dependencies.

Open [the app](http://localhost:5173), [Swagger](http://localhost:8000/docs), [REST health](http://localhost:8000/api/health/services) and [the live reference page](http://localhost:5173/features). Use localhost consistently for both services so the cookie and allowed origin match. Use Ctrl+C in the combined launcher terminal to stop its own development processes. If ports are occupied, locate the existing application window. Do not terminate unrelated processes.

| PowerShell command | Purpose |
|---|---|
| `.\scripts\agro.ps1 dev` | Combined launcher, same as the batch file |
| `.\scripts\agro.ps1 frontend` | Vite on localhost 5173 |
| `.\scripts\agro.ps1 backend` | Uvicorn on loopback port 8000 |
| `.\scripts\agro.ps1 atlas` | Prompt for SRV hostname, user and hidden password and encode credentials |
| `.\scripts\agro.ps1 init` | Check connectivity and ensure indexes |
| `.\scripts\agro.ps1 seed` | Insert missing reference data only |
| `.\scripts\agro.ps1 check` | Ping, ensure indexes, show counts without printing any records |
| `.\scripts\agro.ps1 admin` | Provision ADMIN_EMAIL and verify login, private endpoints and logout |
| `.\scripts\agro.ps1 gmail` | Open Google App Passwords, accept private input and save a new password only after a successful Gmail SMTP test |
| `.\scripts\agro.ps1 smtp` | Submit a test message to CONTACT_RECEIVER_EMAIL using SMTP |
| `.\scripts\agro.ps1 test` | Ruff, isolated Python and browser suite, TypeScript, Vitest and frontend build |
| `.\scripts\agro.ps1 integration` | Real Vite, Uvicorn and temporary MongoDB browser workflow |
| `npm.cmd run test:e2e` | Existing Playwright UI regression suite with fixtures on port 5179 |
| `node scripts/verify-production.mjs` | Test the built public shell offline on port 4173 after npm.cmd run build |
| `node backend/tests/atlas-smoke.mjs` | Read-only browser verification with the full app running on its default ports |

## Administrator access

Set ADMIN_EMAIL in the private backend environment. Public registration at /register reserves this address. Use `.\scripts\agro.ps1 admin` from an interactive terminal. The prompt hides passwords. Never use an Atlas or Gmail password for web login.

- For an existing active account, enter its current Agro Detector password. Promotion preserves the profile, password hash and verification flag and signs out other sessions. The account will use /admin/login instead of /login. Repeating the command verifies the same account without resetting it. A wrong password or inactive account stops provisioning.
- For a new account, enter a name, unique Pakistani mobile number, district and a new password. Choose 8–128 characters with uppercase, lowercase, digit and symbol characters. Confirm the password.
- The command checks administrator login, dashboard, user list, messages, detections and logout. If login fails after provisioning, fix the reported dependency and repeat the command. In [administrator settings](http://localhost:5173/admin/settings), request a verification link before changing roles. Both parties must be verified for promotion.
- Use the dashboard for counts and recent activity. Users supports role, status, district and verification filters. Account changes require confirmation and invalidate sessions. Detections shows saved images and available results. Contact messages supports search, filtering, review status and selective retries. The API blocks self-suspension and protects the primary administrator.

## Backend configuration

`backend/.env` is private. `backend/.env.example` contains key names and placeholders. Restart the API after edits. Store production secrets in the deployment environment.

| Variable | Meaning |
|---|---|
| MONGODB_URI | Secret SRV driver URI for Cluster0 with percent-encoded credentials. Use the local prompt to avoid manual encoding |
| MONGODB_DATABASE | agro_detector_db |
| JWT_SECRET_KEY | Random server signing key of at least 32 characters. Rotation invalidates existing cookies |
| JWT_ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES | HS256 and 30 minutes by default |
| FRONTEND_URL | Exact allowed browser origin, default http://localhost:5173, without a trailing slash |
| APP_ENV | development for this machine. Set production for HTTPS deployment. Test is reserved for isolated tests |
| IMAGE_DIRECTORY | Optional absolute private path outside the web root, default under the Windows user profile |
| BACKEND_URL | Development API origin for reference. The browser uses VITE_API_BASE_URL with the /api suffix |
| ADMIN_EMAIL | Primary administrator address. Set it before public registration |
| SMTP_HOST, SMTP_PORT, SMTP_USE_TLS | smtp.gmail.com, 587 and true for Gmail STARTTLS |
| SMTP_USERNAME, EMAIL_FROM, EMAIL_FROM_NAME | Google account, sender address and display name. Legacy SMTP_USER and SMTP_FROM are supported |
| SMTP_PASSWORD, CONTACT_RECEIVER_EMAIL | Private App Password and notification inbox |
| PASSWORD_RESET_TOKEN_EXPIRE_MINUTES, EMAIL_VERIFICATION_TOKEN_EXPIRE_HOURS | Defaults and maximums of 15 minutes and 24 hours respectively |
| EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY, EMAILJS_PRIVATE_KEY | Existing contact template configuration and optional server key |
| MODEL_PATH, IMAGE_STORAGE_URL, OPENWEATHER_API_KEY, DIALOGFLOW_PROJECT | Future adapter settings. These do not switch on providers |

Only `VITE_API_BASE_URL` is needed by the normal frontend. Default `http://localhost:8000/api`. No private JWT, database or mail settings belong in Vite. The browser does not import historic local accounts.

## Atlas access and diagnostics

Project 0 is [6b3403d7443ccfa42d3d9d83](https://cloud.mongodb.com/v2/6b3403d7443ccfa42d3d9d83#/overview). Use only the existing free Cluster0. A local [Atlas CLI](https://www.mongodb.com/docs/atlas/cli/current/install-atlas-cli/) is in the ignored backend/.tools directory on the development machine. The API uses PyMongo directly and does not require an ongoing CLI session.

1. If management access expires, run `.\backend\.tools\atlas.exe auth login --authType UserAccount --output plaintext --projectId 6b3403d7443ccfa42d3d9d83` and complete browser sign-in.
2. If your public IP changes, check Network Access first. Add only the current IP in Atlas or run `.\backend\.tools\atlas.exe accessLists create --currentIp --projectId 6b3403d7443ccfa42d3d9d83`. Never allow all networks.
3. The application uses `agro_admin` with readWrite only on agro_detector_db, scoped to Cluster0. On another trusted machine obtain the driver hostname from Connect → Drivers, then run the local atlas action with the database credentials. Never use the dashboard link as the driver URI.
4. If connection checks fail, verify Cluster0 is available, network access propagation, the current outgoing IP, DNS SRV resolution, outbound MongoDB connectivity and the machine clock and certificate trust. For authentication errors verify the database account and encoding. If ping succeeds but initialization fails, inspect index conflicts and the assigned readWrite role. Never disable TLS verification, drop existing indexes or clear data as a troubleshooting shortcut.

## Email

For first-time setup on this machine, run `.\scripts\agro.ps1 gmail` from the project root. The command shows the configured sender and recipient and opens Google's App Passwords page. Select the sending account, complete any Google security prompts and create an App Password named Agro Detector. Paste the 16 characters into the hidden terminal prompt and press Enter. A blank entry cancels. The command sends one test message and saves SMTP_PASSWORD in the ignored backend/.env only after Gmail accepts the test. It refuses to overwrite an existing password. Restart the backend and check the inbox or spam folder. For subsequent tests use `.\scripts\agro.ps1 smtp`.

### Manual configuration and verification

The backend saves a submission before attempting notification. SMTP takes precedence for contact. Otherwise the existing EmailJS template is used when configured. Password reset and verification require SMTP. No live inbox receipt is inferred from an HTTP response.

1. Sign in to the sending [Google Account](https://myaccount.google.com/security). Under Security & sign-in, find How you sign in to Google. Turn on [2-Step Verification](https://support.google.com/accounts/answer/185839?hl=en) and finish the prompts.
2. Open [App Passwords](https://myaccount.google.com/apppasswords), sign in again if requested, enter Agro Detector as the application name and choose Create. If unavailable, check [Google's restrictions](https://support.google.com/accounts/answer/185833?hl=en) for managed accounts, Advanced Protection or security-key-only setups.
3. In `backend/.env` set SMTP_HOST to smtp.gmail.com, SMTP_PORT to 587, SMTP_USE_TLS to true, and SMTP_USERNAME and EMAIL_FROM to the sending address. Check CONTACT_RECEIVER_EMAIL. Enter the generated App Password without spaces directly in SMTP_PASSWORD. Keep it out of chat, terminal commands, Git and frontend files. Never use the regular Google password.
4. Save the file, restart FastAPI and run `.\scripts\agro.ps1 smtp`. Check the recipient's inbox and spam folder. If submission fails, check outbound port 587, the account and App Password. A Google account password change revokes App Passwords. An unknown result requires checking for existing mail before resubmission.
5. Register an authorized test account. Open the welcome link and choose Verify account. If it expires, sign in and use Settings to resend after one minute. Confirm the verified badge. Use /forgot-password to request a reset, follow the link, choose a new password and sign in again. Verification lasts 24 hours and reset lasts 15 minutes. The browser clears each fragment on opening. If refreshed before completion, reopen the original email link. Development links require the application running on the device opening localhost.
6. Submit a genuine contact message. Check the reference and notification status in /admin/contact-messages and compare with actual inbox receipt. The validated visitor address becomes Reply-To. Matching submissions are deduplicated for five minutes. A generic visitor confirmation is limited to once per recipient per UTC hour and skipped for the team inbox. Retry notification is available only for failed or unconfigured team notifications. Check provider records for pending or unknown outcomes. A saved message remains available independently of mail.

Setting SMTP_HOST selects SMTP even with a missing password. Only a blank host allows the optional legacy [EmailJS contact template](emailjs-contact.html). No second provider is attempted after an SMTP failure.

## Reproducing tests

The Python suite launches a fresh loopback mongod on a random port with random database names, temporary image storage and disabled external mail. Install [MongoDB Community Server](https://www.mongodb.com/try/download/community) on a fresh test machine or provide the verified Windows mongod.exe at backend/.tools/mongod.exe. Alternatively set TEST_MONGOD to its full path. The current machine has a verified 8.0.40 binary there. Chrome must be installed for the two browser suites. Test code never drops the live database. The separate live smoke check reads reference data and health without registration or email.

For a separate live check run the following from the project root. Normal connection initialization ensures indexes. The test scopes disposable records to a single Atlas transaction, captures messages locally, aborts the transaction and checks for residual test accounts, tokens and messages. It requires transaction support and access to the configured Atlas cluster. It never submits mail.

```powershell
Push-Location backend
try { .\.venv\Scripts\python.exe -m scripts.atlas_check } finally { Pop-Location }
```

## Deployment boundary

Build with `npm.cmd run build`. Serve dist over HTTPS with SPA fallback and route /api to Uvicorn on the same site. Set the production API URL before building. Set APP_ENV to production and FRONTEND_URL to the exact HTTPS origin. Restrict inbound traffic, trusted proxy headers and Atlas network access. Restrict access to the service account's files. Plan durable shared image storage, backups, retention and monitoring of Atlas usage, logs and pending notifications. Replace process-local throttling with a shared implementation for multiple workers. Disable development servers and limit access to documentation on public deployments.

Before enabling inference, supply a reviewed model artifact, preprocessing specification, class map and validated metrics. Integrate weather only with a valid provider account, timestamps and location consent. Connect Dialogflow using server credentials and enforce explicit context sharing. Verify each service against actual responses before changing its health status.

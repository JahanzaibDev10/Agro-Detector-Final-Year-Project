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
| `.\scripts\agro.ps1 admin` | Create the first or another explicitly authorized administrator |
| `.\scripts\agro.ps1 test` | Ruff, isolated Python and browser suite, TypeScript, Vitest and frontend build |
| `.\scripts\agro.ps1 integration` | Real Vite, Uvicorn and temporary MongoDB browser workflow |
| `npm.cmd run test:e2e` | Existing Playwright UI regression suite with fixtures on port 5179 |
| `node scripts/verify-production.mjs` | Test the built public shell offline on port 4173 after npm.cmd run build |
| `node backend/tests/atlas-smoke.mjs` | Read-only browser verification with the full app running on its default ports |

VS Code also lists the PowerShell actions under Run Task. To register a farmer use /register. Enter administrator details only at the admin prompt. The mobile must be a Pakistani mobile number and the email and mobile must both be unique. Use a strong new password containing uppercase, lowercase, digit and symbol characters, 8–128 characters. The password prompt does not echo. Sign in at /admin/login. Never use the Atlas database username for web login.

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
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM | STARTTLS server and authenticated sender |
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

The backend saves a submission before attempting notification. SMTP takes precedence for contact. Otherwise the existing EmailJS template is used when configured. Password reset and verification require SMTP. No live inbox receipt is inferred from an HTTP response.

1. Enable Google 2-Step Verification on the sending account. Generate a dedicated [Google app password](https://support.google.com/mail/answer/185833?hl=en) in [App Passwords](https://myaccount.google.com/apppasswords). If the account policy blocks this option, use an authorized STARTTLS provider.
2. In backend/.env set SMTP_HOST to smtp.gmail.com, SMTP_PORT to 587, both SMTP_USER and SMTP_FROM to the sending Gmail address, and SMTP_PASSWORD to the generated app password without spaces. Never use the regular Google password. Restart the backend.
3. Contact SMTP sends to jahanzaibc03@gmail.com and sets Reply-To to the validated visitor address. For the optional [EmailJS REST provider](https://www.emailjs.com/docs/rest-api/send/), ensure the existing [template](emailjs-contact.html) fixes To Email to jahanzaibc03@gmail.com and Reply-To to {{reply_to}}. Confirm server requests are enabled for the account and add EMAILJS_PRIVATE_KEY locally if required. The backend does not fall back to a second service after a failed SMTP attempt.
4. Use a genuine submission to check the administrator inbox and actual receipt separately. Failed email does not remove the message. No automatic email retries are scheduled.

## Reproducing tests

The Python suite launches a fresh loopback mongod on a random port with random database names, temporary image storage and disabled external mail. Install [MongoDB Community Server](https://www.mongodb.com/try/download/community) on a fresh test machine or provide the verified Windows mongod.exe at backend/.tools/mongod.exe. Alternatively set TEST_MONGOD to its full path. The current machine has a verified 8.0.40 binary there. Chrome must be installed for the two browser suites. Test code never drops the live database. The separate live smoke check reads reference data and health without registration or email.

## Deployment boundary

Build with `npm.cmd run build`. Serve dist over HTTPS with SPA fallback and route /api to Uvicorn on the same site. Set the production API URL before building. Set APP_ENV to production and FRONTEND_URL to the exact HTTPS origin. Restrict inbound traffic, trusted proxy headers and Atlas network access. Restrict access to the service account's files. Plan durable shared image storage, backups, retention and monitoring of Atlas usage, logs and pending notifications. Replace process-local throttling with a shared implementation for multiple workers. Disable development servers and limit access to documentation on public deployments.

Before enabling inference, supply a reviewed model artifact, preprocessing specification, class map and validated metrics. Integrate weather only with a valid provider account, timestamps and location consent. Connect Dialogflow using server credentials and enforce explicit context sharing. Verify each service against actual responses before changing its health status.

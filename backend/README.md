# Agro Detector API

Use the project root terminal. Run `.\scripts\agro.ps1 setup` once, configure the ignored `backend/.env`, then run `.\scripts\agro.ps1 check` and `.\scripts\agro.ps1 backend`. FastAPI exposes Swagger at http://localhost:8000/docs. Start the full stack with `start-agro-detector.bat`.

See [installation and operations](../docs/OPERATIONS.md), [database dictionary](../docs/DATABASE.md), [REST API](../docs/API.md), [system design](../docs/ARCHITECTURE.md) and [verification](../ADMIN_EMAIL_INTEGRATION_REPORT.md). Pytest uses isolated local MongoDB. The separate `python -m scripts.atlas_check` command uses Atlas inside an explicitly aborted transaction with captured mail.

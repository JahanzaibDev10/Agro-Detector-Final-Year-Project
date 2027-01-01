# Agro-Detector

**AI-Smart Soil and Crop Analysis System** — a bilingual agricultural technology platform for farmers and researchers in Bahawalpur, Punjab, Pakistan.

University of Central Punjab · Faculty of Information Technology and Computer Science

Group **F26CS070** · Supervisor **Ihtisham ul Haq**

**Muhammad Abdullah** — L1F23BSCS0556 · **Jahanzaib** — L1F23BSCS0560

## Development

Use Python 3.11 or later, Node 22.12 or later, npm and Windows PowerShell. In a VS Code terminal at the project root run the following commands. On a new machine, configure backend/.env after setup and before the database check.

```powershell
.\scripts\agro.ps1 setup
.\scripts\agro.ps1 check
.\scripts\agro.ps1 seed
.\start-agro-detector.bat
```

Open [Agro Detector](http://localhost:5173) and [API documentation](http://localhost:8000/docs). Create a farmer at /register. Use `.\scripts\agro.ps1 admin` for the first administrator, then /admin/login. The production client and normal development server require FastAPI. They never sign in using demonstration data.

## FYP technical documents

- [Setup, Atlas, mail and deployment](docs/OPERATIONS.md)
- [System design, security and sequences](docs/ARCHITECTURE.md)
- [Database design and dictionary](docs/DATABASE.md)
- [REST and validation models](docs/API.md)
- [Implementation checklist and actual verification](docs/IMPLEMENTATION.md)

The original UI test scenarios run in a separate fixture environment. [Requirements](REQUIREMENTS.md), [traceability](docs/TRACEABILITY.md) and [prior verification](docs/VERIFICATION.md) preserve the historical prototype scope. The pages now use server records with private image downloads. CNN inference, live weather and automated replies remain disconnected. The existing rule-based planners provide illustrative guidance.

## Stack and structure

React + TypeScript + Vite · Tailwind CSS · shadcn-style CVA/Radix primitives · Lucide · React Router · TanStack Query · React Hook Form + Zod · Recharts · i18next · jsPDF · fflate · Vitest/RTL · Playwright.

```text
src/
  components/     Shared UI, uploader and charts
  contexts/       Identity, theme, connectivity and toasts
  data/           Labelled demonstration fixtures
  i18n/           i18next and React text localization runtime
  locales/ur/     Urdu interface dictionary
  layouts/        Public and protected role shells
  pages/public/   Marketing, contact, resources, policies
  pages/auth/     Authentication and recovery screens
  pages/farmer/   Farmer workflows
  pages/admin/    Research administration
  routes/         Lazy-loaded route definitions
  services/       API client, account data and test fixtures
  tests/          Unit/component workflow tests
  types/          Shared domain interfaces
  utils/          Compression, PDF, CSV and ZIP
e2e/              Chromium route/workflow tests
public/           Brand assets, manifest, offline worker
```

## Routes

| Access | Routes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public | `/`, `/features`, `/how-it-works`, `/about`, `/contact`, `/faq`, `/privacy-policy`, `/terms-and-conditions`, `/help`                                                                                                                                                                                                                                                                                                                                                                                  |
| Auth   | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-account`, `/admin/login`                                                                                                                                                                                                                                                                                                                                                                                                       |
| Farmer | `/farmer/dashboard`, `/farmer/onboarding`, `/farmer/profile`, `/farmer/soil-analysis`, `/farmer/soil-analysis/result/:id`, `/farmer/disease-detection`, `/farmer/disease-detection/result/:id`, `/farmer/crop-recommendation`, `/farmer/fertilizer-advice`, `/farmer/weather`, `/farmer/alerts`, `/farmer/irrigation`, `/farmer/chatbot`, `/farmer/history`, `/farmer/history/:id`, `/farmer/reports`, `/farmer/feedback`, `/farmer/settings`, `/farmer/notifications`, `/farmer/help`                |
| Admin  | `/admin/dashboard`, `/admin/contact-messages`, `/admin/detections`, `/admin/users`, `/admin/users/:id`, `/admin/datasets`, `/admin/datasets/soil`, `/admin/datasets/leaf`, `/admin/datasets/upload`, `/admin/datasets/:id`, `/admin/models`, `/admin/models/soil`, `/admin/models/disease`, `/admin/models/:id`, `/admin/knowledge-base`, `/admin/knowledge-base/create`, `/admin/knowledge-base/:id/edit`, `/admin/feedback`, `/admin/reports`, `/admin/analytics`, `/admin/audit-logs`, `/admin/system-health`, `/admin/settings`, `/admin/profile` |

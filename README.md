# Agro-Detector

**AI-Smart Soil and Crop Analysis System** — a bilingual agricultural technology frontend for farmers and researchers in Bahawalpur, Punjab, Pakistan.

University of Central Punjab · Faculty of Information Technology and Computer Science

Group **F26CS070** · Supervisor **Ihtisham ul Haq**

**Muhammad Abdullah** — L1F23BSCS0556 · **Jahanzaib** — L1F23BSCS0560

## Development

Use Node.js **22.12+** (Node 24 recommended).

```sh
npm install
npm run dev
```

Open <http://localhost:5173>.

```sh
npm run build       # TypeScript and production bundle
npm run preview     # Production preview
npm test            # Vitest + React Testing Library
npx playwright test # Browser routes and workflows
```

Browser tests default to installed Google Chrome. Adjust the channel in [playwright.config.ts](./playwright.config.ts), or install Playwright Chromium and remove the channel setting. Production hosting needs SPA fallback to `index.html`.

## Demo access

| Role          | Email                    | Password   | Entry          |
| ------------- | ------------------------ | ---------- | -------------- |
| Farmer        | farmer@agrodetector.demo | Farmer123! | `/login`       |
| Administrator | admin@agrodetector.demo  | Admin123!  | `/admin/login` |

These are public **demo credentials**, not production accounts. Registration only creates farmers. Registered passwords and changes are held in memory until refresh, never in browser storage. After reload, a locally registered farmer can use **Farmer123!**. Recovery uses a local demonstration link; no email/SMS is sent. The verification code is **123456**.

Remembered identity stores a demo user ID only. Without “Remember me,” it uses session storage. Browser protection is demonstration only; FastAPI must enforce authorization, ownership and account status.

## Experience

- The public website includes features, project information, FAQs, policies and an EmailJS contact form.
- Farmer workspace: farm profile, compressed camera/gallery/drop uploads, simulated soil/leaf results, crop/fertilizer advice, weather, alerts, irrigation, bilingual mock assistant, history, PDF reports, feedback and preferences.
- Research administration: farmer status, dataset review/labels/provenance/versions/ZIP export, illustrative model evaluation/promotion, knowledge publishing, feedback review, analytics, audit and health/configuration.
- Cream/forest-green branding, reusable cards/dialogs, responsive sidebar/mobile navigation, dark theme, English/Urdu direction, accessible forms, loading/error/empty states and offline indicators.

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
  services/       Typed REST client/contracts and mocks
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
| Admin  | `/admin/dashboard`, `/admin/users`, `/admin/users/:id`, `/admin/datasets`, `/admin/datasets/soil`, `/admin/datasets/leaf`, `/admin/datasets/upload`, `/admin/datasets/:id`, `/admin/models`, `/admin/models/soil`, `/admin/models/disease`, `/admin/models/:id`, `/admin/knowledge-base`, `/admin/knowledge-base/create`, `/admin/knowledge-base/:id/edit`, `/admin/feedback`, `/admin/reports`, `/admin/analytics`, `/admin/audit-logs`, `/admin/system-health`, `/admin/settings`, `/admin/profile` |

## Contact email setup

Connect a sending service in EmailJS. Create an email template with these settings.

| Template field | Value |
| --- | --- |
| To Email | `jahanzaibc03@gmail.com` (fixed recipient) |
| From Email | Default address of the connected service |
| From Name | `{{from_name}}` |
| Reply-To | `{{reply_to}}` |
| Subject | `Agro-Detector — {{subject}}` |

Paste [the HTML template](./docs/emailjs-contact.html) into the EmailJS code editor or use this plain text body.

```text
{{from_name}} <{{from_email}}>
Phone {{phone}}
Submitted {{submitted_at}} (UTC)
Subject {{subject}}

{{message}}
```

Set `VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID` and `VITE_EMAILJS_PUBLIC_KEY` in `.env.local` and your deployment build environment. Restart Vite or rebuild after changes. Vite exposes these values to browsers. Keep passwords and private keys out of the frontend.

**Submit Application** sends directly through EmailJS even in mock API mode. All three EmailJS settings are required. If delivery fails, the form retains the visitor's entries and displays an error. A hidden checkbox and a 15-second EmailJS browser throttle discourage spam. Restrict allowed origins in your EmailJS account. After setup, submit a test message and confirm the recipient and reply address in the inbox.

## API configuration

Copy [.env.example](./.env.example) to `.env.local`:

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_API_MODE=mock
```

[api.ts](./src/services/api.ts) handles tokens in memory, cookie-ready requests, errors, timeout and GET retry. [contracts.ts](./src/services/contracts.ts) contains all typed SDS endpoints, including multipart uploads. [mock services](./src/services/mock/index.ts) hold explicitly simulated behavior.

The final backend remains **FastAPI + MongoDB + TensorFlow CNN**, with **OpenWeatherMap** and **Google Dialogflow**. Real mode switches core adapters; admin mutations and local planners must be wired individually before real deployment. See [API guide](./docs/API.md) for contracts, additional proposed endpoints and integration steps. Never put provider secrets in Vite variables.

## Persistence and offline support

Demo profiles, compressed images, recommendations, conversations, alerts and admin changes persist in the `agro:` browser-storage namespace. Farmer records are owner-scoped. No passwords/tokens are persisted. Clear site data to restore fixtures, after downloading anything needed.

JPEG/PNG/WebP images up to 10 MB resize to at most 1200 pixels and compress locally. Offline users can queue up to five analyses with duplicate prevention and explicit retry/clear from History. Prior results and timestamped weather remain available. The production worker caches the shell/build assets, never API responses or credentials. An initial online visit is required; development does not register the worker.

Browser storage is finite and suited to small demonstrations. Real datasets need MongoDB metadata and object storage.

## Demonstration boundaries

- Predictions, metrics, charts, forecasts/alerts and assistant replies are **simulated**; no real AI training, inference or service integration is claimed.
- Seed photos are **demonstration placeholders**, not genuine Bahawalpur collection. Real provenance and consent require review.
- Photos do not measure soil pH/NPK/chemistry. Use laboratory tests. Disease results are not confirmed diagnoses; no unsupported pesticide dosage is supplied.
- Crop scores and watering windows are illustrative. Actual decisions require field inspection, live forecasts and expert advice.
- Recovery and notification delivery remain simulated. Contact messages use the configured EmailJS service.
- Urdu/accessibility coverage is tracked in [requirements](./REQUIREMENTS.md). Names, identifiers and user content keep their source language. Urdu reports embed the locally bundled Noto Naskh Arabic font with right-to-left layout; specialist linguistic and typography review remains recommended.

See [US-01–US-21 traceability](./docs/TRACEABILITY.md) and [executed verification](./docs/VERIFICATION.md). Implemented and verified are tracked separately.

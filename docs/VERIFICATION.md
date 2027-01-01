> Historical prototype record. See [current integration and results](IMPLEMENTATION.md) for the FastAPI and Atlas implementation.

# Verification record

Executed on **28 December 2026** using Node 24 and installed Google Chrome. Implementation status and practical limitations remain separate from test results.

## Executed checks

| Check                              | Result                                            | Evidence / coverage                                                                                                                                                                                                                                                                         |
| ---------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript + Vite production build | Passed                                            | `npm run build`; final assets and service worker emitted successfully                                                                                                                                                                                                                       |
| Vitest + React Testing Library     | **12 passed**                                     | Login errors, registration/mobile/password validation, password non-storage, farmer/admin credentials, guest and role guards, upload MIME/size, soil/leaf services, ownership/deletion, history filters, Urdu/RTL, farmer status/audit                                                      |
| Full Chromium suite                | **12 passed**                                     | `npx playwright test`; public/auth and protected route sweeps, image/result/PDF workflows, planning/save, chat/context, offline queue, registration/onboarding, recovery/password/account forms, dataset/version/ZIP, model promotion/retirement, knowledge publication and feedback review |
| Responsive navigation/layout       | Passed checks                                     | 1440px desktop public/farmer/admin sweeps; 390px farmer/admin route sweeps and public landing; no document overflow in checked routes                                                                                                                                                       |
| English/Urdu and theme preferences | Passed checks                                     | RTL persistence, translated settings, theme and notification preferences, locally embedded Arabic-font PDF export                                                                                                                                                                           |
| Automated accessibility            | **0 WCAG A/AA violations on six checked screens** | Axe scans: public home, login, farmer dashboard, soil upload, farmer settings, admin dataset gallery; contrast and link-name defects were fixed                                                                                                                                             |
| Runtime console                    | No page errors in checked workflows               | Browser workflow assertions and translation audit; last translation sweep also reported zero console errors                                                                                                                                                                                 |
| Production offline shell           | Passed                                            | Worker-controlled reload, cached weather with timestamp, and an unvisited lazy-loaded analysis route all work with network disabled                                                                                                                                                         |
| Dependency audit                   | **0 vulnerabilities**                             | `npm audit` after dependency updates                                                                                                                                                                                                                                                        |
| Agricultural imagery               | Reviewed                                          | Local optimized images; generated artwork and metadata explicitly illustrative, never claimed as genuine Bahawalpur collection                                                                                                                                                              |

The final crop imagery was followed by another production build, focused recommendation workflow check and offline-shell check.

## Coverage notes

- Public/auth entry sweep includes all 15 public/auth entry URLs. Farmer and administrator sweeps include all requested module routes, seeded detail/edit routes, and real generated result routes.
- Reports are actually downloaded: PDF signatures are checked; the Urdu PDF is checked for its embedded Noto Naskh Arabic font; dataset ZIP signature and contained export workflow are exercised.
- Core workflows persist and reload data. Farmer histories are owner-scoped and protected routes are tested for guest and wrong-role access.
- Model metrics, distributions/trends, weather, alerts, assistant answers and inference remain explicitly simulated. No real backend or model connection is implied by a successful frontend test.
- Source tests live in [unit/component tests](../src/tests/workflows.test.tsx) and [browser tests](../e2e/). Audit and offline check scripts are in [scripts](../scripts/).

## Practical limits and recommended follow-up

- Automated Chromium coverage is not a certification for every browser, screen reader or phone. Physical camera capture and GPS depend on device/browser permissions and should be checked on the intended farmer devices.
- Urdu prose and mixed-script PDF typography would benefit from native agricultural-language proofreading. User-entered content, personal names and technical IDs remain in their source language.
- Browser storage has a finite quota. Use small demo collections; real datasets need server metadata and image storage. Demo audit records are local and editable, not a secure production audit trail.
- Registration, recovery and password changes are deliberately memory-only; after refresh use the documented demo password. No email, SMS or push service is connected.
- The REST contracts and real-mode client are prepared, but local admin/planning adapters still require explicit FastAPI integration before a real deployment. The server must enforce authorization and ownership.
- The production shell requires an initial successful online visit. Optional remote Google Fonts fall back to system fonts offline; the bundled Arabic PDF font and application assets are cached locally.

No requested public, farmer or administrator module is replaced by an empty placeholder route. See [requirements](../REQUIREMENTS.md) and [user story traceability](./TRACEABILITY.md) for feature-level coverage.

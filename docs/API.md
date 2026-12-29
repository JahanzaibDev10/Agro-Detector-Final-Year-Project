# FastAPI integration

The planned architecture remains **Python FastAPI, MongoDB, TensorFlow CNN models, OpenWeatherMap and Google Dialogflow**. No external provider replaces it.

[api.ts](../src/services/api.ts) provides a configurable base URL, bearer token held in memory, cookie-ready credentials, centralized errors, a 12-second abort timeout and one GET retry. Mutations are never retried automatically. [contracts.ts](../src/services/contracts.ts) defines typed requests/responses and multipart file adapters.

## SDS endpoint coverage

| Area          | Endpoints under `/api/v1`                                              | Payload / response                                                               |
| ------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Auth          | POST `/auth/register`, `/auth/login`, `/auth/logout`                   | `RegistrationRequest`, `LoginRequest`, `LoginResponse`                           |
| Profile       | GET/PUT `/profile`                                                     | `Farm`                                                                           |
| Analysis      | POST `/analysis/soil`, `/analysis/leaf`                                | multipart image → `Analysis`                                                     |
| History       | GET `/history`, GET/DELETE `/history/{id}`, GET `/history/{id}/report` | search/type/date/page → `Page<Analysis>`, structured report or agreed PDF stream |
| Advice        | GET `/advice/fertilizer`, `/recommendations/crops`                     | `FertilizerRequest/Response`, `CropRequest`, `CropAdvice[]`                      |
| Weather       | GET `/weather/current`, `/weather/forecast`                            | location → `WeatherResponse`, `ForecastDay[]`                                    |
| Alerts        | GET `/alerts`, PATCH `/alerts/{id}/mute`                               | `Alert[]`, `{muted:boolean}`                                                     |
| Irrigation    | POST `/irrigation/plan`                                                | `IrrigationRequest/Response`                                                     |
| Chat/feedback | POST `/chat/message`, `/feedback`                                      | `ChatRequest`, `Feedback`                                                        |
| Datasets      | POST `/admin/datasets/soil`, `/admin/datasets/leaf`                    | multipart images and metadata → `DatasetImage[]`                                 |
| Reports       | GET `/admin/reports`                                                   | date/category → `ReportResponse`                                                 |
| Knowledge     | POST `/admin/knowledge-base`, PUT `/admin/knowledge-base/{id}`         | `Knowledge`                                                                      |
| Users         | GET `/admin/users`, PATCH `/admin/users/{id}`                          | `Page<User>`, allowlisted account/status changes                                 |
| Models        | POST `/admin/models/{id}/promote`                                      | `Model`                                                                          |
| Audit/health  | GET `/admin/audit-logs`, `/health`                                     | `Page<Audit>`, `HealthResponse`                                                  |

## Additional proposed endpoints

These UI operations currently use local mocks. Agree on these extensions before integration:

- POST `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify`, `/auth/refresh`; PUT `/account/password`; GET/PUT/DELETE `/account`.
- GET/PUT `/preferences`; PATCH `/alerts/{id}/read`; POST `/alerts/read-all`.
- POST/GET/DELETE `/recommendations/saved[/{id}]`; GET `/recommendations/{id}/report`.
- GET/POST/DELETE `/chat/conversations[/{id}]`; POST `/chat/messages/{id}/feedback`.
- GET `/admin/datasets`; GET/PATCH/DELETE `/admin/datasets/images/{id}`; POST `/admin/datasets/bulk`; POST/GET `/admin/datasets/versions`; GET `/admin/datasets/export`.
- GET `/admin/models[/{id}]`; POST `/admin/models/{id}/retire`; GET `/admin/models/{id}/evaluation`; GET `/admin/models/compare`.
- GET `/admin/knowledge-base`; PATCH `/admin/knowledge-base/{id}/status`.
- GET `/admin/feedback`; PATCH `/admin/feedback/{id}`; GET `/admin/analytics`; GET/PUT `/admin/settings`.

The public contact form sends through EmailJS independently of the REST API mode. See [contact email setup](../README.md#contact-email-setup) for the template fields and recipient.

## Migration

1. Implement schemas, server-enforced ownership/roles/status, secure authentication and authorized file storage. Browser guards are demonstration only.
2. Replace the operations in [mock services](../src/services/mock/index.ts) and local admin mutations with the corresponding `rest` adapter. Setting real mode alone does not wire every mock-only admin/planning action.
3. Use TanStack Query mutations and invalidate related queries. Do not automatically upload demonstration data to production.
4. Validate file signatures, size and dimensions on the server and replace data URLs with authenticated object-storage URLs. Add upload idempotency keys before automatic retries.
5. Integrate reviewed local TensorFlow models, actual measured evaluation results and calibrated uncertainty. Keep project targets separate from achieved metrics.
6. Connect external weather/chat providers through FastAPI; never expose their credentials in Vite variables. Retain context consent.
7. Use server actor identity/time for append-only audit events. Add HTTPS, restricted CORS, secure cookies and rate limits before deployment.

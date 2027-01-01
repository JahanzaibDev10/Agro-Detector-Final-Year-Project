# Agro Detector system design

The platform serves farmers and research administrators in English and Urdu. Public routes provide project information, cotton disease references and a contact form. Protected routes use the same React components and the existing dashboard layout. The server owns all persistent application data.

## System architecture

```mermaid
flowchart LR
    F[Farmer] --> R[React and Vite]
    A[Administrator] --> R
    V[Visitor] --> R
    R -->|JSON and cookie| API[FastAPI on Uvicorn]
    API --> Auth[Authentication and access policies]
    Auth --> Repo[PyMongo repositories]
    API --> Repo
    Repo -->|TLS| DB[(Cluster0 / agro_detector_db)]
    API --> Files[Private JPEG directory]
    API --> Mail[SMTP or contact EmailJS]
    API -. future .-> CNN[TensorFlow CNN]
    API -. future .-> Weather[OpenWeatherMap]
    API -. future .-> Chat[Dialogflow]
```

The application lifespan owns a pooled synchronous MongoClient for request workers and a small AsyncMongoClient pool for health probes. FastAPI runs blocking database, hashing, image and SMTP handlers in the worker pool. MongoDB stores record metadata. Authenticated downloads serve files from storage outside the Vite workspace.

## Browser communication

```mermaid
sequenceDiagram
    participant UI as React
    participant Client as API client
    participant API as FastAPI
    participant DB as MongoDB
    UI->>Client: Load page or submit change
    Client->>API: Credentialed request
    API->>API: Validate origin, fields and authorization
    API->>DB: Query allowed documents
    DB-->>API: Result
    API-->>Client: JSON or safe error
    alt Valid response
        Client-->>UI: Refresh record cache and render
    else Session expired
        Client-->>UI: Clear private cache and require login
    else Service error
        Client-->>UI: Show failure and retain editable inputs
    end
```

React keeps account data in memory. The client fetches paginated lists during sign-in and reload and refreshes affected lists after mutations. It retries failed network reads once by default. It never automatically retries writes. The offline upload queue holds up to five items in the active tab. Reloading or signing out clears it. Only language and theme persist in browser storage in normal use. The production worker excludes API requests. Fixture tests have a dedicated mode and port.

## Registration

```mermaid
sequenceDiagram
    actor Farmer
    participant Form as Registration form
    participant API as Account routes
    participant DB as MongoDB
    Farmer->>Form: Enter account details and consent
    Form->>API: POST /api/auth/register
    API->>API: Normalize email and mobile, validate, hash with Argon2id
    API->>DB: Insert farmer using unique indexes
    alt Duplicate identifier
        DB-->>API: Duplicate key
        API-->>Form: 409 Conflict
    else Created
        API->>DB: Store welcome notification, log and session
        API-->>Form: 201, safe account and HttpOnly cookie
        Form-->>Farmer: Open onboarding
    end
```

## Authentication and authorization

```mermaid
sequenceDiagram
    actor User
    participant Browser
    participant API
    participant DB as MongoDB
    User->>Browser: Enter email or mobile and password
    Browser->>API: POST /api/auth/login
    API->>DB: Read normalized identifier
    API->>API: Verify Argon2id, active status and workspace
    API->>DB: Insert expiring session
    API-->>Browser: Signed JWT in HttpOnly cookie
    Browser->>API: Request private resource
    API->>API: Check HS256, issuer, subject, session ID and expiry
    API->>DB: Check revocation, active account and version
    API->>DB: Read by owner or authorize administrator
    API-->>Browser: Scoped result
    Browser->>API: POST /api/auth/logout
    API->>DB: Revoke session
    API-->>Browser: Expire cookie
```

The cookie uses SameSite Strict, the /api path and Secure in production. Remembering a login only persists the cookie across browser restarts within the configured session lifetime. There is no long-lived refresh token. A new login is required after expiry. Server checks apply on every private request independently of the browser's periodic session check.

Public registration always assigns farmer. A local command creates the first administrator. Role and status changes require an administrator, block changes to the caller's own privileges, increment the account version, revoke outstanding sessions and record an event. Account deactivation preserves history. Knowledge publication requires a reviewer and source. A farmer cannot create assistant replies, supply model scores or retrieve someone else's records. Only administrators can view research datasets.

The local administrator command reserves the configured primary address and checks the current password before promoting an existing farmer. It preserves the account's verification flag. The API blocks self-demotion and self-suspension, protects the primary account and allows only the primary administrator to manage other administrators. Changing roles requires a verified administrator. Promotion also requires a verified recipient.

Account recovery uses a 15-minute link and email verification uses a 24-hour link. Both store SHA-256 digests in password_reset_tokens. The browser reads the link fragment into memory, immediately removes it from the address bar and submits the token in a JSON body on confirmation. A conditional MongoDB update claims an unused, unexpired token for its purpose. The API then checks the account version, email and active status. Password changes revoke prior sessions. A verification link never grants a session.

Registration and recovery schedule email in worker threads after the HTTP response. Recovery returns the same response for known and unknown addresses. Mail configuration failure returns 503 for either. A conditional user update limits each account to one attempt per purpose per minute. Verification also gates enabling email preferences. An SMTP refusal invalidates the link. An uncertain submission leaves it usable until expiry.

## Contact submission

Matching submissions within five minutes return the existing reference. A sparse unique index handles simultaneous submissions in the same five-minute interval. The visitor acknowledgement uses a separate unique key per recipient per UTC hour. The administrator retry endpoint atomically claims failed or unconfigured notifications. A pending, unknown or accepted outcome blocks automatic resubmission. Administrators should reconcile uncertain outcomes with provider records.

```mermaid
sequenceDiagram
    actor Visitor
    participant React
    participant API
    participant DB as MongoDB
    participant Mail as Email service
    Visitor->>React: Submit contact form
    React->>API: POST /api/contact
    API->>API: Validate, rate limit and resolve optional session
    API->>DB: Save New message with pending delivery
    alt Storage succeeded
        opt Provider configured
            API->>Mail: Notify project team
            Mail-->>API: Accept, refuse or time out
        end
        API->>DB: Update provider state
        API-->>React: 201 with id, timestamp and delivery status
    else Storage failed
        API-->>React: Error without email attempt
    end
```

Delivery values are pending, accepted, failed, unknown and unconfigured. A pending entry can remain after an interrupted update. Provider acceptance does not prove inbox delivery. Message review and provider delivery are independent. React cannot submit a fabricated delivery status.

## Connection lifecycle

```mermaid
flowchart TD
    S[Read backend settings] --> U{URI configured?}
    U -->|No| C[Configuration required in development]
    U -->|Yes| V[Validate Cluster0 hostname and TLS options]
    V --> P[Create pool and ping selected database]
    P --> I[Ensure indexes without dropping data]
    I --> R[Ready for application requests]
    P -->|Error| E[Safe error and retry on next database request]
    I -->|Error| E
    R --> H[Async ping on health request]
    H --> T[Return status, UTC check time and latency]
    R --> X[Close both pools at shutdown]
```

The monitoring screen checks every 30 seconds while visible and offers manual refresh. Frontend availability means the page rendered. The API round trip includes the database check. A ping measures connectivity. The management check also verifies index access and record counts. The model, weather and chatbot providers report Not Connected and respond with 503 until implemented.

## Security controls and limits

- Exact browser origin, credentialed CORS, rejection of foreign origins on writes, Fetch Metadata checks and strict cookies mitigate CSRF. Production requires HTTPS and a same-site frontend and backend.
- Typed inputs reject unexpected properties. ObjectIds and fixed server-selected query keys constrain access. Validation responses omit submitted values. Password fields, token digests and private image keys are excluded from serialized records.
- Contact submissions are limited to five per IP per five minutes. Login, registration, password recovery, password changes and image submissions have independent limits. These counters are local to each process. Deploy a shared limiter before adding workers or servers.
- Request bodies have a 4.5 MB limit. Validated images are decoded, re-encoded and served by identifier. No user-supplied filenames are used. Browser exports guard against spreadsheet formula prefixes.
- Responses use no-store, frame denial, no-sniff and no-referrer headers. Application errors omit exception details. Neither application logging nor the startup script prints database credentials.
- Separate writes to files, records, mail and audit events are not one atomic transaction. Monitor partial failures, reconcile orphaned files and pending email, and establish an approved retention policy before a larger rollout.

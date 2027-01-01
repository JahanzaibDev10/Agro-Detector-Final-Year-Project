# Database design and data dictionary

The application uses `agro_detector_db` in Project 0 on the existing free Atlas Cluster0. The application database user has readWrite on this database and is scoped to Cluster0. The Atlas management identity and application sign-in accounts are separate.

## Relationships

```mermaid
erDiagram
    USERS ||--o{ USER_SESSIONS : owns
    USERS ||--o{ PASSWORD_RESET_TOKENS : requests
    USERS ||--o{ DETECTIONS : uploads
    USERS ||--o{ RECOMMENDATIONS : saves
    USERS ||--o{ FEEDBACK : writes
    DETECTIONS o|--o{ FEEDBACK : contextualizes
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ CHAT_HISTORY : owns
    USERS ||--o{ WEATHER_HISTORY : requests
    USERS o|--o{ CONTACT_MESSAGES : submits
    USERS ||--o{ ACTIVITY_LOGS : generates
    DATASETS }o--o{ DATASET_VERSIONS : snapshotted
    DATASET_VERSIONS o|--o{ MODELS : named_by
    DISEASES o|--o{ KNOWLEDGE : named_by
    SETTINGS {
      string _id PK
      string name
      string notice
    }
```

MongoDB stores ObjectIds for primary keys, owner links and the optional feedback analysis link. Settings uses the singleton string key `platform`. The browser receives hexadecimal strings under `id` and relationship fields. Versions embed metadata snapshots with string identifiers. Model dataset labels and knowledge disease names are descriptive references, without foreign-key enforcement. The repository validates ownership on requests. An optional UTC `deleted_at` removes an archived item from active queries without erasing history.

## Collections

All documents include UTC BSON dates `created_at` and `updated_at`. The following table lists the application fields in addition to those common fields. A question mark indicates an optional value. Types default to string unless indicated. See the [request models](API.md#input-dictionary) for exact field names, enumerations and defaults.

| Collection | Stored fields and validation | Additional indexes |
|---|---|---|
| users | name, lowercased email, normalized Pakistani mobile, district, password_hash, role farmer or admin, status Active, Suspended or Deactivated, auth_version integer, verified boolean, created date, optional verification_sent_at and reset_sent_at, embedded farm and preferences | unique email, unique mobile, role + status, verified |
| user_sessions | owner, expires_at date, revoked boolean, version integer tied to the account | owner + created_at descending, created_at, TTL expires_at |
| password_reset_tokens | owner, token_hash, email, version integer, purpose kind reset-password or verify-account, expires_at date, used boolean | owner + created_at descending, created_at, unique token_hash, TTL expires_at |
| detections | owner, type soil or leaf, image metadata, location, date, saved boolean, prediction?, confidence? number, model?, status Manual or Awaiting inference | owner + created_at descending, created_at, type + prediction |
| diseases | name, symptoms, treatment, prevention, source. Public reference fields only | unique name |
| recommendations | owner, type, title, content, date. Saved planner outputs | owner + created_at descending, created_at |
| feedback | owner, name, rating integer 1–5, content, type, analysis? ObjectId, status Pending, Reviewed or Resolved, date | owner + created_at descending, created_at |
| notifications | owner, title, severity Low, Medium or High, action, read and muted booleans, date | owner + created_at descending, created_at |
| contact_messages | owner? or null, name, email, phone, subject, message 10–5000 characters, status New, Read or Resolved, delivery pending, accepted, failed, unknown or unconfigured, optional confirmation with the same states or skipped, optional submission_key and confirmation_key digests | owner + created_at descending, created_at, status, separate sparse unique indexes on submission_key and confirmation_key |
| chat_history | owner, title, messages array of up to 200 objects containing id, role, text and optional vote. Client writes may only contain user messages | owner + created_at descending, created_at |
| weather_history | Reserved for actual provider results. Owner, location, condition, numeric temp, humidity, wind and rain. No producer is enabled | owner + created_at descending, created_at |
| activity_logs | owner, actor display name in admin, optional actor_role at event time, action, target identifier or label, date | owner + created_at descending, created_at, actor_role + created_at descending |
| datasets | type, label, image metadata, district, tehsil, village, gps, collection date string, collector, lighting, source, review, reviewer, version, field and fingerprint | type + review |
| dataset_versions | name, date, integer count, images array of selected metadata and IDs. No file contents or storage keys | unique name |
| models | name, version, dataset label, status, numeric accuracy, precision, recall and f1 in 0–100, registry date | unique name + version |
| knowledge | title, category, crop, soil, disease, language, content, source, reviewer, publication status and updated date. Farmers see Approved only | status + category |
| settings | name and notice for platform configuration | updated_at |

Farm embeds name, district, tehsil, village, optional gps coordinates, acres as validated decimal text, crop and language. Preferences stores booleans for alerts, weather, analysis, email, training and context. Embedding keeps these one-to-one settings with the user. Static crop options remain in the frontend. The model registry is independent of inference availability.

## Storage and validation

- Every collection has MongoDB's unique _id index. Other indexes are ascending unless indicated. TTL indexes use an absolute expiration date with zero delay. The server checks expiry itself because cleanup may run later.
- Pydantic validates requests in backend/app/schemas.py. The document models in backend/app/documents.py validate server-assigned fields on repository insertion. The server supplies ownership, timestamps and security fields. No collection-wide validator is installed over existing data. Unique indexes enforce duplicate protection under concurrent writes. The initializer uses create_index and never drops or replaces a collection.
- Upload input is a compressed JPEG, PNG or WebP data URL with at most 3,500,000 characters and 12 million decoded pixels. The server verifies the format and transforms it to an orientation-corrected JPEG without EXIF metadata and with a maximum side of 1920 pixels. The database stores image as a relative download route, image_key as a private random filename, image_bytes, width and height as integers. The API excludes image_key.
- Files live under the service account's `.agro-detector/images` directory by default. Only the owner or an administrator can read a detection. Dataset images require an administrator. Archives retain files. Limit disk permissions to the service account and back up files with MongoDB metadata.
- The 512 MB Atlas allocation still includes records, version snapshots and indexes. Monitor usage and arrange an approved archive policy. Pagination limits a response to 100 records. The current client collects successive pages into memory, which is appropriate for the FYP dataset. Move high-volume dashboards to server-side filters before a larger rollout.

## Reference import

Run `.\scripts\agro.ps1 seed` to insert missing cotton disease descriptions. The import matches names and uses only `$setOnInsert`. It does not replace edits, restore archived entries or generate observations. Sources are [Central Cotton Research Institute](https://ccri.gov.pk/AJPS_2017022813543989.pdf#page=4), [University of Tennessee cotton disease key](https://guide.utcrops.com/cotton/cotton-foliar-diseases/key/) and [Dryland Cotton Production](https://www.insidecotton.com/sites/default/files/article-files/Dryland_Cotton_Production.pdf#page=75). The reference cards provide general information. Diagnosis and treatment decisions require qualified local review.

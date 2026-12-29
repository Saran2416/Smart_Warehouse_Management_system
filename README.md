# Dockline — Smart Warehouse Slot Booking & Dock Management

Dockline is a full-stack operations platform for scheduling truck appointments at a warehouse, allocating loading docks, running a live driver queue, and verifying QR gate passes. It replaces phone/spreadsheet scheduling with atomic capacity-controlled booking, realtime queue updates, scored dock assignment, and operational analytics.

**Live production deployment**

| Surface | URL |
| --- | --- |
| Web app (React SPA) | https://smart-warehouse-management-system-puce.vercel.app |
| REST API + WebSocket | https://smart-warehouse-api-five.vercel.app |
| Interactive API docs (Swagger) | https://smart-warehouse-api-five.vercel.app/docs |
| Health check | https://smart-warehouse-api-five.vercel.app/health |

The frontend and API are deployed as two GitHub-linked Vercel projects backed by the same managed PostgreSQL (Neon) database. See [Demo accounts](#demo-accounts) for sign-in details.

---

## Contents

- [Tech stack & libraries](#tech-stack--libraries)
- [Tools, infrastructure & deployment](#tools-infrastructure--deployment)
- [Project structure](#project-structure)
- [Architecture & request lifecycle](#architecture--request-lifecycle)
- [Data model (16 tables)](#data-model-16-tables)
- [Features — how each one works](#features--how-each-one-works)
- [REST API & WebSocket reference](#rest-api--websocket-reference)
- [UI design system & accessibility](#ui-design-system--accessibility)
- [Configuration & environment variables](#configuration--environment-variables)
- [Running the project](#running-the-project)
- [Demo accounts](#demo-accounts)
- [Testing & quality checks](#testing--quality-checks)
- [Security notes](#security-notes)

---

## Tech stack & libraries

### Frontend (`frontend/`)

| Technology | Version | Role in the project |
| --- | --- | --- |
| React | 18.3 | Component-based UI; context providers for auth, realtime state, and toasts |
| TypeScript | 5.7 (strict) | Static typing across components, API client, contexts, and domain models |
| Vite | 6.0 | Dev server with `/api` + `/ws` proxy, production bundler with manual chunks (`react`, `charts`, `qr`) |
| Tailwind CSS | 3.4 | Utility styling with a custom design-token theme (`tailwind.config.js`) |
| PostCSS + Autoprefixer | 8.4 / 10.4 | CSS processing and vendor prefixing for Tailwind output |
| React Router DOM | 6.28 | Role-guarded client-side routing, nested `AppShell` layout, deep-link navigation |
| Recharts | 2.15 | Responsive area/bar charts for booking volume, dock occupancy, daily trends, and dock utilisation |
| Lucide React | 0.468 | Consistent outline icon set for navigation, status, and actions |
| jsQR | 1.4 | Browser-side QR decoding from a `getUserMedia` camera stream via canvas frames |

Frontend dev/test tooling: `@vitejs/plugin-react` (4.3), Vitest (3.2), React Testing Library (16.1), `@testing-library/user-event` (14.5), `@testing-library/jest-dom` (6.6), jsdom (25.0), Playwright (1.49), ESLint (9.16) with `typescript-eslint` (8.16), `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, Prettier (3.4), `@types/react`, `@types/react-dom`, `@types/node`.

### Backend (`backend/`)

| Technology | Version | Role in the project |
| --- | --- | --- |
| Python | 3.12+ | Runtime for the API, migrations, seeding, and pytest suite |
| FastAPI | 0.115+ | REST routers, dependency injection, Pydantic validation, OpenAPI/Swagger docs, WebSocket endpoint |
| Uvicorn `[standard]` | 0.32+ | ASGI server (WebSockets, GZip, worker lifecycle) |
| SQLAlchemy | 2.0.36+ | Typed ORM models, `select()` queries, `selectinload` eager loading, `SELECT ... FOR UPDATE` row locks |
| psycopg `[binary]` | 3.2+ | PostgreSQL 3 driver used by SQLAlchemy's `postgresql+psycopg` dialect |
| Pydantic v2 + `pydantic-settings` | 2.10 / 2.7 | Request/response schemas and typed environment settings (`Settings`) |
| `pydantic[email]` | 2.10+ | Email address validation on registration/user management |
| Alembic | 1.14+ | Versioned schema migrations (`migrations/versions/02c9036edbd4_initial_schema.py`) |
| Argon2 (`argon2-cffi`) | 23.1+ | Memory-hard password hashing and verification |
| PyJWT | 2.10+ | Signed HS256 access and refresh JWTs with `type` claim separation |
| `qrcode[pil]` | 8+ | Generates QR code PNG images encoded as base64 `data:` URLs for driver passes |
| `python-multipart` | 0.0.20+ | Form parsing support for FastAPI |

Backend dev tooling: Pytest (8.3+), HTTPX (`TestClient`), Ruff (0.9+), Mypy (1.14+).

### Database

PostgreSQL 16 (16 normalized tables, foreign keys, unique constraints, and indexes). Docker Compose runs `postgres:16-alpine`; production runs on Neon's managed PostgreSQL with a pooler connection string.

---

## Tools, infrastructure & deployment

| Tool / service | How it is used |
| --- | --- |
| Docker + Docker Compose | `docker-compose.yml` defines `db` (Postgres 16 with healthcheck + named volume), `api` (migrations → seed → Uvicorn), and `web` (Nginx serving the built SPA) |
| `backend/Dockerfile` | Python 3.12-slim image running as non-root `app` user; installs `requirements.txt`, copies `app`, `migrations`, `tests`, `alembic.ini` |
| `frontend/Dockerfile` | Multi-stage Node 22 Alpine build → Nginx 1.27 Alpine static host |
| `frontend/nginx.conf` | Gzip compression, `/api/` and `/ws` reverse proxy to the API container (with Upgrade headers), and SPA `try_files ... /index.html` fallback |
| Vercel | Two GitHub-linked projects: `smart-warehouse-management-system` (Vite, `rootDirectory: frontend`) and `smart-warehouse-api` (FastAPI, `rootDirectory: backend`). `frontend/vercel.json` adds the SPA rewrite `/(.*) -> /index.html` so direct deep links and refreshes work. Preview deployments are SSO-protected; production aliases are public. |
| Neon | Managed PostgreSQL production branch and isolated QA branch for destructive test runs |
| GitHub | Source of truth; `main` deploys to both Vercel projects |
| Ruff / Mypy | Backend linting (`E,F,W,I,B,UP`, line length 160) and static type checking |
| ESLint / Prettier | Frontend linting and formatting (`semi: false`, single quotes, 100-char width) |
| Pytest / Vitest / Playwright | Backend integration/scenario tests, frontend unit/component tests, and browser E2E flows |

---

## Project structure

```text
.
├── .env.example                 # Template for all environment variables
├── docker-compose.yml           # db + api + web stack
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── alembic.ini              # URL supplied at runtime from DATABASE_URL
│   ├── pyproject.toml           # Dependencies + Ruff/Mypy/Pytest config
│   ├── requirements.txt
│   ├── migrations/
│   │   ├── env.py               # Reads DATABASE_URL from app settings
│   │   └── versions/02c9036edbd4_initial_schema.py
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, routers, /health, lifespan
│   │   ├── seed.py              # Idempotent development demo seeder
│   │   ├── api/                 # 13 REST routers + pagination helper
│   │   ├── core/                # config, database, enums, errors, deps, security, rate_limit, timezone, db_utils
│   │   ├── models/              # 16 SQLAlchemy ORM models
│   │   ├── schemas/             # Pydantic v2 request/response models
│   │   ├── services/            # Business logic (booking, dock_allocation, queue, wait_time, qr, operations, analytics, auth, audit, notifications, slots)
│   │   └── websocket/           # /ws auth route, connection manager, event staging/flushing
│   └── tests/
│       ├── conftest.py          # Isolated schema + truncation fixture, test helpers
│       └── test_scenarios.py    # 14 integration tests covering the 10 critical scenarios
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── vercel.json              # SPA fallback rewrite
    ├── playwright.config.ts     # E2E config (auto-starts API + Vite locally)
    ├── tailwind.config.js
    ├── vite.config.ts           # Proxy + Vitest jsdom config + manual chunks
    ├── e2e/critical-flows.spec.ts
    └── src/
        ├── App.tsx              # Role-gated route tree
        ├── context/             # AuthContext, RealtimeContext, ToastContext
        ├── hooks/useLiveData.ts # Refetch-on-revision data hook
        ├── lib/                 # Typed API client, formatting, constants
        ├── components/          # ui (Field/Input/Card/Button/Alert), layout, domain, qr scanner
        ├── pages/               # Login, Register, driver/*, staff/*, admin/*
        ├── types/index.ts
        └── test/                # Vitest + RTL suites and fixtures
```

---

## Architecture & request lifecycle

```text
Browser (React SPA) ──HTTP /api──> FastAPI ──> Pydantic validation ──> Service layer
       │                              │                                    │
       │  WS /ws?token=<JWT>          │  Depends(get_db)                    │ SQLAlchemy 2.0
       └──────────────────────────────┴────────────────────────────────────┴──> PostgreSQL
                                      │                                    │
                                      └── get_db flushes staged events after commit ──> WebSocket broadcast
```

Key design rules:

1. **Thin routers, rich services.** Routers handle auth dependencies, pagination, and status codes; business rules live in `app/services/`.
2. **Explicit transactions via `commit(db)`.** `commit()` marks `db.info["committed"] = True`, which tells the async `get_db` generator to flush staged realtime events **after** the commit succeeds. Failed/rolled-back transactions never broadcast.
3. **Eager loading for list views.** `selectinload` on bookings and queue entries avoids N+1 queries; a request-scoped `DurationEstimates` cache reuses slot config and 30-day average service times across all queue computations.
4. **UTC instants, local wall-clock schedules.** Every `DateTime` is timezone-aware UTC; `slot_date`, `start_time`, and `end_time` are interpreted in `Warehouse.timezone` via `slot_bounds_utc()` (which handles midnight wrap).

---

## Data model (16 tables)

Defined in `backend/app/models/` and created by Alembic migration `02c9036edbd4_initial_schema.py`:

| Table | Purpose |
| --- | --- |
| `users` | Accounts with `role` (`driver`, `staff`, `admin`), Argon2 `password_hash`, contact details, active flag |
| `driver_profiles` | 1:1 driver extension with `license_number` |
| `staff_profiles` | 1:1 staff extension linking to a `warehouse` and `employee_code` |
| `warehouses` | Site metadata: code, IANA `timezone`, opening/closing times, `operating_days`, active flag |
| `slot_configurations` | 1:1 per warehouse: `slot_duration_minutes`, `default_capacity`, `advance_booking_days`, default loading/unloading minutes |
| `time_slots` | Concrete dated slots (`warehouse_id`, `slot_date`, `start_time`, `end_time`, `capacity`, `booked_count`, `is_active`); unique on `(warehouse_id, slot_date, start_time)` |
| `trucks` | Driver-owned vehicles: unique `registration_number`, `truck_type`, `capacity_kg`, active flag |
| `bookings` | Core appointment: unique `reference`, driver/truck/warehouse/slot FKs, `operation_type`, goods description, status, priority, `qr_token` + unique `qr_token_hash`, check-in/completion/cancellation timestamps |
| `docks` | Warehouse bays: unique `(warehouse_id, dock_number)`, dock type, supported truck types, max capacity kg, loading/unloading flags, status |
| `dock_assignments` | History of dock reservations per booking, assigned by an actor, `active`/`released`, override flag |
| `dock_maintenances` | Planned downtime windows per dock with reason and creator |
| `queue_entries` | 1:1 live queue record per booking, with warehouse, status, `priority`, `joined_at`, `left_at`, `estimated_wait_minutes` |
| `operations` | 1:1 loading/unloading execution per booking: dock assignment, `started_at`, `completed_at`, `duration_minutes`, notes, actor FKs |
| `qr_verification_records` | Every gate scan attempt: hashed token, result (`valid`, `invalid`, `duplicate`, `expired`, `cancelled`, `wrong_time`), detail, scanner, timestamp |
| `notifications` | Persisted user notifications (type, title, message, JSON payload, `read_at`) |
| `audit_logs` | Append-only actor/action/entity trail with JSON details and client IP |

Foreign keys use appropriate `ON DELETE` policies (`CASCADE`, `RESTRICT`, `SET NULL`) and uniqueness constraints protect references, QR hashes, registrations, employee codes, slots, docks, and queue entries.

---

## Features — how each one works

### 1. Authentication & role-based access control

- **Registration** (`POST /api/auth/register`) creates a `driver` account with a `DriverProfile` and Argon2-hashed password; `/register` in the UI offers the same self-service flow.
- **Login** (`POST /api/auth/login`) verifies the Argon2 hash and returns a short-lived **access JWT** (`60 min` by default) and a **refresh JWT** (`7 days`). Both carry `sub`, `role`, `type` (`access` or `refresh`), `iat`, and `exp`; `decode_token` enforces the expected `type`.
- **Token refresh** (`POST /api/auth/refresh`) issues a new pair; the frontend API client (`src/lib/api.ts`) automatically retries a `401` once after a single shared refresh request, then emits `dockline:unauthorized` and clears local storage if refresh fails.
- **Authorization** uses `get_current_user` (validates JWT + active user) and `require_roles(*UserRole)` on write/admin routes. Drivers are additionally scoped to their own bookings/trucks/QR passes; staff are scoped to their assigned warehouse.
- **Rate limiting** uses an in-memory sliding-window bucket per client IP via the `rate_limit()` dependency: `15 req/min` on `/api/auth/register` and `/api/auth/login`, `60 req/min` on `/api/qr/verify`, with `120 req/min` as the default limit for any protected route (configurable and disableable with `RATE_LIMIT_ENABLED=false`). Errors use a consistent `{"error": {"code", "message", "details"}}` envelope with `429` on rate limits.

### 2. Warehouse, slot configuration & availability

- Each warehouse defines an IANA timezone, opening/closing times, and operating weekdays; `SlotConfiguration` defines duration (e.g. 60 min), capacity per slot (e.g. 3 trucks), advance booking window (14 days), and default service minutes.
- `GET /api/slots/availability?warehouse_id=&start_date=&days=` calls `ensure_slots_for_range()`, which **lazily materializes and commits** `TimeSlot` rows for operating days in the requested range (skipping existing ones), then hides past/inactive slots and returns day groups with `slots` and `is_operating_day`.
- `validate_slot_bookable()` rejects slots outside the warehouse, inactive slots, dates outside the advance window, and slots whose local start time is already in the past. `slot_bounds_utc()` converts `(slot_date, start_time, end_time)` from warehouse local time to UTC, handling overnight ranges.

### 3. Atomic slot booking & overbooking prevention

`POST /api/bookings` (drivers only) runs inside one database transaction:

1. Load active warehouse; lock the `Truck` row with `SELECT ... FOR UPDATE` and verify it belongs to the driver.
2. Lock the `TimeSlot` row with `SELECT ... FOR UPDATE` **in the same fixed `Truck → TimeSlot` order for every booking path**, avoiding deadlocks and serializing concurrent attempts.
3. Validate the slot is bookable and that `slot.booked_count < slot.capacity`; reject overlapping active bookings for the same truck on the same `slot_date` (`TimeSlot.start_time < slot.end_time` and `TimeSlot.end_time > slot.start_time` → `409 truck_already_booked`).
4. Generate a unique `SW-YYYYMMDD-XXXXXX` reference, a `SWQ-` opaque QR token (`secrets.token_urlsafe(24)`), and store only its SHA-256 hash (`qr_token_hash`).
5. Increment `booked_count`, create the `booking` (`confirmed`), write notifications for the driver and staff/admin, and append a `booking.created` audit log.
6. Commit, then broadcast `booking:updated` via staged events.

Because the row lock serializes writers, two drivers racing for the last slot cannot both succeed, and capacity is always exact.

### 4. Booking lifecycle, cancellation & no-show

Statuses: `pending → confirmed → arrived → checked_in → waiting → dock_assigned → in_progress → completed`, with terminal `cancelled` and `no_show`.

- `POST /api/bookings/{id}/status` (staff/admin) allows validated forward transitions (`confirmed → arrived`, `arrived → checked_in`), cancellation (`cancel_booking`), or no-show (`mark_no_show`); invalid transitions return `409 invalid_status_transition`.
- **Cancellation** (`POST /api/bookings/{id}/cancel`, driver on own booking or staff/admin) locks the booking and slot, decrements `booked_count`, releases any active dock assignment, deletes an unstarted operation and the queue entry, sets status `cancelled`, and **nulls both QR token fields** so the pass can never be reused. It recalculates wait times, writes notifications + audit log, and emits `booking:updated`, `queue:updated`, and `dock:updated`. Drivers cannot cancel once a dock is assigned or work has started.
- **No-show** performs the same capacity/queue/dock/token cleanup, records `no_show`, and notifies the driver.

### 5. Dock management, maintenance & scored allocation

- Admins create/update docks (`POST/PATCH /api/docks`), configure supported truck types, capacity, loading/unloading capability, and status (`available`, `reserved`, `occupied`, `maintenance`, `disabled`), and schedule `dock_maintenances` windows.
- **Compatibility filter** (`compatible_docks`): excludes `maintenance`/`disabled` docks, requires the loading or unloading flag matching the booking, requires `dock.max_capacity_kg >= truck.capacity_kg`, and enforces `supported_truck_types` when specified.
- **Scoring** (`score_docks`): starts at `100`, subtracts up to `25` for excess capacity headroom, adds `+12` for exact dock-type/truck-type match (`+6` for partial), `+3` for dual loading+unloading docks, and up to `+10` based on how long the truck has waited. Ties break by dock number and ID.
- `assign_best_dock()` locks candidate docks (`FOR UPDATE`), releases any prior assignment atomically, creates a `DockAssignment` (`is_override` for manual staff picks), sets the dock `reserved` and booking `dock_assigned`, creates/updates the `Operation` (`not_started`), recalculates ETAs, commits, notifies, audits, and broadcasts `dock:updated`, `queue:updated`, `booking:updated`.
- `POST /api/operations/{id}/check-in` **automatically tries** the best compatible dock. `POST /api/docks/assignments` allows a staff/admin manual override with compatibility checks. When an operation completes, `auto_assign_next()` walks the queue in order and assigns the next eligible waiting truck to the freed dock.

### 6. Live queue, priority & dynamic wait-time estimation

- `enter_queue()` creates a `QueueEntry` on check-in; `remove_from_queue()` clears it on completion/cancellation/no-show.
- Ordering is `priority DESC, joined_at ASC, id ASC` — higher priority first, then FIFO. Staff/admin can change priority with `PATCH /api/queue/{booking_id}/priority`, which notifies the driver, writes an audit entry, and broadcasts `queue:updated`.
- **ETA algorithm** (`recalculate_estimates`, `wait_time.py`):
  1. Compute a per-dock "free at" time: `now` if idle, otherwise `started_at + estimated service minutes` for an in-progress operation (or `now + 5 min` for a reserved dock).
  2. For each active queue entry in priority/FIFO order, find the compatible dock that frees soonest; `estimated_wait_minutes = max(0, round((dock_free_at - now) / 60))` (or `None` if no compatible dock exists — the truck stays in queue).
  3. Advance that dock's free time by the truck's estimated service duration, then move to the next entry.
  4. Service duration uses the average of **completed operations in the last 30 days** for that warehouse and operation type when at least 5 samples exist, otherwise the configured default; heavy loads (>10,000 kg) add up to `+20 min`.
- `GET /api/queue` returns position, waited minutes, estimated wait/start, assigned dock, and scheduled slot; `GET /api/queue/me` gives a driver's own position.

### 7. QR check-in passes & gate verification

- `GET /api/bookings/{id}/qr` returns the booking's `SWQ-` token, a base64 PNG QR image generated with `qrcode[pil]`, and `valid_until` (slot end + 240 min). Only the driver who owns the booking or staff/admin may fetch it.
- The driver's **Check-in pass** page displays the code and appointment details; staff/admin **QR check-in** uses `QRScanner` (camera via `getUserMedia` + `jsQR` frame decoding, with manual token/reference fallback).
- `POST /api/qr/verify` (staff/admin, rate limited) looks up the booking by SHA-256 token hash or booking reference and returns one of:
  - `valid` — within `[slot_start - 120 min, slot_end + 240 min]` warehouse time, not yet checked in, scanner belongs to the booking's warehouse;
  - `wrong_time` — outside the check-in window;
  - `duplicate` — already checked in (replay prevention);
  - `cancelled` — booking cancelled or no-show;
  - `invalid` — unknown token/reference, mismatched token, or different warehouse for staff.
- Every attempt is persisted in `qr_verification_records`, written to `audit_logs` (`qr.verified`), and emits `qr:verified`. A successful verification is followed by staff check-in (`POST /api/operations/{id}/check-in`), which blocks duplicates and enters the truck into the queue.

### 8. Operations execution

Staff/admin advance a checked-in truck through `POST /api/operations/{booking_id}/check-in`, `/start`, and `/complete`:

- **Check-in** stamps `checked_in_at`, sets `checked_in`, enters the queue, notifies/audits, and attempts automatic dock assignment.
- **Start** requires an active dock assignment, sets operation `in_progress`, marks the dock `occupied`, updates the queue entry to `loading`/`unloading`, sets booking `in_progress`, recalculates ETAs, and broadcasts updates.
- **Complete** computes `duration_minutes` (or accepts an explicit value), marks operation/booking `completed`, releases the dock (`available`), removes the queue entry, notifies, audits, broadcasts, and calls `auto_assign_next()`. Recorded durations feed future wait-time and analytics calculations.

### 9. Realtime updates over WebSockets

- `WS /ws?token=<access JWT>` authenticates the JWT and active user before calling `manager.connect()`. The `ConnectionManager` tracks connections by ID with user ID and role, supports `send_to_user` (targeted) and `broadcast` (optionally role-filtered), and cleans up dead sockets.
- Services call `queue_event(db, event, data, user_id=..., roles=...)` to **stage** events in `db.info["realtime_events"]`. The async `get_db` generator calls `flush_events(db)` only if `db.info["committed"]` is set, guaranteeing broadcasts reflect committed state.
- Event types: `booking:updated`, `queue:updated`, `dock:updated`, `qr:verified` (state changes → all clients refetch), and `notification` (targeted to one user → shown in the notification center).
- Frontend `RealtimeProvider` (mounted only when authenticated) opens `/ws` using `VITE_WS_BASE_URL` (or same-origin `ws(s)://…/ws`), sends a 25-second heartbeat, reconnects with exponential backoff + jitter (up to 30 s), shows a "Live updates reconnected" toast after recovery, and bumps a `revision` counter. `useLiveData()` subscribes to `revision` and automatically refetches every live view; stale sockets close on auth changes.

### 10. Notifications & audit trail

- `notify()` inserts one `Notification` row per recipient (by `user_ids` and/or `roles`) and stages a targeted `notification` WebSocket event. Events include booking confirmed/cancelled, dock assigned, operation started/completed, queue priority changed, and no-show.
- `NotificationCenter` in the app shell displays unread count, supports `GET /api/notifications` (`unread_only`, `limit`) and `POST /api/notifications/read` (all or specific IDs).
- `log_audit()` records actor, action (`booking.created`, `booking.cancelled`, `dock.auto_assign`, `dock.override`, `operation.started`, `operation.completed`, `qr.verified`, `queue.priority_updated`, etc.), entity type/ID, JSON details, and IP. Admins view it at `/admin/audit` via `GET /api/users/audit-logs`.

### 11. Analytics & CSV export

- `GET /api/analytics/overview` (staff/admin) computes today's local-day metrics in the warehouse timezone: bookings, confirmed, waiting, active loading/unloading, completed, available/occupied/maintenance docks, and delayed trucks (waited > 60 min or past slot end + 30 min).
- `GET /api/analytics/report?start_date=&end_date=` (admin) aggregates arrivals, completions, cancellations, no-shows, average wait (check-in → operation start), average loading/unloading minutes, daily trends, and dock utilisation (busy minutes / window minutes per dock). Charts are rendered with Recharts.
- `GET /api/analytics/report.csv` (admin) streams a UTF-8 CSV of the same report with the Bearer token in the `Authorization` header, downloaded via `downloadCsv()` in the frontend.

### 12. Role-specific dashboards & admin configuration

| Role | Routes | Capabilities |
| --- | --- | --- |
| Driver | `/driver`, `/driver/bookings`, `/driver/book`, `/driver/queue`, `/driver/qr` | View personal overview, book a slot (date → slot → truck → cargo), cancel bookings, track queue position/ETA, display QR pass |
| Staff | `/staff`, `/staff/queue`, `/staff/docks`, `/staff/verify` | Operations console, priority management, check-in/start/complete, manual dock assignment, QR scanning |
| Admin | `/admin`, `/admin/bookings`, `/admin/docks`, `/admin/queue`, `/admin/verify`, `/admin/analytics`, `/admin/users`, `/admin/audit`, `/admin/settings` | Everything staff can do plus user creation/role management, warehouse and slot configuration, docks/maintenance, analytics/CSV, and audit log |

Admin settings (`/api/warehouses`, `/api/warehouses/{id}/slot-configuration`, `/api/docks`, `/api/users`) control operating hours, slot duration/capacity/advance window, dock capabilities, and accounts. All settings changes take effect on the next availability or allocation request.

### 13. Frontend realtime UX

- `RealtimeProvider` maintains the socket connection status (`connecting`, `connected`, `reconnecting`, `offline`), shown in the `AppShell`; `ToastContext` surfaces reconnection and action feedback.
- `useLiveData()` ties every dashboard, queue, booking, and dock view to the realtime revision counter so mutations made in one browser (or by another user) appear automatically without polling.
- The auth flow restores the session on reload via `GET /api/auth/me` and redirects unauthenticated users to `/login`; `RoleRoute` redirects each role to its own home if it visits another role's path.

---

## REST API & WebSocket reference

Base URL: `/api`. Interactive docs: `/docs` (Swagger) and `/redoc`. All endpoints except `/health`, `/api/auth/login`, and `/api/auth/register` require `Authorization: Bearer <access_token>`. 47 REST operations under `/api`, plus `/health` and `/ws`.

| Prefix | Methods & paths | Access |
| --- | --- | --- |
| `/health` | `GET /health` | Public |
| `/api/auth` | `POST /register`, `POST /login`, `POST /refresh`, `GET /me` | Public / any authenticated |
| `/api/users` | `GET /me`, `PATCH /me`, `GET /`, `POST /`, `PATCH /{user_id}`, `GET /audit-logs` | Self / admin |
| `/api/drivers` | `GET /me`, `GET /` | Authenticated / staff+admin |
| `/api/trucks` | `GET /`, `POST /`, `PATCH /{truck_id}` | Driver owns / staff+admin |
| `/api/warehouses` | `GET /`, `POST /`, `PATCH /{warehouse_id}`, `PATCH /{warehouse_id}/slot-configuration` | Authenticated / admin |
| `/api/slots` | `GET /availability` | Authenticated |
| `/api/bookings` | `GET /`, `POST /`, `GET /{booking_id}`, `POST /{booking_id}/cancel`, `GET /{booking_id}/qr`, `POST /{booking_id}/status` | Role + ownership scoped |
| `/api/docks` | `GET /`, `POST /`, `PATCH /{dock_id}`, `GET /assignments`, `POST /assignments`, `GET /maintenances`, `POST /maintenances` | Admin / staff+admin |
| `/api/queue` | `GET /`, `GET /me`, `PATCH /{booking_id}/priority` | Authenticated / driver / staff+admin |
| `/api/qr` | `POST /verify`, `GET /verifications` | Staff+admin |
| `/api/operations` | `GET /`, `POST /{booking_id}/check-in`, `POST /{booking_id}/start`, `POST /{booking_id}/complete` | Staff+admin |
| `/api/analytics` | `GET /overview`, `GET /report`, `GET /report.csv` | Staff+admin / admin |
| `/api/notifications` | `GET /`, `POST /read` | Authenticated |
| `/ws` | `WS /ws?token=<access_token>` | Authenticated |

Errors return `{"error": {"code": "...", "message": "...", "details": {...}}}` with appropriate `400`, `401`, `403`, `404`, `409`, `422`, or `429` status codes.

---

## UI design system & accessibility

- Palette: navy `#111317` / raised `#191C22` for auth and scanner dark surfaces, charcoal `#374151` text, off-white `#F6F7F9` canvas, white `#FFFFFF` cards, muted blue `#1A56DB` accent, restrained `#E5E7EB` borders, subtle shadows. No gradients, neon, or emoji.
- Reusable `ui` primitives (`Field`, `Input`, `Button`, `Card`, `Alert`, `Badge`, `StatCard`, `Select`, `Modal`, `Spinner`); `Field` wires `<label htmlFor>`, `aria-describedby` hints/errors, and `aria-invalid` for accessible forms.
- Responsive sidebar + header `AppShell`, toast notifications, status-colored badges, monospace tabular numbers for references/times, and a live connection status indicator.

---

## Configuration & environment variables

Copy `.env.example` to `.env` and replace the placeholders. **No credentials or secrets are hardcoded in backend source**; `backend/app/core/config.py` reads `../.env` then `.env`, with process environment variables taking precedence.

| Variable | Required | Default / example | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | `postgresql+psycopg://user:pass@host:5432/warehouse` | SQLAlchemy connection string (pooler URL on Neon) |
| `JWT_SECRET_KEY` | Yes | random 32+ char string | HS256 signing key for access/refresh JWTs |
| `DEMO_PASSWORD` | Seeding only | local demo password | Password for seeded demo users; `app.seed` raises if unset |
| `POSTGRES_PASSWORD` | Docker Compose | — | Password for the `db` service and API's Docker `DATABASE_URL` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `60` | Access token lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | `7` | Refresh token lifetime |
| `JWT_ALGORITHM` | No | `HS256` | JWT signing algorithm |
| `CORS_ORIGINS` | No | `http://localhost:5173,...` | Comma-separated allowed browser origins |
| `RATE_LIMIT_ENABLED` | No | `true` | Toggle request rate limiting |
| `RATE_LIMIT_PER_MINUTE` | No | `120` | Default per-IP limit |
| `RATE_LIMIT_AUTH_PER_MINUTE` | No | `15` | Auth endpoints limit (applied via dependency) |
| `ENVIRONMENT` | No | `development` | Deployment label |
| `DEFAULT_TIMEZONE` | No | `UTC` | Fallback timezone |
| `AUTO_CREATE_TABLES` | No | `false` | Set `true` to create tables on startup (Vercel); normal deployments use `alembic upgrade head` |
| `VITE_API_BASE_URL` | No | `/api` | Frontend API origin (e.g. `https://smart-warehouse-api-five.vercel.app/api`) |
| `VITE_WS_BASE_URL` | No | `ws(s)://<host>/ws` | Frontend WebSocket origin (e.g. `wss://smart-warehouse-api-five.vercel.app/ws`) |

Vite's dev server proxies `/api` and `/ws` to `http://localhost:8000` / `ws://localhost:8000`, so no frontend env vars are needed locally. Nginx does the same in Docker Compose.

---

## Running the project

### Option A — Docker Compose (full stack)

```bash
cp .env.example .env     # set POSTGRES_PASSWORD, JWT_SECRET_KEY, DEMO_PASSWORD
docker compose up --build
```

- Web UI: http://localhost:8080
- API docs: http://localhost:8000/docs
- Health: http://localhost:8000/health

The `api` container runs `alembic upgrade head` and `python -m app.seed` before starting Uvicorn.

### Option B — Local development

Requires Python 3.12+, Node 20+, and PostgreSQL (local or remote).

```bash
# Backend
cd backend
python -m venv .venv
.venv/bin/pip install -r requirements.txt
cp ../.env.example ../.env   # configure DATABASE_URL, JWT_SECRET_KEY, DEMO_PASSWORD
.venv/bin/alembic upgrade head
.venv/bin/python -m app.seed
.venv/bin/uvicorn app.main:app --reload --port 8000

# Frontend (second terminal)
cd frontend
npm ci
npm run dev                  # http://localhost:5173
```

### Option C — Production on Vercel + Neon

1. Create a Neon PostgreSQL database and run migrations (`alembic upgrade head`) and seeding (`DEMO_PASSWORD=... python -m app.seed`) against the production branch.
2. Deploy the API project from `backend/` with `DATABASE_URL`, `JWT_SECRET_KEY`, `CORS_ORIGINS` (including the frontend origin), `ENVIRONMENT`, and `AUTO_CREATE_TABLES=true` set as Vercel environment variables.
3. Deploy the frontend project from `frontend/` with `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` pointing at the **public** API domain. `frontend/vercel.json` handles SPA deep-link rewrites.
4. Confirm `/health` returns `200`, CORS preflight succeeds, and all three demo roles can sign in.

---

## Demo accounts

Seeded by `python -m app.seed` (idempotent; skips if `NGD-01` already exists). The seeder reads the password from `DEMO_PASSWORD` — it is **not** present in the backend source or prefilled in the login page. For the live demo, accounts share the password `DemoPass123!`:

| Role | Email | Home route |
| --- | --- | --- |
| Admin | `admin@warehouse.demo` | `/admin` |
| Staff | `staff1@warehouse.demo` | `/staff` |
| Driver | `driver1@warehouse.demo` | `/driver` |

Also seeded: `driver2@warehouse.demo` … `driver6@warehouse.demo`, `staff2@warehouse.demo`, `staff3@warehouse.demo`. Demo data includes warehouse `NGD-01` (Northgate Distribution Center, `America/New_York`, 06:00–22:00, 60-min slots × 3 trucks), 5 docks (one in maintenance), 12 trucks, 10 users, and completed/in-progress operations, live queue entries, upcoming bookings, and notifications for realistic dashboards.

---

## Testing & quality checks

### Backend

```bash
cd backend
.venv/bin/ruff check .
.venv/bin/mypy app
.venv/bin/pytest -q
```

`tests/test_scenarios.py` contains 14 integration tests covering the 10 critical scenarios:

1. **Concurrent last-slot booking** — two drivers race for capacity 1; exactly one succeeds (`test_scenario_1_simultaneous_booking_final_slot`).
2. **Overlapping truck reservations** — the same truck cannot hold two active bookings in overlapping time windows (`test_booking_and_capacity_validation`).
3. **Dock compatibility & queue safety** — incompatible/heavy trucks remain in queue rather than being assigned an unsuitable dock (`test_scenario_4_no_compatible_dock_keeps_truck_in_queue`).
4. **Priority & FIFO queue ordering** — priority first, then join time, with correct wait-time estimates (`test_wait_time_and_queue_position`).
5. **QR verification & duplicate check-in** — check-in window, token/reference lookup, verification records, and replay prevention (`test_scenarios_2_3_qr_verification_and_duplicate_checkin`).
6. **Realtime WebSocket queue updates** — events are emitted only after commit and deliver queue changes (`test_scenario_6_websocket_queue_updates`).
7. **Cancellation cleanup** — releases slot capacity, queue position, dock, and invalidates the QR token (`test_scenario_7_booking_cancellation_releases_capacity`).
8. **Role-based access control** — driver/staff/admin route isolation and warehouse scoping (`test_scenario_8_role_based_access`).
9. **Dashboards, analytics & CSV export** — overview metrics, date-range report, and downloadable CSV (`test_analytics_overview_and_csv`).
10. **Timezone consistency** — overnight slot bounds and UTC storage in `America/New_York` (`test_scenario_10_timezone_consistency`).

Additional tests cover health/auth registration and refresh, dock completion assigning the next eligible truck, DB constraints/audit logging, and durability of lazily generated slots.

> **Database safety:** pytest **truncates all tables** per test and reseeds where required. Never run two pytest processes concurrently, or pytest alongside live API QA, against the shared database; run tests on an isolated database/branch and reseed afterwards with `.venv/bin/python -m app.seed`.

### Frontend

```bash
cd frontend
npm run typecheck       # tsc --noEmit
npm run lint            # ESLint
npm run format:check    # Prettier
npm test                # Vitest + React Testing Library (7 tests)
npm run build           # tsc -b && vite build
npm run test:e2e        # Playwright (3 critical browser flows)
```

- **Vitest** covers authentication/role-based routing, atomic booking submission, live WebSocket refetch and reconnection, QR scanner camera fallback, and valid/duplicate QR verification.
- **Playwright** covers: (1) admin dashboards, analytics, users, audit log, settings; (2) driver booking → QR pass → cancellation; (3) staff live queue, dock board, and QR verification. It starts the API and Vite automatically; set `E2E_BASE_URL=https://...` to test an existing deployment instead. Install Chromium first with `npx playwright install chromium` if needed.

---

## Security notes

- No hardcoded database passwords, JWT secrets, or login credentials exist in `backend/`, `docker-compose.yml`, `alembic.ini`, or the login UI. `DEMO_PASSWORD` is only used by the local development seeder.
- Passwords are hashed with Argon2; JWTs are signed with HS256 and separated by `type`; refresh tokens cannot be used as access tokens.
- QR tokens are high-entropy random strings (`SWQ-` + 32 URL-safe chars); only their SHA-256 hashes are stored, and cancellation/no-show nulls them.
- Access control is enforced server-side on every route (role checks plus driver ownership and staff warehouse scoping), and every state-changing action is recorded in `audit_logs`.
- Rate limiting protects auth and QR verification endpoints; exception handlers normalize errors and avoid leaking stack traces to clients.

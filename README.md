<h1 align="center">Home Energy Usage Tracker</h1>

<p align="center">
  <a href="#license"><img src="https://img.shields.io/badge/license-MIT-green.svg" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/Python-3.13-blue.svg" alt="Python 3.13">
  <img src="https://img.shields.io/badge/FastAPI-0.170.0-009688.svg" alt="FastAPI">
  <img src="https://img.shields.io/badge/React-19-61DAFB.svg" alt="React 19">
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1.svg" alt="PostgreSQL 16">
  <img src="https://img.shields.io/badge/Docker-Compose-2496ED.svg" alt="Docker Compose">
</p>

Home Energy Usage Tracker is a self-hosted application for recording meter
readings (electricity import/export/production, gas, cold and garden water) and managing
tariff periods and monthly advance payments. Based on the readings it computes
consumption, costs, and annual projections — including meter replacement chains,
wastewater billing, and EEG 2009/Simple feed-in compensation — and visualizes the results in
per-meter charts and year-over-year overviews. Everything runs locally via a single
`docker compose up -d`: all data stays in your own PostgreSQL instance, with no cloud
services, no external network access, and built-in authentication (session cookies
with Argon2id password hashing, optional TOTP two-factor, admin/user roles).

## Architecture

The production stack (`docker-compose.yml`) consists of three containers on the
pre-created Docker network `energy-net`. Only the frontend is reachable from the host;
the backend is proxied internally through nginx, and the database additionally accepts
localhost-only connections for administration.

```mermaid
flowchart LR
    user(("User<br/>(browser)"))
    admin(("Host admin<br/>(psql)"))
    subgraph net ["Docker network: energy-net"]
        fe["frontend<br/>nginx :80<br/><i>serves React build,<br/>reverse-proxies /api</i>"]
        be["backend<br/>FastAPI / uvicorn :8000<br/><i>no host port;<br/>runs alembic upgrade head<br/>on start</i>"]
        db[("db<br/>PostgreSQL 16 :5432<br/><i>bind mount:<br/>.dockerdata/postgres</i>")]
    end
    user -- "http://localhost:3500" --> fe
    fe -- "/api proxy → backend:8000 (internal)" --> be
    be -- "DATABASE_URL → db:5432 (internal)" --> db
    admin -. "127.0.0.1:5432<br/>(localhost-only, not exposed)" .-> db
```

## Screenshots

<img src="docs/screenshots/years-overview.png" alt="Years overview page" width="49%"> <img src="docs/screenshots/custom-range.png" alt="Custom time-range analysis" width="49%">

<img src="docs/screenshots/years-detail.png" alt="Year detail page" width="49%"> <img src="docs/screenshots/tariffs.png" alt="Tariff management" width="49%">


## Features

- **Track multiple meters**: Gas, cold/garden water (m³), electricity import/export/production (kWh) — the unit is derived automatically from the meter type
- **Record readings**: Simple form to add meter readings with dates and optional notes; edit or delete existing readings directly in the year detail tables via inline dialog. By default only current meters are shown — replaced meters can be displayed via an "Alte Zähler anzeigen" toggle.
- **Visualize consumption**: Separate line charts per energy type (Strom, Wasser, Gas) on the years-overview page, plus per-meter charts on the year detail page showing usage trends over time, with toggle between absolute meter readings and cumulative consumption since Jan 1 (starts at 0, even-number axis bounds)
- **Custom time-range analysis**: The `/custom-range` page ("Zeitraum" in the main nav, directly after "Jahresübersicht") lets you pick any from/to date (default: current year) and filter by energy type (Strom/Wasser/Gas). Each active area shows a combined multi-line chart and real readings in per-meter tables side-by-side, with consumption and value between readings (no projections), fetched via `GET /api/costs/consumption-timeseries`. The cost column is labelled "Verbrauch seit letzter Ablesung" and "Kosten seit letzter Ablesung"; for Einspeisung/Erzeugung it is "Vergütung seit letzter Ablesung". For cost meters each value is broken down on a second line into Arbeitspreis / Grundpreis / Messstellenbetrieb. Einspeisung/Erzeugung without a pure `feed_in` tariff (e.g. EEG-2009 or none) show "-" instead of "—". When production + export meters exist, a summary card additionally shows the **EEG-2009-Einspeisevergütung** for the selected period (reusing `GET /api/electricity/feed-in-compensation` with the `feed_in_eeg2009` tariff), broken down into gross compensation and the deducted metering point fee. Above the charts, a **Kostenübersicht** card (via `GET /api/costs/category-summary`) shows one gray box per category — **Strom (Bezug)**, **Kaltwasser**, **Abwasser** (reported separately, as utility invoices do) and **Gas** — each with the billed consumption, the cost (broken down into Arbeitspreis/Grundpreis/Messstellenbetrieb on demand) and the underlying boundary readings (`Startdatum: Zählerstand → Enddatum: Zählerstand`; for Abwasser incl. the subtracted garden readings). Billing uses the **Stichtag convention** (start = last reading on/before the from-date, like annual utility invoices) and rounds billed quantities to whole m³/kWh — so the numbers match real annual invoices.
- **Tariff management**: Track price per unit and base fees for different periods, with optional comment field for provider name and category filter buttons (Strom Bezug/Gas/Wasser) in the list view
- **Advance payment management**: Track monthly Abschläge per meter with category (gas, cold water, wastewater, power import), time-range validity, overlap protection, optional comment field, and an "Alle" button showing all categories at once in the list view
- **Meter replacement chain**: When a physical meter is swapped, link the new meter to its predecessor via `replaces_meter_id`. Cost calculations automatically follow the chain, summing each meter's contribution — no negative consumption from a counter reset on the new device. The edit dialog only proposes same-type meters as predecessors and excludes the meter being edited itself (a meter can never be its own predecessor), while keeping an already-selected predecessor selectable. Meter types are editable via forms but changing a meter with existing readings is rejected by the API.
- **Advance payment comparison**: Compare paid/planned monthly Abschläge against the estimated or actual annual cost to see whether you'll receive a refund (Guthaben) or owe a Nachzahlung
- **Backup & Restore UI**: The `/backup-restore` page ("Backup/Restore" link in the footer) downloads a full SQL dump named `DATE_ALEMBICREVISION_energy_data_backup.sql` with an embedded `BACKUP-META` header, and restores an uploaded dump after an explicit confirmation dialog. Restore validates the dump's Alembic revision (exact match, or an ancestor of the current head which is auto-migrated via `alembic upgrade head`), takes an automatic safety dump into `./.dockerdata/backups` and rolls back to it if the restore fails
- **Local deployment**: All data stays on your machine, no cloud services
- **Multi-user authentication**: Session cookies with Argon2id password hashing, optional TOTP two-factor authentication, and admin/user roles

## Tech Stack

### Backend
- **Python** with FastAPI
- **SQLAlchemy** with mapped_column syntax
- **PostgreSQL** database
- **Pydantic** for data validation
- **Alembic** for database migrations
- **uv** as package manager

### Frontend
- **React** with TypeScript
- **Vite** for build tooling
- **Custom `useFetch` hook** (`src/hooks/useFetch.ts`) for all page data loading — React 19 lint-compliant (no setState-in-effect), see `frontend/README.md` section 11
- **shadcn/ui** for UI components
- **Recharts** for data visualization
- **Tailwind CSS** for styling
- **Vitest** for testing with jsdom
- **ESLint** with flat config — see `frontend/README.md` for React Hooks status

### Deployment
- **Docker Compose** with 3 services
- **PostgreSQL** database container
- **FastAPI** backend container
- **React** frontend container

## Getting Started

### Prerequisites
- Docker and Docker Compose
- (Optional) Node.js `^22.22.2 || ^24.15.0 || >=26.0.0` and Python 3.13 for local development; verified with Node.js 22.22.2 and 24.22.2 (the frontend Docker images use 24.22.2). uv provisions a managed CPython automatically if none is installed

### Quick Start with Docker

1. Clone the repository:
   ```bash
   git clone https://github.com/Kamlkatze/home-energy-usage-tracker.git
   cd home-energy-usage-tracker
   ```

2. Copy environment variables:
   ```bash
   cp .env.example .env
   ```

3. **Create the Docker network once** (only needed the first time; the compose file references the pre-existing `energy-net` network):
   ```bash
   docker network create energy-net
   ```

4. Start all services:
   ```bash
   docker compose up -d
   ```

5. Access the application:
   - Frontend: http://localhost:3500

> **Note:** The backend exposes no host port and is **not** reachable from outside the Docker network — the frontend (nginx) proxies `/api` to it internally. The API docs are therefore only available from inside the backend container and not from your browser.

**Network exposure of the database:** The `db` service binds PostgreSQL only to `127.0.0.1:5432`, so you can reach it from the host via `psql -h localhost -p 5432 -U postgres`, but it is **not** exposed to the outside network.

**Required password:** `POSTGRES_PASSWORD` must be set (no default fallback). If it is missing or empty, `docker compose up` fails with an error instead of running with a weak default password.

### Demo Data (Fake Data)

`scripts/demo_data.sql` contains a realistic fake dataset (Jan 2024 – Oct 2026) for
screenshots and trying out the app: 7 meters (including a gas meter replacement chain),
~205 monthly readings with seasonal patterns, tariff periods (including EEG 2009
feed-in and wastewater), and advance payments for all categories.

**Warning:** Only load it into an **empty** database — the inserts use fixed primary
key IDs and will fail on (or mix with) existing data. Both bounds of the transaction
are rolled back automatically on any error.

Load it after the migrations have run (the backend container applies them on start):

```bash
# Containerized (adjust the container name and target DB as needed):
cat scripts/demo_data.sql | docker exec -i <db-container> psql -U postgres -d energy_tracker

# Native PostgreSQL:
psql -U postgres -d energy_tracker -f scripts/demo_data.sql
```

**Ready-made demo stack:** `docker-compose.demo.yml` starts a complete demo
environment (own PostgreSQL on `127.0.0.1:5434`, backend without host port, frontend on
**http://localhost:3001**) alongside the dev stack. A `seed` service wipes the demo DB
and reloads `scripts/demo_data.sql` on every start, so the dataset is always fresh:

```bash
docker compose -f docker-compose.demo.yml up -d --build
```

Stop it with (containers are removed, the demo DB volume `.dockerdata/postgres_demo`
is kept and re-seeded on the next start):

```bash
docker compose -f docker-compose.demo.yml down
```

### Environment Configuration

Docker Compose uses a centralized root `.env` file for configuration. When you copy `.env.example` to `.env`, you can customize these settings. Native backend and Vite processes do not read this root file; their working-directory `.env` files and shell environment are described below.

**Database Configuration:**
```bash
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DB=energy_tracker
POSTGRES_DB_TEST=energy_tracker_test  # for development/testing
```

**Database URLs:** Compose constructs `DATABASE_URL` and `DATABASE_URL_ASYNC` from the PostgreSQL credentials and the internal `db:5432` hostname. Native backend processes default to `localhost:5432`; override the two URL variables in `backend/.env` or the shell if your local database differs.

**Backend Configuration:**
```bash
API_V1_PREFIX=/api
PROJECT_NAME=Home Energy Usage Tracker
CORS_ORIGINS=["http://localhost:3500", "http://localhost:3000"]
# APP_VERSION: do not set - it is read from backend/pyproject.toml ([project].version)
```

**App version (single source of truth):** `backend/pyproject.toml` → `[project] version`
(`X.X.X`). The backend exposes it via `settings.APP_VERSION` (read with `importlib.metadata`
from the installed distribution metadata) and embeds it in the `-- BACKUP-META` header of every
backup and in `GET /api/backup/info`. To bump it: edit the `version` field, run
`cd backend && uv lock` (keeps `uv.lock` in sync), then rebuild/restart (`docker compose
up -d --build`). `tests/test_config.py` asserts the match between pyproject and runtime.

**Git commit hash (frontend footer):** `GET /api/meta` exposes the git commit hash next to
`app_version`. Resolution order: (1) an explicit `GIT_COMMIT` env var (optional override),
(2) a `.git` directory found by walking up from the working directory. All compose files
mount the host `.git` directory read-only into the backend container (`./.git:/app/.git:ro`),
so the commit is resolved automatically — no build args, no manual env vars. The commit is
re-resolved **live on every request**, so after `git pull` the new hash shows up without
restarting or rebuilding anything. If nothing is resolvable, the footer shows `unknown`.

**Frontend Configuration (native development):** The default `npm run dev` needs no API variable and uses same-origin `/api` requests through the Vite proxy. For optional direct mode without the proxy, start the frontend with an explicit shell environment:
```bash
cd frontend
VITE_API_URL=http://localhost:8000 npm run dev
```
Alternatively, set `VITE_API_URL=http://localhost:8000` in `frontend/.env`. Native Vite does not read the root `.env`.

**How it works:**
- Docker Compose files use `${VARNAME:-default}` substitution to load values from `.env`
- `POSTGRES_PASSWORD` is required (no default) in production — the compose file fails fast if it is not set
- Database URLs (`DATABASE_URL`, `DATABASE_URL_ASYNC`) are automatically constructed from the credentials
- In production, API requests use same-origin `/api` paths through the nginx proxy
- In development, `VITE_API_URL` is empty by default for relative API calls through the Vite proxy
- The Vite dev-server proxy (`server.proxy` in `frontend/vite.config.ts`) forwards `/api` using `process.env.VITE_PROXY_TARGET`, falling back to `http://localhost:8000` when unset:
  - Containerized dev: `docker-compose.dev.yml` sets `VITE_PROXY_TARGET: http://backend:8000` as a container environment variable, so the frontend container reaches the backend via its docker-compose service name (`backend`, port `8000`)
  - Native dev: the variable is unset, so the proxy falls back to `http://localhost:8000`
  - The backend mounts its routes under `/api` (`API_V1_PREFIX=/api`), so `/api` is passed through to the backend unchanged (no path rewrite)
  - Optional native direct mode: setting `VITE_API_URL=http://localhost:8000` in `frontend/.env` or the shell bypasses the Vite proxy; the backend CORS origins must then include `http://localhost:3000`

### Native Development (Without Docker)

If you prefer to run services directly without Docker:

1. **Setup Database:**
   ```bash
   docker compose up db -d  # or use a locally installed PostgreSQL
   ```

2. **Setup Backend:**
   ```bash
   cd backend
   uv venv
   source .venv/bin/activate  # On Windows: .venv\Scripts\activate
   uv pip install -e .
   ```

3. **Setup Frontend:**
   ```bash
   cd frontend
   npm install
   ```

4. **Start Services:**
   ```bash
   # In terminal 1: Backend
   cd backend
   uv run uvicorn app.main:app --reload

   # In terminal 2: Frontend
   cd frontend
   npm run dev
   ```

5. **Access:**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - API Documentation: http://localhost:8000/docs

**Note:** The native backend defaults to `localhost:5432` in `DATABASE_URL` and `DATABASE_URL_ASYNC`; override both in `backend/.env` or the shell if needed. The root `.env` is not read by native backend or Vite processes. The frontend uses the Vite proxy by default; direct API mode is configured through `frontend/.env` or the shell as shown above.

### Local Development with Docker

For full Docker development (hot-reload for both frontend and backend):

1. Start development stack:
   ```bash
   docker compose -f docker-compose.dev.yml up -d
   ```

2. Access:
   - Frontend: http://localhost:3000 (Vite dev server with hot reload)
   - Backend: http://localhost:8000/docs (FastAPI with auto-reload)

**Key differences in development setup:**
- Frontend: Vite dev server on port 3000 (not nginx)
  - Backend: Auto-reload enabled for code changes
  - Database: Healthcheck ensures backend waits for ready DB
  - Volumes: Code is mounted for live editing
  - Proxy Configuration:
    - Docker dev: API calls go through Vite proxy to `backend:8000`
    - Native dev: API calls go through Vite proxy to `localhost:8000` by default; setting an absolute `VITE_API_URL` optionally bypasses the proxy
    - Production: API calls go through nginx proxy (on port 3500) to `backend:8000`

#### Backend Setup

### Stopping the Stacks

#### Dev Stack (docker-compose.dev.yml)

The Dev Stack includes these containers:
- `home-energy-usage-tracker_frontend_1` - Frontend development server (Vite)
- `home-energy-usage-tracker_backend_1` - Backend FastAPI server with hot-reload
- `home-energy-usage-tracker_db_1` - PostgreSQL main database
- `home-energy-usage-tracker_db-test_1` - PostgreSQL test database

**Stop the Dev Stack:**

```bash
# Stop and remove all Dev Stack containers
docker compose -f docker-compose.dev.yml down

# Stop containers without removing (for faster restart)
docker compose -f docker-compose.dev.yml stop
```

#### Prod Stack (docker-compose.yml)

The Prod Stack includes these containers:
- `home-energy-usage-tracker_frontend_1` - Frontend production build (nginx)
- `home-energy-usage-tracker_backend_1` - Backend production (uvicorn)
- `home-energy-usage-tracker_db_1` - PostgreSQL main database

**Stop the Prod Stack:**

```bash
# Stop and remove all Prod Stack containers
docker compose down

# Stop containers without removing
docker compose stop
```

> **Note:** The Prod Stack uses the pre-defined external network `energy-net`, which must be created once before the first start (`docker network create energy-net`). Containers reference the database only on `127.0.0.1:5432` (host-reachable, not exposed externally); the backend publishes no host port at all.

**⚠️ Data Loss Warning:** `docker compose down` **removes containers but keeps volumes**. `docker compose down -v` removes volumes and all data!

#### General Commands

```bash
# Show container status
docker compose -f docker-compose.dev.yml ps
docker compose ps

# View logs of all containers
docker compose -f docker-compose.dev.yml logs

# Follow logs (Ctrl+C to stop)
docker compose -f docker-compose.dev.yml logs -f

# Show all containers for this app
docker ps -a --filter name=home-energy-usage-tracker
```

## API Endpoints

### Meters
- `GET /api/meters/current` - Return only current (non-replaced) meters — newest in each replacement chain plus standalone meters. Used by the frontend to show only active meters (with an optional toggle for replaced meters in the reading form).
- `GET /api/meters/types` - List all meter types with German label and fixed unit. Example response:
  ```json
  [
    { "value": "gas", "label": "Gas", "unit": "m³" },
    { "value": "water_cold", "label": "Kaltwasser", "unit": "m³" },
    { "value": "water_garden", "label": "Gartenwasser", "unit": "m³" },
    { "value": "electricity_import", "label": "Strom Bezug", "unit": "kWh" },
    { "value": "electricity_export", "label": "Strom Einspeisung", "unit": "kWh" },
    { "value": "electricity_production", "label": "Strom Erzeugung", "unit": "kWh" }
  ]
  ```
- `GET /api/meters/` - List all meters
- `POST /api/meters/` - Create a new meter (optional field: `replaces_meter_id` — must reference an existing meter of the same type, self-references return **422**)
- `GET /api/meters/{id}` - Get meter details
- `PUT /api/meters/{id}` - Update meter (same validation for `replaces_meter_id` applies; changing `meter_type` is rejected with **422** when readings exist for this meter)
- `DELETE /api/meters/{id}` - Delete meter
- `GET /api/meters/{id}/readings` - Get readings for a meter
- `GET /api/meters/{id}/projection` - Get annual consumption projection for a meter (see [Projection Endpoint](#projection-endpoint))

### Readings
- `GET /api/readings/` - List all readings
- `POST /api/readings/` - Create a new reading
- `GET /api/readings/{id}` - Get reading details
- `PUT /api/readings/{id}` - Update reading
- `DELETE /api/readings/{id}` - Delete reading

### Tariff Periods
- `GET /api/tariffs/` - List all tariff periods (optional query parameter: `tariff_kind`)
- `POST /api/tariffs/` - Create a new tariff period (optional `comment` field for provider name)
- `GET /api/tariffs/{id}` - Get tariff period details
- `GET /api/tariffs/{tariff_id}/usage` - Get tariff usage info (reading count within validity range, across the full meter chain)
- `PUT /api/tariffs/{id}` - Update tariff period (including `comment`)
- `DELETE /api/tariffs/{id}` - Delete tariff period

#### TariffKind Values
- `consumption` - Price per unit for consumption (may include optional `base_fee_monthly` and `metering_fee_monthly`)
- `feed_in` - Simple feed-in tariff
- `feed_in_eeg2009` - EEG 2009 feed-in tariff (includes `eeg_tier1_rate`, `eeg_tier2_rate`, `metering_point_fee_yearly`)
- `self_consumption` - Self-consumption rate
- `wastewater` - Price per unit for wastewater (billed on the cold-water meter)

Note: Previously separate `base_fee` and `metering_fee` tariff kinds have been merged into the `consumption` tariff kind as optional monthly fee fields.

#### Example POST /api/tariffs/ request:
```json
{
  "meter_id": 1,
  "tariff_kind": "consumption",
  "valid_from": "2024-01-01",
  "valid_to": "2024-12-31",
  "price_per_unit": "0.3567",
  "base_fee_monthly": "15.50",
  "metering_fee_monthly": "5.80",
  "comment": "Stadtwerke Musterstadt"
}
```

#### Example GET /api/tariffs/?tariff_kind=consumption response:
```json
[
  {
    "id": 1,
    "meter_id": 1,
    "tariff_kind": "consumption",
    "valid_from": "2024-01-01",
    "valid_to": "2024-12-31",
    "price_per_unit": "0.3567",
    "base_fee_monthly": "15.50",
    "metering_fee_monthly": "5.80",
    "created_at": "2024-01-01T12:00:00Z"
  }
]
```

### Advance Payments
- `GET /api/advance-payments/` - List all advance payments (optional query parameters: `meter_id`, `category`)
- `POST /api/advance-payments/` - Create a new advance payment (optional `comment` field)
- `GET /api/advance-payments/{id}` - Get advance payment details
- `PUT /api/advance-payments/{id}` - Update advance payment (including `comment`)
- `DELETE /api/advance-payments/{id}` - Delete advance payment

Each advance payment carries a `category` (`gas`, `cold_water`, `wastewater`, `power_import`) that determines which meter reference is used:
- **Non-wastewater categories** (`gas`, `cold_water`, `power_import`): reference the meter via `meter_id`. `water_cold_meter_id` and `water_garden_meter_id` must be null (422 otherwise).
- **`wastewater`**: `meter_id` must be null, `water_cold_meter_id` is required. `water_garden_meter_id` is optional — when omitted, the entire cold-water consumption counts as wastewater.

**DB constraints:**
- `ck_advance_payment_wastewater`: `NOT (category = 'wastewater') OR (meter_id IS NULL AND water_cold_meter_id IS NOT NULL)`
- `ck_advance_payment_non_wastewater`: `(category = 'wastewater') OR (meter_id IS NOT NULL AND water_cold_meter_id IS NULL AND water_garden_meter_id IS NULL)`
- Overlap prevention via partial EXCLUDE constraints: non-wastewater periods must not overlap for the same `(meter_id, category)`; wastewater periods must not overlap for the same `water_cold_meter_id`

#### Example POST /api/advance-payments/ request (non-wastewater):
```json
{
  "category": "power_import",
  "meter_id": 1,
  "valid_from": "2024-01-01",
  "valid_to": "2024-12-31",
  "monthly_amount": "120.00",
  "comment": "Stadtwerke Musterstadt"
}
```

#### Example POST /api/advance-payments/ request (wastewater):
```json
{
  "category": "wastewater",
  "water_cold_meter_id": 2,
  "water_garden_meter_id": 3,
  "valid_from": "2024-01-01",
  "valid_to": "2024-12-31",
  "monthly_amount": "85.00"
}
```

#### Example GET /api/advance-payments/ response:
```json
[
  {
    "id": 1,
    "category": "power_import",
    "meter_id": 1,
    "water_cold_meter_id": null,
    "water_garden_meter_id": null,
    "valid_from": "2024-01-01",
    "valid_to": "2024-12-31",
    "monthly_amount": "120.00",
    "comment": null,
    "created_at": "2024-01-01T12:00:00Z"
  }
]
```

### Costs
- `GET /api/costs/?meter_id={id}&from={date}&to={date}` - Calculate the consumption cost for one meter between two dates (query parameters: `meter_id`, `from`, `to`). Returns **404** when no reading or no covering tariff period is found, **422** when `from > to` or the computed consumption is negative.

**Billed-quantity rounding:** The metered consumption (end − start reading, or the chain total) is rounded to **whole units** (m³/kWh, `ROUND_HALF_UP`) before the cost is calculated and is reported rounded in the response — matching how utility invoices bill (meters are read as integer values). For chains, the per-segment consumptions are rescaled proportionally so they sum exactly to the rounded total. See `round_billed_consumption()` in `backend/app/services/cost_calculation.py`.

**Multi-period support:** If the date range spans multiple tariff periods, consumption is allocated proportionally by days in each overlapping period. Base fees are prorated using calendar-accurate month lengths (full months count as 1, partial months by actual days in that month). The `price_per_unit` field in the response shows the first period's price for backward compatibility; the total cost correctly accounts for all periods.

**Meter replacement chain support:** If the requested meter has a `replaces_meter_id` (directly or transitively), the endpoint automatically follows the chain. Consumption is computed as the sum of each meter's contribution over its active segment (determined by the first reading date of the successor). Tariffs are looked up per meter in the chain so a tariff change at the predecessor is fully reflected. Rounding happens only once at the final output boundary — never per segment — to avoid accumulated cent errors.

#### Example GET /api/costs/?meter_id=1&from=2024-01-10&to=2024-03-10 response:
```json
{
  "meter_id": 1,
  "from_date": "2024-01-10",
  "to_date": "2024-03-10",
  "consumption": "151",
  "unit": "kWh",
  "price_per_unit": "0.35490",
  "base_fee_total": "25.00",
  "total_cost": "78.59"
}
```

- `GET /api/costs/wastewater/?water_cold_meter_id={id}&water_garden_meter_id={id}&from={date}&to={date}` - Calculate the wastewater cost between two dates. Wastewater is a derived value, not a real meter: `wastewater_consumption = max(0, cold-water consumption - garden-water consumption)`, billed against a `wastewater` tariff period attached to the **cold-water meter's** id (query parameters: `water_cold_meter_id`, `water_garden_meter_id` (optional), `from`, `to`). Returns **404** when no reading or no covering wastewater tariff period is found, **422** when `from > to` or the cold-water consumption is negative. Supports multiple tariff periods like the main cost endpoint. Cold and garden consumption are each rounded to **whole m³** before the subtraction (both arrive as whole units on the invoice), so the derived wastewater quantity is whole as well.

#### Garden meter omitted vs. garden meter without readings (important distinction)
- **`water_garden_meter_id` omitted entirely**: treated as "no garden meter installed". `garden_consumption = 0` and the entire cold-water consumption counts as wastewater. No garden readings are required. `water_garden_meter_id` is `null` in the response.
- **`water_garden_meter_id` provided**: the garden meter's start/end readings are looked up with the exact same rule as the cold meter. If the garden meter has **no readings in the range**, the endpoint returns **404** ("Kein Zählerstand im angegebenen Zeitraum gefunden.") — the client explicitly claimed this meter is relevant, so silently treating it as 0 would be wrong.
- A garden consumption exceeding the cold consumption is a data quality issue that is not validated here; `wastewater_consumption` is simply floored at 0.

#### Example GET /api/costs/wastewater/?water_cold_meter_id=1&water_garden_meter_id=2&from=2024-01-10&to=2024-03-10 response:
```json
{
  "water_cold_meter_id": 1,
  "water_garden_meter_id": 2,
  "from_date": "2024-01-10",
  "to_date": "2024-03-10",
  "cold_consumption": "151",
  "garden_consumption": "60",
  "wastewater_consumption": "91",
  "unit": "m³",
  "price_per_unit": "2.10000",
  "base_fee_total": "12.00",
  "total_cost": "203.10"
}
```

### Category Summary (per-category totals for an arbitrary date range)
- `GET /api/costs/category-summary?from={date}&to={date}` - Aggregates consumption and cost per category for the `/custom-range` "Kostenübersicht" card. Auto-discovers all logical meter chains per type (no meter IDs): **electricity** = `electricity_import` (Bezugskosten), **water** = `water_cold`, **wastewater** = derived `cold − garden` (reported **separately**, billed against the `wastewater` tariff on the cold-water meter), **gas** = `gas` (m³→kWh via tariff factors). Categories without meters/readings in the range are `null`.

**Billing-period (Stichtag) convention** — deliberately different from the per-meter `/api/costs/` endpoint, matching how annual utility invoices are cut:
- **Start reading**: last reading **on or before** `from` (the Stichtag closing the previous period); fallback to the first reading ≥ `from` for meters installed mid-period
- **End reading**: last reading on or before `to`
- **Consumption**: full delta between both readings (so a range 22.10.2025–22.10.2026 with readings 21.10.2025/22.10.2026 yields the full annual delta)
- **Cost window**: `[max(from, start_reading_date), min(to, end_reading_date)]` — base/metering fees accrue from `from`; consumption is billed over the same window
- Consumptions are rounded to **whole units** before costing (see `/api/costs/`)

**Readings transparency:** Each category carries `readings` — the boundary readings (date + value) its consumption was derived from, per contributing meter; wastewater entries additionally carry the subtracted garden readings (`garden_*` fields when exactly one garden chain provided data). Chain entries span the whole replacement chain (first reading on the predecessor, last on the successor).

**Error handling:** Cost problems never fail the request — the affected category's cost fields become `null` and a German `message` explains why (missing tariff, missing gas conversion factors `gas_z_zahl`/`gas_brennwert`, negative consumption); the consumption stays visible. Advance payments and the EEG feed-in compensation are intentionally NOT included (separate providers; EEG has its own endpoint/card).

#### Example GET /api/costs/category-summary?from=2024-01-10&to=2024-03-10 response (abridged):
```json
{
  "from_date": "2024-01-10",
  "to_date": "2024-03-10",
  "electricity": {
    "consumption": "251",
    "unit": "kWh",
    "energy_cost": "70.30",
    "base_fee_total": "32.00",
    "metering_fee_total": "6.00",
    "total_cost": "108.30",
    "message": null,
    "readings": [
      { "meter_id": 1, "meter_label": "Strom 1", "start_date": "2024-01-10", "start_value": "1000.000",
        "end_date": "2024-03-10", "end_value": "1150.500", "consumption": "151",
        "garden_meter_label": null, "garden_start_date": null, "garden_start_value": null,
        "garden_end_date": null, "garden_end_value": null, "garden_consumption": null }
    ]
  },
  "water": { "consumption": "151", "unit": "m³", "energy_cost": "302.00", "base_fee_total": "0.00",
             "metering_fee_total": "0.00", "total_cost": "302.00", "message": null, "readings": [ ... ] },
  "wastewater": { "consumption": "91", "unit": "m³", "energy_cost": "191.10", "base_fee_total": "12.00",
                  "metering_fee_total": "0.00", "total_cost": "203.10", "message": null,
                  "readings": [ { "...": "cold-water readings", "garden_meter_label": "Garten",
                                  "garden_start_value": "20.000", "garden_end_value": "79.500",
                                  "garden_consumption": "60" } ] },
  "gas": { "consumption": "120", "unit": "m³", "energy_cost": "114.00", "base_fee_total": "10.00",
           "metering_fee_total": "0.00", "total_cost": "124.00", "message": null, "readings": [ ... ] }
}
```

### EEG 2009 Feed-in Compensation
- `GET /api/electricity/feed-in-compensation?production_meter_id={id}&export_meter_id={id}&import_meter_id={id}&from={date}&to={date}` - Calculate the feed-in compensation according to EEG 2009 § 33 Abs. 2. Three meter IDs are accepted as query parameters with no fixed DB relationship (analogous to the wastewater endpoint). `import_meter_id` is accepted for future extensibility but currently unused.
- `GET /api/electricity/feed-in-compensation-projection?production_meter_id={id}&export_meter_id={id}&year={year}` - Projected annual feed-in compensation for a full year, using linear projections for both production and export consumption.

**Calculation (EEG 2009 § 33 Abs. 2):**
  P = production_consumption (total generation)
  E = export_consumption (electricity fed into grid)
  S = max(0, P − E) (self-consumption)
  tier1_kwh = min(S, 0.3 × P)
  tier2_kwh = max(0, S − 0.3 × P)
  gross_compensation = P × price_per_unit − tier1_kwh × eeg_tier1_rate − tier2_kwh × eeg_tier2_rate
  metering_point_fee_deducted = days × metering_point_fee_yearly / 365
  Total = gross_compensation − metering_point_fee_deducted

The 30 % threshold is a fixed statutory value from EEG 2009 § 33 Abs. 2, not configurable. The tariff is attached to the **export meter** (`tariff_kind=feed_in_eeg2009`). Returns **404** when a meter does not exist, has no readings in the range, or no active EEG 2009 feed-in tariff is found. Returns **422** when `from > to` or consumption is negative.

**Known limitation:** Meter-replacement-chain support is NOT implemented for this endpoint (first iteration).

#### Example GET /api/electricity/feed-in-compensation?production_meter_id=1&export_meter_id=2&from=2024-01-10&to=2024-03-10 response:
```json
{
  "production_meter_id": 1,
  "export_meter_id": 2,
  "from_date": "2024-01-10",
  "to_date": "2024-03-10",
  "production_consumption": "4500.000",
  "export_consumption": "2800.000",
  "self_consumption": "1700.000",
  "tier1_kwh": "1350.000",
  "tier2_kwh": "350.000",
  "total_compensation": "987.65",
  "gross_compensation": "995.87",
  "metering_point_fee_deducted": "8.22"
}
```

### Yearly Projection with Cost
- `GET /api/costs/yearly-projection?meter_id={id}&year={year}&as_of_date={date}` - Combine annual consumption projection with cost calculation. The `as_of_date` parameter is optional, defaults to server date (datetime.now(UTC).date()). Returns **200 OK** even with insufficient data or missing tariff, **404** if meter not found, **422** for invalid year (outside 2000-2100 range).

**Calculation Logic:**
1. **Projection**: Uses the same logic as `/api/meters/{id}/projection` to get projected annual consumption
2. **Active tariff**: Finds the consumption tariff active on `as_of_date` for the meter
3. **Actual cost**: Calculates cost from Jan 1 of `year` to `as_of_date` using existing cost calculation logic. For completed years (i.e. `year` before the `as_of_date` year), the period is clamped to Dec 31 of `year`: readings after that date do not inflate the consumption, and base/metering fees are prorated only over the viewed year. The day-prorated consumption is rounded to **whole units** (m³/kWh, `ROUND_HALF_UP`) before costing — the actual-cost path mirrors the invoice calculation, while the displayed `actual_consumption_to_date` and all projection values stay unrounded (estimates)
4. **Projected cost**: Estimates annual cost using projected consumption and active tariff's rates

**Edge cases:**
- No active tariff → `projected_annual_cost = null` with explanatory message
- Insufficient data for projection → `projected_annual_cost = null` (projection basis will be "insufficient_data")
- Multiple tariff periods historically → correctly picks the one active on `as_of_date`
- Gas meter: consumption (m³) is converted to kWh via `gas_z_zahl` × `gas_brennwert` before cost calculation, for both actual and projected costs; a tariff lacking these fields → cost fields `null` with explanatory message (200)
- Actual cost unavailable (no tariff covering the period, negative consumption, missing gas factors) → `actual_cost_to_date = null` with explanatory message. If the projected path fails too, both reasons are combined into the single `message` field (deduplicated, space-separated)

#### Example GET /api/costs/yearly-projection?meter_id=1&year=2025&as_of_date=2025-06-01 response:
```json
{
  "meter_id": 1,
  "year": 2025,
  "unit": "kWh",
  "as_of_date": "2025-06-01",
  "actual_consumption_to_date": "250.500",
  "projected_annual_consumption": "601.447",
  "projected_meter_reading_end_of_year": "2675.447",
  "start_reading_value": "2074.000",
  "start_reading_date": "2024-12-31",
  "basis": "linear_from_prev_year_end",
  "actual_cost_to_date": "92.35",
  "projected_annual_cost": "221.89",
  "message": null
}
```

#### Example no active tariff response:
```json
{
  "meter_id": 1,
  "year": 2025,
  "unit": "kWh",
  "as_of_date": "2025-06-01",
  "actual_consumption_to_date": "250.500",
  "projected_annual_consumption": "601.447",
  "projected_meter_reading_end_of_year": "2675.447",
  "start_reading_value": "2074.000",
  "start_reading_date": "2024-12-31",
  "basis": "linear_from_prev_year_end",
  "actual_cost_to_date": null,
  "projected_annual_cost": null,
  "message": "Kein gültiger Tarif für diesen Zeitraum gefunden. Kein aktiver Tarif für dieses Datum gefunden."
}
```
> The `message` combines the actual-cost failure (no tariff for Jan 1 – as_of_date) and the projected-cost failure (no active tariff) into one deduplicated, space-separated string.

#### Example insufficient data response:
```json
{
  "meter_id": 1,
  "year": 2025,
  "unit": "kWh",
  "as_of_date": "2025-06-01",
  "actual_consumption_to_date": null,
  "projected_annual_consumption": null,
  "projected_meter_reading_end_of_year": null,
  "basis": "insufficient_data",
  "actual_cost_to_date": null,
  "projected_annual_cost": null,
  "message": "Nicht genügend Zählerstände im Jahr 2025 vorhanden, um eine Hochrechnung zu erstellen."
}
```

### Projection Endpoint
- `GET /api/meters/{meter_id}/projection?year={year}&as_of_date={date}` - Standalone annual consumption projection for a meter (separate from the combined yearly projection with cost above).

**Calculation Logic:**
- **Year completed** (year < as_of_date.year): Actual consumption = end.value - start.value (real yearly consumption)
- **Year ongoing** (year >= as_of_date.year): Linear projection = (actual consumption / elapsed days) * 365
- **Insufficient data**: When start/end readings missing or start >= end

**Start point determination:**
1. Preference: Reading exactly on December 31st of previous year
2. Fallback: First reading in the target year

#### Example GET /api/meters/1/projection?year=2025&as_of_date=2025-06-01 response (ongoing year):
```json
{
  "meter_id": 1,
  "year": 2025,
  "unit": "kWh",
  "actual_consumption_to_date": "250.500",
  "days_elapsed": 152,
  "projected_annual_consumption": "601.447",
  "projected_meter_reading_end_of_year": "2675.447",
  "start_reading_value": "2074.000",
  "start_reading_date": "2024-12-31",
  "basis": "linear_from_prev_year_end",
  "message": null
}
```

#### Example GET /api/meters/1/projection?year=2024 response (completed year):
```json
{
  "meter_id": 1,
  "year": 2024,
  "unit": "kWh",
  "actual_consumption_to_date": "850.250",
  "days_elapsed": 366,
  "projected_annual_consumption": "850.250",
  "projected_meter_reading_end_of_year": "2850.250",
  "start_reading_value": "2000.000",
  "start_reading_date": "2024-01-15",
  "basis": "actual_full_year",
  "message": null
}
```

#### Example insufficient data response:
```json
{
  "meter_id": 1,
  "year": 2024,
  "unit": "kWh",
  "actual_consumption_to_date": null,
  "days_elapsed": null,
  "projected_annual_consumption": null,
  "projected_meter_reading_end_of_year": null,
  "start_reading_value": null,
  "start_reading_date": null,
  "basis": "insufficient_data",
  "message": "Nicht genügend Zählerstände im Jahr 2024 vorhanden, um eine Hochrechnung zu erstellen."
}
```

**Basis values:**
- `"linear_from_prev_year_end"` - Start reading from December 31st of previous year
- `"linear_from_first_reading_of_year"` - Start reading from first reading in target year (fallback)
- `"actual_full_year"` - Year completed, actual consumption is final
- `"insufficient_data"` - Not enough readings for calculation

**Known limitations:**
- Uses only two boundary points (start/end) for linear projection, no regression over multiple intermediate values
- Does not account for seasonal consumption patterns
- Negative consumption values (meter rollover) are calculated as-is, not validated or clamped

### Years Overview
- `GET /api/costs/years-overview` - Return a years-overview for every logical meter (standalone meter or newest meter in a replacement chain). Consumption, cost, and cost basis are computed per year using the same projection and cost logic as the yearly-projection endpoint. Returns **200 OK** even when some meter/year combinations have missing tariffs or insufficient data.

**Chain resolution:** Only meters that are NOT referenced by any other meter's `replaces_meter_id` appear as top-level entries. Their consumption/cost history includes the full replacement chain.

**Response structure:** Each entry contains a list of `years` where at least one reading exists in the meter's chain. Years without readings are omitted. Cost fields are `null` when no tariff or insufficient data is available.

#### Example GET /api/costs/years-overview response:
```json
[
  {
    "meter_id": 1,
    "meter_label": "Gas Zähler",
    "meter_type": "gas",
    "unit": "m³",
    "years": [
      { "year": 2023, "consumption": "1200.500", "cost": "450.20", "cost_basis": "actual" },
      { "year": 2024, "consumption": "980.000", "cost": "410.00", "cost_basis": "projected" }
    ]
  }
]
```

- `GET /api/costs/consumption-timeseries?from={date}&to={date}&meter_type={type}` - Return a time series of actual readings (not calendar-aggregated) for every logical meter. Each reading is enriched with consumption and cost since the chronologically previous reading (which may lie outside the requested range or in a predecessor meter of the replacement chain). The optional `meter_type` query parameter (one of the values from the `GET /api/meters/types` endpoint, e.g. `electricity_import`, `water_cold`, `gas`) restricts the result to logical meters of that type; when omitted, all types are returned (previous behaviour). Returns **200** always; **422** when `from > to` or `meter_type` is not a valid type.

**Chain resolution:** Same logical meter identification as `/api/costs/years-overview` — only meters NOT referenced by any other meter's `replaces_meter_id` are top-level entries. Predecessor readings count toward the logical meter's history.

**Per-point calculation:** For each reading within `[from, to]`, the consumption delta is `current_value - previous_value` (previous reading is the chronologically prior reading anywhere in the chain), rounded to **whole units** (m³/kWh, `ROUND_HALF_UP` — the billed quantity per reading interval). Cost is calculated for the sub-period `[previous_reading_date, current_reading_date)` using the same multi-period tariff logic (gas m³→kWh conversion included). The cost is broken down per point into `energy_cost_since_previous` (Arbeitspreis), `base_fee_since_previous` (Grundpreis) and `metering_fee_since_previous` (Messstellenbetrieb, prorated monthly like the Grundpreis); these three fields sum exactly to `cost_since_previous`. For **`electricity_export`** (Strom Einspeisung) and **`electricity_production`** (Strom Erzeugung) meters the value is instead an **Einspeisevergütung**: it is computed from the `feed_in` tariff (`kWh × rate`, no base fee) and reported in `cost_since_previous` (and `energy_cost_since_previous`; `base_fee_since_previous` is `null`, `metering_fee_since_previous` is `"0.00"`) — a `consumption` tariff is ignored for these meter types. Missing tariffs or negative consumption result in `null` cost/consumption/breakdown fields per point.

**Meter/chain omission:** Logical meters with zero readings in `[from, to]` are omitted from the response entirely (no empty `points` list).

#### Example GET /api/costs/consumption-timeseries?from=2024-02-01&to=2024-12-31 response:
```json
[
  {
    "meter_id": 1,
    "meter_label": "Strom Zähler",
    "meter_type": "electricity_import",
    "unit": "kWh",
    "points": [
      { "date": "2024-03-01", "value": "1100.000", "consumption_since_previous": "100.000", "cost_since_previous": "35.00", "base_fee_since_previous": "10.00", "metering_fee_since_previous": "0.00", "energy_cost_since_previous": "25.00" },
      { "date": "2024-06-01", "value": "1250.000", "consumption_since_previous": "150.000", "cost_since_previous": "52.50", "base_fee_since_previous": "10.00", "metering_fee_since_previous": "0.00", "energy_cost_since_previous": "42.50" }
    ]
  }
]
```

### Advance Payment Diff (Cost vs. Abschläge)
- `GET /api/costs/advance-payment-diff?meter_id={id}&year={year}&as_of_date={date}` - Calculate the difference and the estimated or actual annual cost for a meter and year. `as_of_date` is optional (defaults to server date). Returns **200** even with no advance payments or no tariff, **404** if meter not found, **422** for invalid year (outside 2000-2100 range).

**Wastewater mode:** Additionally pass `water_cold_meter_id` (and optionally `water_garden_meter_id`) to compute the diff for the `wastewater` category. Note: `meter_id` is still a required query parameter on this endpoint, but its value is ignored in wastewater mode:
- The annual cost is based on the wastewater consumption `max(0, cold_water_consumption - garden_water_consumption)` (same rules as the wastewater cost endpoint, including meter replacement chains) billed against a `wastewater` tariff attached to the **cold-water** meter
- `total_advance_payments` sums `category=wastewater` advance payments that reference the cold-water meter via `water_cold_meter_id`
- If `water_garden_meter_id` is omitted, `garden_consumption = 0` and the entire cold-water consumption counts as wastewater (no subtraction)
- `meter_id` in the response is the cold-water meter id

**Calculation Logic:**
1. **Annual cost** — Uses the same logic as `/api/costs/yearly-projection`:
   - Completed year: actual full-year cost from all tariffs covering the year (`cost_basis: "actual"`)
   - Ongoing/future year: projected cost using the tariff active on `as_of_date` (`cost_basis: "projected"`)
2. **Total advance payments** — Sums all `AdvancePayment` records for the meter that overlap the year, prorated using calendar-accurate month lengths (full months count as 1, partial months by actual days in that month). This ensures a full-year payment of e.g. 48€/month yields exactly 576€ (48 × 12), not 584€.
3. **Difference** — `total_advance_payments - estimated_or_actual_cost` (positive = Guthaben, negative = Nachzahlung)

**Edge cases:**
- No advance payment exists → `total_advance_payments: null`, `difference: null`, message: `"Kein Abschlag für dieses Jahr hinterlegt."` (still returns 200)
- Annual cost unavailable (no tariff, insufficient data, missing gas factors) → `estimated_or_actual_cost: null`, `cost_basis: null`, `difference: null`
- Both cost and advance payment missing → combined message

#### Example GET /api/costs/advance-payment-diff?meter_id=1&year=2025&as_of_date=2025-06-01 response:
```json
{
  "meter_id": 1,
  "year": 2025,
  "estimated_or_actual_cost": "845.30",
  "cost_basis": "projected",
  "total_advance_payments": "800.00",
  "difference": "-45.30",
  "message": null
}
```

#### Example no advance payment response:
```json
{
  "meter_id": 1,
  "year": 2025,
  "estimated_or_actual_cost": "845.30",
  "cost_basis": "projected",
  "total_advance_payments": null,
  "difference": null,
  "message": "Kein Abschlag für dieses Jahr hinterlegt."
}
```

### Advance Payment Diff By Category
- `GET /api/costs/advance-payment-diff-by-category?category={cat}&year={year}&meter_id={id}&water_cold_meter_id={id}&as_of_date={date}&water_garden_meter_id={id}` - Thin wrapper around `advance-payment-diff` with category-based parameter validation. Adds a `category` field to the response.

### Meta
- `GET /api/meta` - Returns `{"app_version", "git_commit"}` for the frontend footer (version + git commit, git commit is `"unknown"` if not resolvable).

### Backup & Restore
- `GET /api/backup/info` - Returns `{"db_revision", "head_revision", "pg_version", "app_version"}` (current Alembic revision in the DB vs. the code's head revision)
- `GET /api/backup/dump` - Streams a full `pg_dump` (plain SQL). The first line is a `-- BACKUP-META {json}` header with `alembic_revision`, `pg_version`, `created_at` and `app_version`; the filename (via `Content-Disposition`) is `YYYY-MM-DD_<revision>_energy_data_backup.sql`
- `POST /api/backup/restore` - Multipart upload (`file` = .sql dump, `confirm` = "true" mandatory). Validates the dump revision against the current DB/code: exact match restores directly; an ancestor revision is restored and then auto-migrated with `alembic upgrade head`; unknown/newer revisions are rejected with **409** and a German detail message. Before discarding the current schema an automatic safety dump is written to `BACKUP_DIR` (default `/backups`, host: `./.dockerdata/backups`, last 10 kept); a failed restore (psql or migration) automatically rolls back to it. **400** without `confirm=true` or a `.sql` file, **409** while another backup/restore is running, **413** above `BACKUP_MAX_UPLOAD_BYTES` (64 MB)
- **Note**: the dump is produced by `pg_dump` from the `postgresql-client` package installed in the backend image (Debian trixie → client 17, compatible with the postgres:16 server). Dumps from client ≥ 17 contain `SET transaction_timeout = 0;` which pre-17 servers reject; the restore strips this line from the script before running `psql`

### Health
- `GET /health` - Health check endpoint, returns `{"status": "healthy"}`.

### Authentication & User Management
All business endpoints require an authenticated session (session cookie `et_session`, HttpOnly, SameSite=Lax; `Secure` flag via `COOKIE_SECURE`). Only `/health`, `/api/auth/login` and `/api/auth/logout` are public.

- `POST /api/auth/login` - Body `{"username", "password", "totp_code"?}`. Sets the session cookie. TOTP-enabled users get **401** with `{"detail": {"message": "Zwei-Faktor-Code erforderlich.", "totp_required": true}}` until a valid code is sent. All credential failures return the same generic **401** message (no user enumeration); repeated failures trigger an exponential account lockout (**429**, capped at 15 minutes)
- `POST /api/auth/logout` - Invalidates the session server-side and clears the cookie (idempotent, **204**)
- `GET /api/auth/me` - Returns the authenticated user (`{"id", "username", "role", "totp_enabled"}`)
- `POST /api/auth/change-password` - Requires the current password (re-authentication); optional `logout_other_sessions` invalidates all other sessions
- `GET /api/auth/totp` - TOTP status `{"enabled", "pending_setup"}`
- `POST /api/auth/totp/setup` - Starts TOTP enrollment, returns `{"secret", "otpauth_url"}` for QR rendering; repeated calls replace unconfirmed secrets
- `POST /api/auth/totp/enable` - Confirms enrollment with a valid code and activates 2FA
- `POST /api/auth/totp/disable` - Requires the current password **and** a valid code; clears the enrollment
- `GET /api/admin/users` | `POST /api/admin/users` | `PATCH /api/admin/users/{id}` - Admin-only user management (list, create, role/is_active/password-reset/`reset_totp`). Self-demotion/self-deactivation and removing the last active admin are rejected with **400**; a password reset invalidates all sessions of the target user
- **First admin**: create it with `cd backend && uv run python -m app.seed_admin` (interactive) or `uv run python -m app.seed_admin --username admin --password "..."`; inside the prod container: `docker compose exec backend /opt/venv/bin/python -m app.seed_admin`
- Password policy (NIST SP 800-63B): minimum 15 characters without MFA, 8 characters with MFA enabled; maximum 512 characters. Passwords are hashed with Argon2id

## Database Schema

<!-- ERD:START -->

<!-- This section is auto-generated by scripts/generate_erd.py. Do not edit by hand. -->

<!-- Auto-generated by scripts/generate_erd.py. Do not edit by hand. -->

```mermaid
erDiagram
    advance_payments {
        int id PK
        enum category "NOT NULL"
        int meter_id FK
        int water_cold_meter_id FK
        int water_garden_meter_id FK
        date valid_from "NOT NULL"
        date valid_to
        numeric monthly_amount "NOT NULL"
        string comment
        datetime created_at "NOT NULL"
    }

    auth_sessions {
        int id PK
        int user_id FK "NOT NULL"
        string token_hash "NOT NULL"
        datetime expires_at "NOT NULL"
        datetime last_used_at "NOT NULL"
        datetime created_at "NOT NULL"
    }

    meters {
        int id PK
        enum meter_type "NOT NULL"
        string label "NOT NULL"
        string meter_number
        string unit "NOT NULL"
        int replaces_meter_id FK
        datetime created_at "NOT NULL"
    }

    readings {
        int id PK
        int meter_id FK "NOT NULL"
        numeric value "NOT NULL"
        date reading_date "NOT NULL"
        string note
        datetime created_at "NOT NULL"
    }

    tariff_periods {
        int id PK
        int meter_id FK "NOT NULL"
        enum tariff_kind "NOT NULL"
        date valid_from "NOT NULL"
        date valid_to
        numeric price_per_unit "NOT NULL"
        numeric base_fee_monthly
        numeric metering_fee_monthly
        numeric gas_z_zahl
        numeric gas_brennwert
        numeric eeg_tier1_rate
        numeric eeg_tier2_rate
        numeric metering_point_fee_yearly
        string comment
        datetime created_at "NOT NULL"
    }

    users {
        int id PK
        string username "NOT NULL"
        string password_hash "NOT NULL"
        enum role "NOT NULL"
        boolean is_active "NOT NULL"
        string totp_secret
        boolean totp_enabled "NOT NULL"
        int failed_login_count "NOT NULL"
        datetime locked_until
        datetime created_at "NOT NULL"
    }

    meters ||..o{ advance_payments : "meters_advance_payments_fk"
    users ||..o{ auth_sessions : "users_auth_sessions_fk"
    meters ||..o{ meters : "meters_meters_fk"
    meters ||..o{ readings : "meters_readings_fk"
    meters ||..o{ tariff_periods : "meters_tariff_periods_fk"
```

<!-- ERD:END -->

> **Note:** The ER diagram (Mermaid block above) is auto-generated from the SQLAlchemy models.  
> Do not edit the diagram manually — model changes are reflected by running:  
> `cd backend && uv sync --extra dev && uv run python ../scripts/generate_erd.py --update-readme`.

### Meter
- `id` (integer, primary key)
- `meter_type` (enum: electricity_import, electricity_export, electricity_production, gas, water_cold, water_garden)
- `label` (string, e.g., "Main Electricity Meter")
- `meter_number` (string, optional, e.g., "1EMH0012345678")
- `unit` (string, e.g., "kWh", "m³") - **server-derived** from `meter_type`, not client-settable: a `unit` field in a POST/PUT request body is rejected with **422 Unprocessable Entity**
- `replaces_meter_id` (integer, optional, FK → Meter.id) - links to the predecessor meter this one physically replaced; `null` for standalone meters
- `created_at` (datetime)

**Meter replacement chain:** A meter with `replaces_meter_id` set forms a 1:1 replacement chain (e.g. old meter P → new meter M). The cost and projection endpoints follow the chain automatically. Validation rules:
- `replaces_meter_id` must reference an existing meter of the **same** `meter_type` (422 otherwise)
- A meter cannot reference itself (422)
- No hard DB constraint prevents multiple successors (application logic only)
- **Changing `meter_type` via PUT is rejected (422) if readings exist for this meter**

### Reading
- `id` (integer, primary key)
- `meter_id` (foreign key to Meter)
- `value` (numeric, meter reading value)
- `reading_date` (date)
- `note` (string, optional)
- `created_at` (datetime)
- **Constraint**: Unique (meter_id, reading_date) - prevents duplicate readings on the same date

### TariffPeriod
- `id` (integer, primary key)
- `meter_id` (foreign key to Meter)
- `tariff_kind` (enum: consumption, feed_in, feed_in_eeg2009, self_consumption, wastewater)
- `valid_from` (date)
- `valid_to` (date, optional, null means "open-ended - valid until today")
- `price_per_unit` (numeric)
- `base_fee_monthly` (numeric, optional, only for consumption tariff kind)
- `metering_fee_monthly` (numeric, optional, only for consumption tariff kind)
- `gas_z_zahl` (numeric(10,5), optional, gas m³→kWh conversion factor)
- `gas_brennwert` (numeric(10,5), optional, gas m³→kWh conversion factor)
- `eeg_tier1_rate` (numeric(10,5), optional, only for feed_in_eeg2009 tariff kind)
- `eeg_tier2_rate` (numeric(10,5), optional, only for feed_in_eeg2009 tariff kind)
- `metering_point_fee_yearly` (numeric(10,2), optional, only for feed_in_eeg2009 tariff kind)
- `comment` (string(500), optional, free text for provider name or notes)
- `created_at` (datetime)
- **Constraint**: EXCLUDE USING gist (meter_id WITH =, tariff_kind WITH =, daterange(valid_from, valid_to, '[]') WITH &&)
  - Prevents overlapping periods within same (meter_id, tariff_kind)
  - Different tariff_kind values may overlap in time (e.g., consumption price and feed-in tariff can be valid simultaneously)
  - Both bounds inclusive: adjacent periods must use valid_to = day before next valid_from

### AdvancePayment
- `id` (integer, primary key)
- `category` (enum: gas, cold_water, wastewater, power_import)
- `meter_id` (foreign key to Meter, CASCADE delete, nullable — used for non-wastewater categories)
- `water_cold_meter_id` (foreign key to Meter, CASCADE delete, nullable — required for wastewater category)
- `water_garden_meter_id` (foreign key to Meter, CASCADE delete, nullable — optional for wastewater category)
- `valid_from` (date)
- `valid_to` (date, optional, null means "open-ended")
- `monthly_amount` (numeric(10,2))
- `comment` (string(500), optional, free text for provider name or notes)
- `created_at` (datetime)
- **Indexes**: `ix_advance_payments_category` (`category`), `ix_advance_payments_water_cold_meter_id` (`water_cold_meter_id`), and `ix_advance_payments_water_garden_meter_id` (`water_garden_meter_id`)
- **CHECK constraints**:
  - `ck_advance_payment_wastewater`: `NOT (category = 'wastewater') OR (meter_id IS NULL AND water_cold_meter_id IS NOT NULL)`
  - `ck_advance_payment_non_wastewater`: `(category = 'wastewater') OR (meter_id IS NOT NULL AND water_cold_meter_id IS NULL AND water_garden_meter_id IS NULL)`
- **Partial EXCLUDE constraints** (overlap prevention, both bounds inclusive):
  - `excl_advance_payment_non_wastewater`: no overlapping periods for the same `(meter_id, category)`
  - `excl_advance_payment_wastewater`: no overlapping periods for the same `water_cold_meter_id`

## Development Commands

### Backend
```bash
# Run tests
 cd backend && uv run --extra dev pytest

 # Check formatting
 cd backend && uv run --extra dev ruff format --check .

 # Run linting and type checking
 cd backend && uv run --extra dev ruff check . && uv run --extra dev mypy app
 #   B008 (FastAPI Query/Depends/Body defaults) is ignored per-file in app/api/*.py

 # Create migration
 cd backend && uv run alembic revision --autogenerate -m "description"

 # Apply migrations and verify ORM/database consistency
 cd backend && uv run alembic upgrade head
 cd backend && uv run alembic check
```

### Frontend
```bash
# Run development server
cd frontend && npm run dev

# Build for production
cd frontend && npm run build

# Run linting
cd frontend && npm run lint

# Run linting and auto-fix what is safely auto-fixable
cd frontend && npm run lint:fix

# Run tests
cd frontend && npm run test

# Run tests with coverage
cd frontend && npm run test:coverage

# Run tests in watch mode
cd frontend && npm run test:watch
```

**Note on ESLint Status:** The four strict rules from `eslint-plugin-react-hooks@7.1.1` that reported 18 errors after the September 2026 toolchain upgrade (`react-hooks/set-state-in-effect`, `react-hooks/immutability`, `react-hooks/refs`, `react-hooks/purity`) were resolved via the React 19 upgrade + `useFetch` migration. Verified on 2026-12-28: **0 errors, 0 warnings**; `npm run lint` exits 0 with `--max-warnings 0`. The frontend suite has **252/252 tests in 37 files**, with coverage of **78.00 % statements**, **58.82 % branches**, **72.11 % functions**, and **79.38 % lines**; the backend has **337/337 tests**, with Ruff, format checking, and mypy clean. Details: `frontend/README.md` sections 8 and 9.

**Continuous integration:** `.github/workflows/quality.yml` runs on GitHub Actions for pushes, pull requests, and manual dispatches after the Forgejo `main` branch is mirrored to GitHub. The frontend job enforces strict `npm ci`, ESLint, tests, coverage, the production build, and `npm audit`. The backend job uses the frozen uv lockfile and a PostgreSQL 16 service for Ruff check/format, mypy, migration/model consistency via `alembic check`, all tests, package builds, and `pip-audit`. The workflow is the authoritative quality gate for every change.

## Project Structure

```
home-energy-usage-tracker/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── __init__.py           # Router registration (global session guard on api_router)
│   │   │   ├── advance_payments.py   # CRUD endpoints for advance payments
│   │   │   ├── admin.py              # Admin-only user management endpoints
│   │   │   ├── auth.py               # Login/logout/me, password change, TOTP enrollment
│   │   │   ├── costs.py              # Cost, wastewater, category-summary, yearly-projection, consumption-timeseries,
│   │   │   │                         #   and advance-payment-diff endpoints (helpers live in services/)
│   │   │   ├── deps.py               # Dependency injection (database session, get_authenticated/
│   │   │   │                         #   get_current_user/get_current_admin session guards)
│   │   │   ├── electricity.py         # EEG 2009 feed-in compensation endpoint
│   │   │   ├── meters.py             # CRUD endpoints for meters
│   │   │   ├── projections.py        # Projection endpoints for annual consumption
│   │   │   ├── readings.py           # CRUD endpoints for readings
│   │   │   └── tariff_periods.py     # CRUD endpoints for tariff periods
│   │   ├── models/
│   │   │   ├── __init__.py           # Exports all SQLAlchemy ORM models
│   │   │   ├── advance_payment.py    # AdvancePayment ORM model
│   │   │   ├── base.py               # Base model with id and timestamp mixin
│   │   │   ├── meter.py              # Meter ORM model with MeterType enum
│   │   │   ├── reading.py            # Reading ORM model
│   │   │   ├── tariff_period.py      # TariffPeriod ORM model with TariffKind enum
│   │   │   └── user.py               # User + AuthSession ORM models, UserRole enum
│   │   ├── schemas/
│   │   │   ├── __init__.py           # Exports all Pydantic schemas
│   │   │   ├── advance_payment.py    # AdvancePayment schemas (Create, Update, Response)
│   │   │   ├── auth.py               # LoginRequest, UserResponse, password/TOTP schemas
│   │   │   ├── cost.py               # Cost, wastewater, category-summary, advance-payment-diff, and consumption-timeseries schemas
│   │   │   ├── meter.py              # Meter schemas (Create, Update, Response)
│   │   │   ├── projection.py         # Projection response schema
│   │   │   ├── reading.py            # Reading schemas
│   │   │   ├── tariff_period.py      # TariffPeriod schemas with TariffKind
│   │   │   ├── user.py               # Admin user-management schemas
│   │   │   └── yearly_projection_cost.py # Yearly projection with cost response schema
│   │   ├── services/
│   │   │   ├── cost_calculation.py   # Pure cost math (proration, multi-period rounding, gas conversion,
│   │   │   │                         #   round_billed_consumption: whole-unit billing quantities)
│   │   │   ├── cost_queries.py       # DB lookup / validation helpers for cost endpoints
│   │   │   ├── meter_chain.py        # Meter replacement chain resolution
│   │   │   ├── meter_chain_costs.py  # Replacement-chain consumption & cost logic
│   │   │   └── projection.py         # Business logic for projection calculations
│   │   ├── __init__.py
│   │   ├── config.py                 # Configuration with pydantic-settings
│   │   ├── database.py               # SQLAlchemy engine and session factory
│   │   ├── main.py                   # FastAPI application with middleware
│   │   ├── seed_admin.py             # CLI to create admin users (python -m app.seed_admin)
│   │   └── security.py               # Argon2id hashing, session tokens, password policy
│   ├── alembic/                       # Database migrations
│   ├── tests/                         # Backend tests
│   ├── pyproject.toml                # Python dependencies (uv)
│   ├── uv.lock                       # Locked dependencies
│   ├── .dockerignore
│   ├── .ruff_cache/                   # Linting cache
│   ├── .mypy_cache/                   # Type checking cache
│   └── Dockerfile                    # Production backend image
├── frontend/
│   ├── src/
│   │   ├── api/                      # API client (authApi, adminApi, metersApi, ...)
│   │   ├── components/               # React components (EditMeterModal, ThemeToggle,
│   │   │                             #   RequireAuth, RequireAdmin, UserMenu)
│   │   ├── components/ui/            # shadcn/ui components
│   │   ├── components/year-detail/    # Year detail page components (MeterBlock, ElectricitySection, WaterSection, GasSection, ReadingEditDialog)
│   │   ├── components/shared/        # Shared chart/formatting helpers (chartHelpers.ts, ChartTooltip.tsx)
│   │   ├── components/custom-range/  # Custom range page components (AreaBlock)
│   │   ├── context/                  # AuthProvider (AuthContext.tsx + authContext.ts)
│   │   ├── pages/                    # Page components (incl. Login, Profile, AdminUsers)
│   │   ├── types/                    # TypeScript interfaces
│   │   ├── hooks/                    # Custom React hooks (useFetch, useAuth, ...)
│   │   ├── lib/                      # Utility functions
│   │   ├── App.tsx                   # Main application (public /login + guarded layout)
│   │   └── main.tsx                  # React entry point
│   ├── dist/                         # Production build output
│   ├── node_modules/                 # Node.js dependencies
│   ├── nginx.conf                    # Nginx configuration (production)
│   ├── Dockerfile                    # Production frontend image (nginx)
│   ├── Dockerfile.dev                # Development frontend image (Vite)
│   ├── package.json                  # Node.js dependencies
│   ├── package-lock.json             # Locked dependencies
│   ├── postcss.config.js             # PostCSS configuration
│   └── vite.config.ts                # Vite configuration
├── docker-compose.yml                # Production Docker setup (3 services)
├── docker-compose.dev.yml            # Development Docker setup (4 services with test DB)
├── .env.example                      # Environment variables template
├── AGENTS.md                         # Agent instructions for this project
└── README.md                         # This file
```

## Security Note

The application includes session-based authentication (HttpOnly session cookie, Argon2id password hashing, optional TOTP two-factor, admin role with user management) and protects all business endpoints including `/backup/restore`. Login throttling uses an exponential account lockout per account.

Remaining limitations:
- **No HTTPS by default** (local/LAN deployment): passwords and session cookies travel unencrypted on the network. For internet exposure, terminate TLS with a reverse proxy in front of nginx and set `COOKIE_SECURE=true` so the session cookie is only sent over HTTPS
- **No general rate limiting** beyond the login lockout
- TOTP secrets are stored unencrypted in the database (required for QR enrollment; acceptable for a self-hosted single-database setup)

## Troubleshooting

### Environment Variable Issues

If services fail to connect or use incorrect database URLs:

1. **Check `.env` files:** For Compose, make sure the root `.env.example` was copied to `.env`. Native backend and Vite processes optionally read `backend/.env` and `frontend/.env`, respectively, plus their shell environment.
2. **Verify Docker Compose substitution:** 
   - Production: `docker compose config` shows resolved environment variables
   - Development: `docker compose -f docker-compose.dev.yml config`
3. **Database connection issues:**
   - Docker containers: Compose constructs URLs with the `db` hostname (e.g., `postgresql://postgres:postgres@db:5432/energy_tracker`)
   - Native development: `DATABASE_URL` and `DATABASE_URL_ASYNC` default to `localhost:5432`; override both in `backend/.env` or the shell for a different database
   - `DATABASE_HOST` and `DATABASE_PORT` are not evaluated; use the URL variables and Compose port mappings instead

### Docker Container Hangs on Stop

If containers hang during shutdown with `SIGTERM failed to stop container ... resorting to SIGKILL`:
- Fixed: Backend uses `exec` to make uvicorn PID 1 for clean SIGTERM handling
- Fixed: Frontend uses `exec` for nginx (production) and npm (development)  
- Check: Both `docker-compose.yml` and `docker-compose.dev.yml` use `exec` in backend command
- Check: Dockerfiles use `exec` in CMD for frontend services
- Works with: Production (nginx proxy) and Development (hot-reload) setups
- Containers now stop within Docker/Podman timeout (usually 10s)

### Database Migration Issues

If you encounter `type "metertype" already exists` errors:
- The migration creates the PostgreSQL enum type automatically with the `meters` table
- If you see duplicate type creation errors, check that the migration doesn't create the enum both explicitly and implicitly
- To reset: `docker compose down --volumes` (⚠️ **deletes all data**)

### External Network Not Found

The Prod Stack references the pre-existing Docker network `energy-net`. On a fresh machine you get `network energy-net was found but has incorrect label` or `network energy-net not found`:

```bash
# Create the network once (idempotent — rerunning reports it already exists)
docker network create energy-net
```

### Container/Engine-Specific Issues

This project works with both Docker and Podman.

- Containers may be managed via systemd: `systemctl --user status podman-compose@home-energy-usage-tracker.service`
- If containers hang, check the logs: `docker logs <container_name>`
- For rootful Podman, you may need `sudo` for socket access
- On Podman, `DOCKER_HOST` must point at the Podman socket, e.g. `DOCKER_HOST=unix:///run/user/1000/podman/podman.sock`

### API Endpoints Return 500 with Enum Errors

If POST requests fail with `invalid input value for enum metertype: "ELECTRICITY"`:
- SQLAlchemy persists enum member **names** by default (e.g., `ELECTRICITY`)
- The database stores **values** (`electricity`)
- Fix: Add `values_callable=lambda e: [m.value for m in e]` to SQLAlchemy Enum columns

### Frontend Build Issues

If TypeScript errors appear during frontend build:
- Ensure `frontend/src/vite-env.d.ts` exists with `/// <reference types="vite/client" />`
- Check for missing dependencies: `cd frontend && npm install`

If `docker compose build` (dev or prod) fails at `RUN npm ci` with `ERESOLVE could not resolve peer react@...`:
- `npm ci` in the container runs with **strict** peer-dependency resolution — a package whose peer range excludes the installed React version breaks the build (e.g. `lucide-react@0.303` only allowed React ≤18)
- Local `npm install --legacy-peer-deps` **masks** this error — after any React major upgrade, run `npm ci` in a scratch copy of `package.json` + `package-lock.json` before building containers
- Fix: upgrade the offending dependency (lucide-react ≥1.x declares React 19 as peer), not by adding `--legacy-peer-deps` to the Dockerfile
- Also check `package.json` and `package-lock.json` are in sync (`npm ci` refuses an out-of-sync lock)

## Backup & Restore

### Via the Web UI (recommended)
The **Backup/Restore** page (`/backup-restore`, link in the footer) offers both directions:

1. **Backup herunterladen**: creates a full schema+data SQL dump directly from the running
   application and saves it as `YYYY-MM-DD_<alembic-revision>_energy_data_backup.sql`
   (embedded `-- BACKUP-META` header for version verification).
2. **Backup wiederherstellen**: upload such a `.sql` dump, check the warning checkbox and
   confirm. The page shows the current Alembic revision and the revision detected in the
   selected file. Restore requires an explicit German confirmation ("Vorsicht: Durch diese
   Aktion löschen Sie die alten Daten …"); incompatible revisions are rejected by the
   server (409). Before the current schema is discarded, an automatic safety dump is stored
   under `./.dockerdata/backups` and is rolled back to if the restore fails. Older (but
   ancestor) dump revisions are migrated automatically with `alembic upgrade head`.

### Manual (CLI fallback)
If the application is not reachable (e.g. after a failed migration), dump/restore directly
against the database container:

```bash
# Backup (schema + data)
docker exec <db-container> pg_dump -U postgres -d energy_tracker > energy_data_backup.sql

# Restore (drops the public schema first – only if you are sure)
docker exec -i <db-container> psql -U postgres -d energy_tracker <<'EOF'
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
EOF
cat energy_data_backup.sql | docker exec -i <db-container> psql -U postgres -d energy_tracker
```

The safety dumps created by the UI restore flow (`.dockerdata/backups/safety-*.sql`) can be
restored the same way.

## License

MIT License

## Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for setup,
commands, and the expected workflow. This project follows the
[Contributor Covenant Code of Conduct](CODE_OF_CONDUCT.md).

## For AI agents

Repository rules for coding agents live in [AGENTS.md](AGENTS.md) (root) plus the
nested files `backend/AGENTS.md` and `frontend/AGENTS.md`.

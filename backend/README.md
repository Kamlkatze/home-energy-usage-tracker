# Home Energy Tracker Backend

FastAPI backend for tracking home energy usage.

## Installation

Requires Python 3.13 (`requires-python = ">=3.13,<3.14"` in `pyproject.toml`);
uv provisions a managed CPython automatically if none is installed. All
dependencies are pinned with lower and upper bounds (`>=MIN,<NEXT_MAJOR`) and
locked in `uv.lock` — run `uv lock --upgrade` to re-resolve deliberately.

**With uv:**
```bash
uv sync --extra dev  # Includes development dependencies (pytest, ruff, mypy, pip-audit)
```

**With pip:**
```bash
pip install -e .
```

## Running

```bash
# Development (with hot-reload)
uvicorn app.main:app --reload

# Production (via docker compose preferred)
docker compose up -d --build
```

### First Admin User

All endpoints require an authenticated session. Create the first admin with the CLI:

```bash
# Native development
cd backend && uv run python -m app.seed_admin

# Production container (interactive; password is read without echo)
podman exec -it home-energy-usage-tracker_backend_1 \
  /opt/venv/bin/python -m app.seed_admin
```

The script only creates ADMIN-role users; regular users are created by an
admin via `POST /api/admin/users` or the "Benutzer anlegen" dialog in the UI
(`Verwaltung → Benutzer`). See the root README section
"Authentication & User Management" for the full endpoint documentation.

### Development Commands

```bash
# Run tests
uv run --extra dev pytest

# Check formatting
uv run --extra dev ruff format --check .

# Run linting and type checking
uv run --extra dev ruff check .
uv run --extra dev mypy app

# Audit installed dependencies for known vulnerabilities
uv run --extra dev pip-audit

# Note: Ruff ignores B008 per-file in app/api/*.py — FastAPI's Query/Depends/Body
# function-call-in-default pattern is an accepted false positive for that rule.

# Database migrations
uv run alembic revision --autogenerate -m "description"
uv run alembic upgrade head
uv run alembic check  # Verify that the ORM model matches the migrated database
```

## Testing

The backend includes comprehensive tests for all API endpoints. See [tests/README.md](tests/README.md) for detailed information.

```bash
# Run all tests with PostgreSQL (required for EXCLUDE constraint tests)
docker compose -f ../docker-compose.dev.yml up -d db-test
uv run --extra dev pytest

# Run specific test files
uv run --extra dev pytest tests/test_meters.py
uv run --extra dev pytest tests/test_costs.py
uv run --extra dev pytest tests/test_meter_replacement.py
uv run --extra dev pytest tests/test_advance_payments.py
uv run --extra dev pytest tests/test_advance_payment_diff.py
uv run --extra dev pytest tests/test_advance_payment_diff.py -k "by_category"
uv run --extra dev pytest tests/test_consumption_timeseries.py
uv run --extra dev pytest tests/test_category_summary.py  # per-category totals for arbitrary date ranges
uv run --extra dev pytest tests/test_auth.py          # login/logout/me, password change, lockout
uv run --extra dev pytest tests/test_auth_totp.py     # TOTP enrollment endpoints
uv run --extra dev pytest tests/test_admin.py         # admin user management + route guard
uv run --extra dev pytest tests/test_seed_admin.py    # seed_admin CLI

# Run with verbose output
uv run --extra dev pytest -v
```

**Test Coverage:**
- CRUD operations for meters, readings, tariff periods, and advance payments
- Database constraint validation (foreign keys, uniqueness, EXCLUDE overlap)
- Advance payment overlap prevention (EXCLUDE USING gist with daterange)
- Cost calculation: single tariff period, multiple tariff periods, gas m³→kWh conversion
- Cost calculation: meter replacement chain (chained consumption, tariff change within chain, negative-consumption prevention)
- Meter replacement validation: `replaces_meter_id` self-reference rejection, type mismatch rejection
- Wastewater cost calculation
- Category summary (`GET /api/costs/category-summary`): all four categories with exact arithmetic, Stichtag start reading before the range, mid-period-install fallback, garden subtraction/floor/missing-readings hint, missing tariffs, gas conversion factors, chain aggregation, billed-quantity rounding
- Billed-quantity rounding (whole m³/kWh, `ROUND_HALF_UP`) across `/api/costs/`, wastewater, category summary, timeseries and the yearly-projection actual-cost path
- Annual consumption projection
- Yearly projection with cost
- Years overview (logical meter resolution, chain-aware yearly consumption/cost across all years with readings)
- Advance payment diff (cost vs. Abschläge comparison), incl. wastewater diff with and without garden meter (full cold-water consumption when `water_garden_meter_id` is omitted)
- Advance payment diff by category (wrapper with category validation for all 4 `AdvancePaymentCategory` values: `gas`, `cold_water`, `power_import`, `wastewater`) — success paths and 422 validation errors
- EEG 2009 feed-in compensation calculation
- Decimal serialization as strings
- **Current meters** (`GET /api/meters/current`): empty DB, standalone meters, replacement chain filtering, mixed chain + standalone
- **Authentication**: login (session cookie flags, generic credential error, exponential account lockout incl. lock-extension and 15-minute cap, inactive users, TOTP second factor), `/me` without session, logout session invalidation, password change (re-auth, strength policy, other-session invalidation)
- **TOTP enrollment**: setup (secret + otpauth URL, pending status, secret replacement), enable (valid/invalid code), disable (password + code, enrollment cleared), full login flow after activation
- **Admin user management**: list/create (duplicate 409, weak password 400), role/activation updates, admin password reset invalidating target sessions, self-protection rules, `RequireAdmin`-equivalent 403 behaviour
- **seed_admin CLI**: admin creation, duplicate/weak-password rejection, interactive and non-interactive flows

## Data Model

### Meter (`app/models/meter.py`)

| Column | Type | Notes |
|---|---|---|
| `id` | integer PK | |
| `meter_type` | enum | `gas`, `water_cold`, `water_garden`, `electricity_import`, `electricity_export`, `electricity_production` |
| `label` | string(100) | |
| `meter_number` | string(100) nullable | optional hardware serial |
| `unit` | string(20) | server-derived from `meter_type`, never client-settable |
| `replaces_meter_id` | integer nullable FK → meters.id | predecessor meter this one replaced; `ON DELETE SET NULL` |
| `created_at` | datetime | |

**Meter replacement chain:** `replaces_meter_id` links a new physical meter to the old one it replaced.
The cost and projection services follow this chain automatically when computing consumption.
Validation (enforced at API level, not DB level):
- Must reference an existing meter of the **same** `meter_type` (422 otherwise)
- Self-reference is rejected (422)

### Current Meters

**`GET /api/meters/current`**

Returns only the newest meter in each replacement chain (plus standalone meters). A meter is "current" if no other meter's `replaces_meter_id` points to it. Used by the frontend multi-reading form to show only active meters. Same LEFT OUTER JOIN anti-pattern as `GET /api/costs/years-overview`.

Response (200):
```json
[
  {
    "id": 3,
    "meter_type": "gas",
    "label": "New Gas Meter",
    "meter_number": "GM12345",
    "unit": "m³",
    "replaces_meter_id": 1,
    "created_at": "2025-01-15T10:00:00"
  },
  {
    "id": 2,
    "meter_type": "electricity_import",
    "label": "Main Electricity Meter",
    "meter_number": null,
    "unit": "kWh",
    "replaces_meter_id": null,
    "created_at": "2024-06-01T08:00:00"
  }
]
```

### Reading (`app/models/reading.py`)

| Column | Type | Notes |
|---|---|---|
| `id` | integer PK | |
| `meter_id` | integer FK → meters.id | CASCADE delete |
| `value` | numeric(10,3) | |
| `reading_date` | date | |
| `note` | string(500) nullable | |
| `created_at` | datetime | |

**Constraint:** `UNIQUE(meter_id, reading_date)` — no duplicate readings on the same date per meter.

### TariffPeriod (`app/models/tariff_period.py`)

| Column | Type | Notes |
|---|---|---|
| `id` | integer PK | |
| `meter_id` | integer FK → meters.id | CASCADE delete |
| `tariff_kind` | enum | `consumption`, `feed_in`, `feed_in_eeg2009`, `self_consumption`, `wastewater` |
| `valid_from` | date | inclusive lower bound |
| `valid_to` | date nullable | inclusive upper bound; `null` = open-ended |
| `price_per_unit` | numeric(10,5) | |
| `base_fee_monthly` | numeric(10,2) nullable | only meaningful for `consumption` tariffs |
| `metering_fee_monthly` | numeric(10,2) nullable | Messstellenbetrieb; prorated monthly and included in the cost breakdown |
| `gas_z_zahl` | numeric(10,5) nullable | Zustandszahl; required for gas cost calculation |
| `gas_brennwert` | numeric(10,5) nullable | kWh/m³; required for gas cost calculation |
| `eeg_tier1_rate` | numeric(10,5) nullable | only meaningful for `feed_in_eeg2009` tariffs |
| `eeg_tier2_rate` | numeric(10,5) nullable | only meaningful for `feed_in_eeg2009` tariffs |
| `metering_point_fee_yearly` | numeric(10,2) nullable | only meaningful for `feed_in_eeg2009` tariffs |
| `comment` | string(500) nullable | optional, free text for provider name or notes |
| `created_at` | datetime | |

**Constraint:** `EXCLUDE USING gist (meter_id WITH =, tariff_kind WITH =, daterange(valid_from, valid_to, '[]') WITH &&)` — overlapping periods within the same `(meter_id, tariff_kind)` are rejected. Different `tariff_kind` values may overlap.

### Tariff Usage

**`GET /api/tariffs/{tariff_id}/usage`**

Returns how many readings fall within a tariff period's validity range. Used by the frontend to warn before deleting a tariff.

Response (200):
```json
{
  "tariff_id": 3,
  "meter_id": 1,
  "reading_count": 42,
  "first_reading_date": "2024-01-05",
  "last_reading_date": "2024-12-28",
  "in_use": true
}
```

- `reading_count` counts readings with `reading_date` in `[valid_from, valid_to]` (inclusive). If `valid_to` is null, the range is open-ended up to and including today.
- **Chain behaviour:** readings are counted across the **entire meter replacement chain** (predecessors and successors), not just the tariff's direct meter. This is consistent with the cost/projection chain resolution.
- Returns 404 if the tariff does not exist.

### AdvancePayment (`app/models/advance_payment.py`)

| Column | Type | Notes |
|---|---|---|
| `id` | integer PK | |
| `category` | enum | `gas`, `cold_water`, `wastewater`, `power_import` |
| `meter_id` | integer nullable FK → meters.id | CASCADE delete; used for non-wastewater categories |
| `water_cold_meter_id` | integer nullable FK → meters.id | CASCADE delete; required for `wastewater` |
| `water_garden_meter_id` | integer nullable FK → meters.id | CASCADE delete; optional for `wastewater` |
| `valid_from` | date | inclusive lower bound |
| `valid_to` | date nullable | inclusive upper bound; `null` = open-ended |
| `monthly_amount` | numeric(10,2) | vereinbarter monatlicher Abschlag |
| `comment` | string(500) nullable | optional, free text for provider name or notes |
| `created_at` | datetime | |

**Category rules** (validated in the Pydantic schema and enforced by CHECK constraints):
- `wastewater`: `meter_id` must be null, `water_cold_meter_id` required, `water_garden_meter_id` optional (when null, the full cold-water consumption counts as wastewater)
- Other categories (`gas`, `cold_water`, `power_import`): `meter_id` required, `water_cold_meter_id`/`water_garden_meter_id` must be null

**Indexes:**
- `ix_advance_payments_category` on `category`
- `ix_advance_payments_water_cold_meter_id` on `water_cold_meter_id`
- `ix_advance_payments_water_garden_meter_id` on `water_garden_meter_id`

**Constraints:**
- `ck_advance_payment_wastewater`: `NOT (category = 'wastewater') OR (meter_id IS NULL AND water_cold_meter_id IS NOT NULL)`
- `ck_advance_payment_non_wastewater`: `(category = 'wastewater') OR (meter_id IS NOT NULL AND water_cold_meter_id IS NULL AND water_garden_meter_id IS NULL)`
- Partial EXCLUDE constraints (both bounds inclusive) prevent overlapping periods:
  - `excl_advance_payment_non_wastewater` (WHERE `category != 'wastewater'`): no overlap for the same `(meter_id, category)`
  - `excl_advance_payment_wastewater` (WHERE `category = 'wastewater'`): no overlap for the same `water_cold_meter_id`

> Note: `Meter.advance_payments` (relationship) explicitly sets `foreign_keys="AdvancePayment.meter_id"` and uses `cascade="all"` because `advance_payments` now has three FKs pointing to `meters.id`.

### User (`app/models/user.py`)

| Column | Type | Notes |
|---|---|---|
| `id` | integer PK | |
| `username` | string(100) unique | |
| `password_hash` | string(255) | Argon2id hash (`argon2-cffi`), never plaintext |
| `role` | enum | `admin`, `user` (lowercase values in DB) |
| `is_active` | boolean | deactivated users cannot log in; existing sessions are rejected |
| `totp_secret` | string(64) nullable | Base32 TOTP secret, stored unencrypted (required for QR enrollment) |
| `totp_enabled` | boolean | only `true` after a valid code confirmed the enrollment |
| `failed_login_count` | integer | lockout counter (per account, not per IP) |
| `locked_until` | datetime nullable | exponential lockout: `min(2**N, 900)` seconds per failed attempt |
| `created_at` | datetime | |

Password policy (NIST SP 800-63B): minimum 15 characters without MFA, 8 with MFA, maximum 512. There is no delete endpoint – deactivate users instead (`is_active`).

### AuthSession (`app/models/user.py`)

| Column | Type | Notes |
|---|---|---|
| `id` | integer PK | |
| `user_id` | integer FK → users.id | `ON DELETE CASCADE` |
| `token_hash` | string(64) unique | SHA-256 of the session token; the raw token lives only in the HttpOnly cookie `et_session` |
| `expires_at` | datetime | rejected (and deleted) once expired |
| `last_used_at` | datetime | updated on every authenticated request |
| `created_at` | datetime | |

## Cost Calculation

**`app/api/costs.py`**  (calculation helpers live in `app/services/cost_calculation.py`,
`cost_queries.py`, and `meter_chain_costs.py`)

**Billed-quantity rounding:** `round_billed_consumption()` (in `cost_calculation.py`) rounds
actual metered consumption to **whole units** (m³/kWh, `ROUND_HALF_UP`) before costing and for
the reported consumption value — utility invoices bill whole units because meters are read as
integer values. Applied in `/api/costs/`, `/api/costs/wastewater/`,
`/api/costs/category-summary`, `/api/costs/consumption-timeseries` (per point) and the
yearly-projection actual-cost path (cost input only). Projections and the EEG feed-in
compensation stay unrounded. Chain segments are rescaled proportionally so they sum exactly
to the rounded total.

### Single meter
Consumption = `end_reading.value − start_reading.value`, rounded to whole units. Base fee is prorated using
calendar-accurate month lengths (full months count as 1, partial months by actual
days in that month). Multi-period ranges allocate consumption proportionally by
overlapping days. Gas meters convert m³ → kWh per-period via
`gas_z_zahl × gas_brennwert`.

### Meter replacement chain
When the requested meter has a `replaces_meter_id` (or a chain of them), the endpoint:

1. Builds the chain oldest→newest via `get_meter_chain()` (in `app/services/meter_chain.py`).
2. Determines the transition date between each pair of meters = first reading date of the successor.
3. Computes each meter's consumption over its own active segment (`_get_chain_consumption()`).
4. Looks up tariffs **per meter** in the chain and accumulates costs **without intermediate rounding** (`_compute_cost_fields_multiperiod_raw()`; raw accumulation across chains is available via `_accumulate_chain_costs_raw()`).
5. Rounds the final sum once at the output boundary (AGENTS.md rule); the chain consumption is rounded to whole units first and the segment consumptions are rescaled proportionally to it.

This prevents negative consumption from a counter reset on the new meter and correctly
applies any tariff changes that happened during the period.

### Advance Payment Diff

**`GET /api/costs/advance-payment-diff?meter_id={id}&year={year}&as_of_date={date}`**

Compares paid/planned monthly Abschläge against the estimated annual cost:

1. **Annual cost** — same logic as `/api/costs/yearly-projection` (actual for completed years, projected for ongoing/future)
2. **Total advance payments** — all `AdvancePayment` records overlapping the year, prorated using calendar-accurate month lengths (full months count as 1, partial months by actual days in that month)
3. **Difference** — `total_advance_payments - estimated_or_actual_cost` (positive = Guthaben, negative = Nachzahlung)

**Wastewater mode:** Passing `water_cold_meter_id` (and optionally `water_garden_meter_id`) switches to the wastewater diff. `meter_id` is still a required query parameter here, but its value is ignored in wastewater mode:
- The annual cost is computed from the wastewater consumption `max(0, cold − garden)` (`_compute_wastewater_consumption`, same boundary-reading rules and chain support as the wastewater cost endpoint) billed against a `wastewater` tariff on the cold-water meter
- Advance payments are matched via `water_cold_meter_id` (only `category=wastewater` records)
- Omitted `water_garden_meter_id` → `garden_consumption = 0`, the full cold-water consumption counts as wastewater (no subtraction)
- `meter_id` in the response is the cold-water meter id

Returns **200** with `total_advance_payments: null` when no advance payment exists. Returns **404** when meter not found, **422** for invalid year (outside 2000–2100).

### Advance Payment Diff By Category

**`GET /api/costs/advance-payment-diff-by-category?category={cat}&year={year}&meter_id={id}&water_cold_meter_id={id}&as_of_date={date}&water_garden_meter_id={id}`**

Thin wrapper around the `advance-payment-diff` endpoint that adds category-based parameter validation. Internally calls `_compute_advance_payment_diff` (same logic as `advance-payment-diff`). Response is identical to `advance-payment-diff` plus a `category` field.

**Query Parameters:**
| Parameter | Required | Description |
|---|---|---|
| `category` | ✅ | Enum: `gas`, `cold_water`, `power_import`, `wastewater` |
| `year` | ✅ | Target year (2000–2100) |
| `as_of_date` | optional | Reference date (default: server date). Determines `actual` vs `projected` cost basis |
| `meter_id` | ✅ (non-wastewater) | Meter ID for categories `gas`, `cold_water`, `power_import`. Must not be set for `wastewater` |
| `water_cold_meter_id` | ✅ (wastewater) | Cold water meter ID for `wastewater` category. Must not be set for non-wastewater |
| `water_garden_meter_id` | optional | Garden water meter ID (only for `wastewater`). When omitted, full cold-water consumption counts as wastewater |

**Validation:**
- `wastewater`: `water_cold_meter_id` required, `meter_id` must be null → 422 otherwise
- Other categories: `meter_id` required, `water_cold_meter_id`/`water_garden_meter_id` must be null → 422 otherwise

**Example Request:**
```
GET /api/costs/advance-payment-diff-by-category?category=power_import&year=2023&meter_id=1&as_of_date=2024-01-15
```

**Response (200):**
```json
{
  "meter_id": 1,
  "year": 2023,
  "estimated_or_actual_cost": "845.30",
  "cost_basis": "projected",
  "total_advance_payments": "800.00",
  "difference": "-45.30",
  "message": null,
  "category": "power_import"
}
```

### Years Overview

**`GET /api/costs/years-overview`**

Returns yearly consumption, cost, and cost basis for every logical meter (standalone meters and newest meters in replacement chains). Built as a dashboard endpoint for the home page.

**Chain resolution:** Only meters that are NOT referenced by any other meter's `replaces_meter_id` appear as top-level entries. Predecessor meters' readings count toward the logical meter's history.

**Year selection:** For each logical meter, all years with at least one reading anywhere in the chain are included. Years without readings are omitted.

**Per-year calculation:** Reuses the same projection-with-cost logic as `/api/costs/yearly-projection`. Completed years get `cost_basis: "actual"`, ongoing/future years get `cost_basis: "projected"`. Missing tariffs or insufficient data result in `null` cost fields (the year entry still appears with consumption if calculable).

Returns **200** always (per-year failures are surfaced as null fields, never as HTTP errors).

### Consumption Timeseries

**`GET /api/costs/consumption-timeseries?from={date}&to={date}&meter_type={type}`**

Returns a time series of individual readings for every logical meter, each enriched with consumption and cost since the chronologically previous reading. The previous reading may lie outside the requested range or in a predecessor meter of the replacement chain.

The optional `meter_type` query parameter (a `MeterType` enum value, e.g. `electricity_import`, `water_cold`, `gas`) restricts the result to logical meters of that type. When omitted, all types are returned (previous behaviour). An unknown value yields **422**.

**Chain resolution:** Same as years-overview — only meters NOT referenced by any other meter's `replaces_meter_id` are top-level entries.

**Per-point calculation:**
- `consumption_since_previous = current_reading.value - previous_reading.value` (null if no previous reading exists or delta is negative)
- `cost_since_previous` computed via multi-period cost logic over `[previous_reading_date, current_reading_date)` (null if no tariff covers that sub-period, or on gas conversion factor errors). Reuses `_get_overlapping_tariffs` and `_compute_cost_fields_multiperiod_breakdown`.
- The cost is broken down per point into `energy_cost_since_previous` (Arbeitspreis), `base_fee_since_previous` (Grundpreis) and `metering_fee_since_previous` (Messstellenbetrieb); the three sum exactly to `cost_since_previous`. Both the Grundpreis and the Messstellenbetrieb are prorated calendar-accurately from their respective monthly fee fields; the Grundpreis was already included before, the Messstellenbetrieb is now also included in the total cost (`_accumulate_costs`).
- Gas consumption is converted m³→kWh per tariff period using `gas_z_zahl × gas_brennwert`.
- The per-point consumption delta is rounded to **whole units** (m³/kWh, `ROUND_HALF_UP`, `round_billed_consumption`) before costing and in the reported `consumption_since_previous` — the billed quantity per reading interval.
- Missing tariffs or negative consumption per point result in null fields (never fail the whole request). For `electricity_export`/`electricity_production` meters the value is an Einspeisevergütung from the `feed_in` tariff (no base fee): `cost_since_previous`/`energy_cost_since_previous` hold the Vergütung, `base_fee_since_previous` is null and `metering_fee_since_previous` is `"0.00"`.

**Omission:** Meters/chain with zero readings in `[from, to]` are omitted from the response.

Returns **200** always; **422** when `from > to`.

### Category Summary

**`GET /api/costs/category-summary?from={date}&to={date}`**

Aggregates consumption and cost per category (electricity, water, wastewater, gas) over an
arbitrary date range for the frontend "Kostenübersicht" card on `/custom-range`. Auto-discovers
the logical meter chains per `MeterType` (no meter IDs): electricity = `electricity_import`,
water = `water_cold`, wastewater = derived cold − garden (reported **separately**, billed
against the `wastewater` tariff on the cold-water meters), gas = `gas` (m³→kWh via tariff
factors; missing factors → cost `null` + message).

**Billing-period (Stichtag) convention** (deliberately different from `/api/costs/`): start
reading = last reading **on or before** `from` (fallback: first reading ≥ `from` for meters
installed mid-period), end reading = last reading ≤ `to`; consumption = full delta between
both readings; cost window = `[max(from, start_date), min(to, end_date)]`. For chains,
`_get_chain_consumption()` runs from the start reading's date and segments are clamped to the
cost window. Consumptions are rounded to whole units before costing.

Each category carries `readings` — the boundary readings (date + value) per contributing
meter; wastewater entries carry the subtracted garden readings (`garden_*` fields). Cost
failures (missing tariff, gas factors, negative consumption) never fail the request: cost
fields become `null` with a German `message`, consumption stays available. Advance payments
and the EEG feed-in compensation are intentionally not included. Returns **422** only when
`from > to`.

Returns **200** always otherwise; categories without meters/readings in the range are `null`.

## Projection Service

**`app/services/projection.py`**

`ProjectionService.calculate_projection()` accepts an optional `chain` parameter (list of
`Meter` objects, oldest first). When provided, start/end readings are searched across the
entire chain, and consumption is summed segment-by-segment — consistent with the cost
calculation chain logic.

**New in this iteration:** The response now includes `start_reading_value` (the meter reading used as the baseline, typically from Dec 31 of the previous year or the first reading of the target year) and `start_reading_date` — consumed by the frontend to draw a cumulative consumption chart starting at 0 on Jan 1.

**Response field `projected_meter_reading_end_of_year`** (Decimal string | null): the
projected absolute meter reading at the end of the target year, used by the frontend chart
to draw the dashed projection line as an absolute reading instead of a delta.
- `actual_full_year` basis → `end_reading.value`
- `insufficient_data` → `null`
- linear bases (`linear_from_prev_year_end`, `linear_from_first_reading_of_year`) → `start_reading.value + projected_annual`

The field is forwarded by the `/api/costs/yearly-projection` response schema (`YearlyProjectionWithCostResponse`).

## Migrations

All migrations live in `alembic/versions/`. IDs are 12-character MD5 hashes.

| ID | Description |
|---|---|
| `7fb51c659cf1` | Initial migration |
| `1f8d3205b439` | Add tariff_kind and prevent overlapping tariff periods |
| `b92bea1faa8f` | Extend MeterType enum (3 → 6 specific values) |
| `504b78afc834` | Add meter_number to meters |
| `e6a6932b4c88` | Add `wastewater` to TariffKind enum |
| `f470c15c6414` | Simplify TariffKind enum; add metering_fee_monthly column |
| `c1940f40123e` | Add gas conversion fields to tariff periods |
| `12182ced0bb9` | Add replaces_meter_id to meters (self-referencing FK, ON DELETE SET NULL) |
| `d7b063605e01` | Add advance_payments table (EXCLUDE USING gist for overlap prevention) |
| `b65e5e4f6fbc` | Add `feed_in_eeg2009` to TariffKind enum; add eeg_tier1_rate, eeg_tier2_rate, metering_point_fee_yearly columns |
| `60757ca5eeef` | Add category to advance payments (AdvancePaymentCategory enum, water_cold_meter_id/water_garden_meter_id columns, CHECK + partial EXCLUDE constraints) |
| `3d6f19fc27d2` | Add optional `comment` column to tariff_periods and advance_payments |
| `1c04106072f9` | Add users and auth_sessions tables (UserRole enum, session cookie storage; downgrade drops the `userrole` enum explicitly) |

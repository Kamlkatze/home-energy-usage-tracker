# Contributing to Home Energy Usage Tracker

Thanks for your interest in contributing! This guide covers setup, commands, and the
workflow we expect. For AI coding agents the same rules live in `AGENTS.md`
(root, `backend/`, `frontend/`) – keep both in sync when dev workflows change.

## Prerequisites

- Docker/Podman + docker-compose (podman rootless is the default here:
  `DOCKER_HOST=unix:///run/user/1000/podman/podman.sock`)
- [uv](https://docs.astral.sh/uv/) for the backend
- Node.js `^22.22.2 || ^24.15.0 || >=26.0.0` and npm for the frontend
  (verified with 22.22.2 and 24.22.2; frontend Docker images use 24.22.2)

## Quickstart

1. Create a root `.env` with `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`
   (used by both compose files via `${VARNAME:-default}`)
2. Start the dev stack: `docker compose -f docker-compose.dev.yml up`
   - frontend: http://localhost:3000 (vite), backend API: `http://backend:8000` in-container,
     `db-test` on port 5433 for the test suite
3. Prod stack: `docker compose up -d --build` (frontend served by nginx on host port **3500**)

## Commands

| What        | Backend                                             | Frontend                  |
|-------------|-----------------------------------------------------|---------------------------|
| Tests       | `cd backend && uv run --extra dev pytest`           | `cd frontend && npm run test` |
| Format      | `cd backend && uv run --extra dev ruff format --check .` | – |
| Lint        | `cd backend && uv run --extra dev ruff check . && uv run --extra dev mypy app` | `cd frontend && npm run lint` |
| Build       | `cd backend && uv build`                            | `cd frontend && npm run build` |
| Audit       | `cd backend && uv run --extra dev pip-audit`        | `cd frontend && npm audit` |
| Dev server  | via dev compose                                     | `cd frontend && npm run dev` (port 3000 native) |
| Migrations  | `cd backend && uv run alembic revision --autogenerate -m "description"` | – |

Note: backend tests require the PostgreSQL `db-test` container – SQLite cannot enforce the
EXCLUDE/daterange constraints, by design. GitHub Actions runs the same quality gates in
`.github/workflows/quality.yml` after Forgejo `main` is mirrored to GitHub.

## Code style essentials

- Code comments in English, UI strings in German (may change in future)
- All money and quantity values: `Decimal`, never `float` (serialized as strings in JSON)
- Never weaken or skip a test to make the suite pass; if a requirement cannot be met,
  report it as FAILED
- After any change to `backend/app/models/`: regenerate the ERD
  (`cd backend && uv sync --extra dev && uv run python ../scripts/generate_erd.py --readme ../README.md --update-readme`)
  and commit the updated `README.md`, `backend/docs/er-diagram.png` and `backend/docs/er-diagram.md`
- Migrations: hash-based revision IDs via `alembic revision --autogenerate`, never auto-modify
  data in migrations – abort instead (details: `backend/AGENTS.md`)

## Workflow for a change

1. Branch off `main`, keep the change scoped to the task
2. Run tests, `ruff format --check .`, lint, type checking, builds, and dependency audits;
   the required baseline is **0 errors and 0 warnings** (currently clean for both backend and frontend)
3. If images are affected: `docker compose up -d --build` and smoke-test the stack;
   model-only changes need just `docker compose restart backend` (app/ is mounted in prod)
4. If a tool/framework version changed (Python, FastAPI, React, PostgreSQL, ...): update the
   version badges at the top of `README.md` accordingly – they must reflect the versions
   actually used in the project, never `latest`
5. Commit, push, open a pull request – describe *what* and *why*, link related issues

## Documentation map

- `README.md` – features, API endpoints, database schema, troubleshooting, backup/restore
- `backend/README.md` – data model, cost calculation, projection service, migrations
- `frontend/README.md` – pages, components, API integration, ESLint/React-19 migration notes
- `AGENTS.md` (root + nested) – rules for AI coding agents

## License & conduct

By contributing you agree that your contributions are licensed under the MIT license, and
you agree to abide by the [Code of Conduct](CODE_OF_CONDUCT.md).

# Frontend Agent Instructions

Applies to everything under `frontend/`, **in addition to** the root `AGENTS.md`
(hard rules, commands, workflow, Docker/infra learnings).

## Layout & stack

- React 19 + TypeScript + Vite; Tailwind + shadcn-style primitives in `src/components/ui/`
- API client/hooks in `src/hooks/`, pages in `src/pages/`
- Prod image: `frontend/Dockerfile` (multi-stage, served by nginx); dev image: `frontend/Dockerfile.dev`
- API base URL: production and default development use same-origin `/api`; the Vite proxy targets
  `http://backend:8000` in Compose and `http://localhost:8000` natively. An absolute `VITE_API_URL`
  in `frontend/.env` or the shell can optionally bypass the proxy; native Vite does not read the root `.env`
- Money/quantity values arrive from the API as **Decimal strings in JSON** – keep them as strings
  in TS types and format only for display (UI strings in German, see root AGENTS.md)

## Authentication (session cookie)

- `AuthProvider` in `src/context/AuthContext.tsx` performs the initial `/me`
  check (`loading` state) and exposes `useAuth()` from `src/hooks/useAuth.ts`.
  The context object lives separately in `src/context/authContext.ts` because
  `react-refresh/only-export-components` forbids mixing component and
  non-component exports in one file
- Route guards: `RequireAuth` wraps every business route (`/login` is the only
  public frontend route, redirects carry `state.from` for the way back);
  `RequireAdmin` additionally checks `role === 'admin'` and must respect
  `loading` or it redirects before `/me` resolved
- `src/api/client.ts`: `authApi` + `adminApi`; the response interceptor turns a
  401 on any **non-auth** endpoint into an `auth:unauthorized` window event
  (exempt: `/api/auth/login|logout|me`), `withCredentials: true` is required for
  the cross-origin dev setup. The AuthContext listens for that event and drops
  the user, which makes the guard redirect to `/login`
- `ui/checkbox.tsx` and `ui/select.tsx` are **native** input/select wrappers –
  Radix-style APIs (`onCheckedChange`, `onValueChange`) are silent no-ops; use
  `onChange`
- TOTP QR rendering uses `qrcode.react` (peer supports React 19)

## Data fetching (React 19 + useFetch)

- All page data fetching goes through `src/hooks/useFetch.ts`
  (`useFetch<T>(fetchFn, deps) => {data, loading, error}`)
- React 19 lint rules (`eslint-plugin-react-hooks@7`) require: `setState` only in Promise callbacks
  (never sync in effect bodies; loading-reset via microtask), fetchFn ref written inside effects,
  no render-phase ref writes, no `Date.now()`/impure calls in render (use module-level constants)
- Dialog/modal form state: initialise via **keyed inner component remount**
  (`<InnerForm key={item.id}/>`) instead of setState-in-effect; preselect/defaults via render-time
  derivation (defaults + override state)
- Refetch after mutations: bump a `reloadKey` state passed in deps
- Details in `frontend/README.md` section 11

## Sortable / searchable tables

- Reuse the shared building blocks instead of reimplementing per page:
  `hooks/useColumnSort.ts` (`useColumnSort` + pure `sortRows`) and
  `components/SortableHeader.tsx` / `components/TableSearch.tsx` (used by `TariffList`,
  `AdvancePaymentList` and `MeterList`).
- `SortableHeader` renders a real `<button type="button">` (a11y rule: no clickable
  `<th>` without a button); pass the active sort via `sort={{ key, dir }}` and add an
  arrow icon (`ArrowUp`/`ArrowDown` when active, dimmed `ArrowUpDown` otherwise).
- `getValue(row, key)` must return `string | number | null` (dates as `YYYY-MM-DD`
  string, amounts via `parseFloat`) so `sortRows` compares never-mixed types; `null`
  sorts last.
- Default sort convention (user-facing): **newest / currently valid first** —
  `valid_from` descending. UIs that display validity periods show them as **two
  separate columns** ("Gültig von" / "Gültig bis"), each independently sortable, and
  keep the meter column leftmost. Example: both `/tariffs` and `/advance-payments`.
- Free-text search matches the human-readable fields (meter label/number, comment,
  category/kind label), lowercased, via `haystack.includes(query)`.

## Charts (Recharts 3)

- A separate `<Line data={projectionData}>` only creates tooltip hit targets at points of the
  primary `data` array passed to `<LineChart>`. Fix: merge all points into `combinedData` and use
  `dataKey="projectedValue"` on the projection Line instead of a separate `data` prop
  (main Line: `dataKey="value"`)
- Custom tooltip components must be defined at **module level** (not inside the render function) to
  avoid reference changes that make Recharts lose tooltip state. Pass dynamic values like `unit`
  as props: `<Tooltip content={<ChartTooltip unit={unit} />} />`
- Dark-mode styling: XAxis/YAxis need explicit `stroke="hsl(var(--muted-foreground))"` and
  `tick={{ fill: 'hsl(var(--muted-foreground))' }}`; Tooltip uses `background: hsl(var(--popover))`,
  `color: hsl(var(--popover-foreground))`, `border: 1px solid hsl(var(--border))`; YAxis
  `tickFormatter` for integer ticks: `(v) => Math.round(v).toString()`

## Formatting & lint conventions

- Unit-aware formatting: kWh displays as integers (`Math.round`), m³ with decimals (`toFixed(1)`) –
  applies to consumption/projection cards, EEG kWh (hardcoded `toFixed(0)`), readings table,
  YearsOverview; helpers `formatConsumption(value, unit)` / `formatReadingValue(value, unit)` in
  `YearDetail.tsx`. Exception (Nov 2026): `formatConsumption` (in `components/shared/chartHelpers.ts`)
  renders **whole-unit billed quantities without decimals** ("151 m³" not "151.0 m³") because the
  backend rounds actual metered consumption to whole units for cost calculation
  (`round_billed_consumption`, see `backend/AGENTS.md`); non-integer values keep the old rules
- **Kostenübersicht card** on `/custom-range` (`pages/CustomRange.tsx`): a Card above the chart
  with `bg-muted` grid boxes per category (Strom-Bezug, Kaltwasser, Abwasser – separate! –,
  Gas), each showing billed consumption + costs + breakdown + the underlying boundary readings
  (`costsApi.getCategorySummary` in `api/client.ts`; types `CategorySummary*` in `types/index.ts`).
  Filtered by the Strom/Wasser/Gas toggles at render time; the EEG-Einspeisevergütung card is a
  SEPARATE card (different provider) and must stay untouched. Backend cost failures arrive as
  `total_cost: null` + German `message` – render both, never hide the box
- `jsx-a11y`: prefer a **semantic fix** (e.g. clickable non-interactive `<div>` → real
  `<button type="button">`, as done for the dialog backdrop in `src/components/ui/dialog.tsx`).
  For shared shadcn-style `forwardRef` primitives where the property is only verifiable at the
  call site, that's a known false positive – silence with a single inline
  `// eslint-disable-next-line jsx-a11y/<rule>` plus a one-line comment (see `card.tsx`,
  `label.tsx`). Never add these rules to a global ignore file. Baseline: 0 `jsx-a11y` warnings in
  `src/`
- ESLint 9 flat config (`eslint.config.js`); `npm run lint` exits 1 on any error or warning –
  baseline: **0 errors and 0 warnings**
- TS build hygiene: keep `src/vite-env.d.ts` present; don't leave unused deps (removed
  `@radix-ui/react-slot`)

## Dependencies & containers

- `Dockerfile{,.dev}` run `npm ci` with **strict peer resolution** – local
  `npm install --legacy-peer-deps` masks peer conflicts and previously broke both image builds
  after the React 19 bump (`lucide-react@0.303` peer ≤ React 18 → ERESOLVE). Never "fix" by adding
  `--legacy-peer-deps` to the Dockerfile; upgrade the offending dependency instead (lucide-react
  ^1.47 supports React 19, icon exports unchanged). After any dependency major bump, verify with
  `npm ci` in a scratch copy of package.json+lock before `docker compose build`
- `@testing-library/react@16` needs `@testing-library/dom` as an **explicit** devDependency under
  such installs
- Test mocks: `src/test/mocks/api.ts` covers every API object incl. `authApi`
  and `adminApi` (global `vi.mock('../api/client')` in `setup.ts` must list new
  exports, otherwise route components break). Unit tests that unmock the client
  (`client.test.ts`, `authApi.test.ts`, `advancePaymentsApi.test.ts`) must add
  `interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } }`
  stubs to their mocked axios instance because the real client registers
  interceptors at module load. `renderWithProviders` provides only the router –
  tests for auth-dependent components wrap `AuthProvider` manually
- TypeScript is intentionally at 6.x, **not 7**: typescript-eslint (all releases incl. canary)
  declares peer `typescript <6.1.0`, so TS 7 would break `npm ci` strict peer resolution in both
  Dockerfiles. Revisit when typescript-eslint publishes a release with a TS 7 peer range
- Dev-container crash `Cannot find package 'vitest' imported from /app/vite.config.ts` (:3000 dead,
  host dev works): the dev compose mounts `./frontend:/app` with `/app/node_modules` as an
  **anonymous volume that podman-compose reuses forever** – not refreshed by `--build` or `up`, so
  it kept a pre-Vitest snapshot. Fixed: (a) `vite.config.ts` must not **runtime-import** vitest –
  use `defineConfig` from `'vite'` + `/// <reference types="vitest/config" />` (types only);
  (b) `Dockerfile.dev` CMD self-heals: runs `npm ci` when `node_modules` is missing or
  `package-lock.json` is newer than `node_modules/.package-lock.json`. Prod is unaffected (fresh
  multi-stage `npm ci` build, no node_modules mount). Don't "fix" port issues by remapping ports –
  `curl localhost:3000` returning 000/refused can mean the vite container simply exited
- SIGTERM handling: `exec` for nginx and npm commands in the Dockerfiles ensures clean shutdown

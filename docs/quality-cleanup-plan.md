# Qualitäts- und Cleanup-Plan

**Status:** Phasen 1–3 umgesetzt und lokal verifiziert; Phasen 4–6 offen

**Letzte Bestandsaufnahme:** 2026-12-28

**Ziel:** Das Projekt schrittweise so sauber machen, dass Lint, Typprüfung, Formatierung, Tests, Builds und Dependency-Audits zuverlässig und ohne bekannte Projekt-Warnungen durchlaufen.

Dieses Dokument ist die verbindliche Arbeitsliste für die Cleanup-Phasen. Jede Phase soll in einem eigenen Branch bzw. Pull Request umgesetzt und erst nach Erreichen ihrer Abnahmekriterien abgehakt werden.

## 1. Leitplanken

- Funktionale Änderungen, Formatierung, Performance und Dependency-Upgrades getrennt committen.
- Keine Tests überspringen oder abschwächen, damit eine Prüfung grün wird.
- Keine Lint-Regeln global abschalten und `--max-warnings 0` nicht aufweichen.
- Nicht lediglich `chunkSizeWarningLimit` erhöhen, um die Vite-Warnung zu verstecken.
- Kein `--legacy-peer-deps`, um inkompatible Major-Upgrades zu erzwingen.
- Geld- und Mengenwerte weiterhin als `Decimal` bzw. Decimal-Strings behandeln, niemals als `float`.
- Code-Kommentare auf Englisch, UI-Texte auf Deutsch.
- Nach Modelländerungen unter `backend/app/models/` das ERD gemäß `AGENTS.md` neu generieren.
- Nach image-relevanten Änderungen den Produktionsstack neu erstellen und einem Smoke-Test unterziehen.
- Veraltete Warnungen erst nach tatsächlicher Beseitigung aus README und `AGENTS.md` entfernen.

## 2. Ausgangsbasis vom 2026-12-28

| Prüfung | Gemessener Stand | Einordnung |
|---|---|---|
| Frontend-Lint | 0 Errors, **38 Warnings**, Exitcode 1 | 29× `any`, 8× `console`, 1× React Refresh |
| Frontend-Build | Erfolgreich; **904,84 kB JS**, gzip **259,40 kB** | Ein Initial-Chunk; alle 16 Seiten werden eager geladen |
| Frontend-Tests | **203/203 bestanden** | Gute Basis für Refactorings |
| Frontend-Coverage | 73,66 % Statements, 54,27 % Branches, 66,72 % Functions, 75,19 % Lines | README-Werte sind veraltet |
| Frontend-Audit | `npm audit`: **0 Schwachstellen** | Kein akuter Sicherheitsbefund |
| Backend-Tests | **331/331 bestanden** mit PostgreSQL `db-test` | Vorherige Verbindungsfehler waren kein Codefehler |
| Backend-Ruff | `ruff check .` sauber | – |
| Backend-Mypy | Models sauber; gesamtes `app/`: **39 Errors** | Bisherige Prüfung nur der Models verdeckt diese |
| Backend-Formatierung | **75 Dateien** würde Ruff neu formatieren | Mechanischer, aber großer Cleanup |
| Backend-Pytest | **1.424 Warnings** plus `pytest-asyncio`-Startwarnung | Über 1.400 haben dieselbe Ursache |
| Backend-Audit | `pip-audit`: keine bekannten Schwachstellen | Routineupdates trotzdem sinnvoll |

Die Backend-Tests benötigen weiterhin PostgreSQL aus `docker-compose.dev.yml` auf Port 5433. SQLite ist wegen der EXCLUDE-/Daterange-Constraints kein zulässiger Ersatz.

## 3. Wichtige Analyseergebnisse

### 3.1 Mypy

In `backend/app/models/reading.py` ist derzeit der SQLAlchemy-Typ statt des Python-Typs annotiert:

```python
reading_date: Mapped[Date] = mapped_column(Date, nullable=False)
```

Korrekt ist `Mapped[date]` mit `date` aus `datetime`. In einer Scratch-Kopie reduzierte diese Korrektur die Mypy-Fehler von **39 auf 8**.

Die verbleibenden acht Fehler betreffen:

- fehlende `Reading | None`-Annotationen in `projection.py` und `cost_queries.py`,
- die zu enge `_down_revisions()`-Signatur in `backup.py`; Alembic erlaubt auch `list[str]`,
- vier Stellen in `app/api/costs.py`, bei denen Mypy die Wastewater-/`meter_id`-Fallunterscheidung nicht nachverfolgen kann.

Die letzten Stellen fachlich mit Narrowing und Tests lösen, nicht mit Casts überdecken.

### 3.2 Backend-Warnungen

Die wesentlichen Ursachen sind:

- über 1.400× `datetime.utcnow()` aus `TimestampMixin` in `app/models/base.py`,
- klassisches `class Config` statt `SettingsConfigDict` in `app/config.py`,
- fehlendes `path_separator = os` in `alembic.ini`,
- nicht explizit konfigurierter Fixture-Loop-Scope von `pytest-asyncio`,
- Starlette-TestClient mit `httpx` statt `httpx2`.

`httpx2` wurde mit `python -m pytest` gegengeprüft: **331/331 Tests bestanden**, die Starlette-Warnung verschwand. Das Entfernen von `httpx` muss zusätzlich in einer frisch installierten Umgebung verifiziert werden.

### 3.3 Vitest

Mit `pool: 'vmThreads'` liefen alle **203 Tests** erfolgreich, auch mit Coverage. Der normale Lauf dauerte etwa **3,8 statt 6,9 Sekunden**; die Coverage blieb exakt gleich und die jsdom-Warnung verschwand.

`vmThreads` erhält die Isolation pro Testdatei. `isolate: false` soll wegen globaler API-Mocks, unterschiedlicher Axios-Mocks und veränderter Browser-Globals **nicht** global aktiviert werden.

### 3.4 Blockierte Major-Upgrades

- ESLint 10 ist derzeit durch die Peer-Bereiche von `eslint-plugin-react@7.37.5` und `eslint-plugin-jsx-a11y@6.10.2` blockiert; beide deklarieren nur ESLint bis 9.
- TypeScript 7 ist durch `typescript-eslint@8.77.0` blockiert, dessen Peer-Bereich TypeScript `<6.1.0` verlangt.
- Diese Upgrades nicht mit `--legacy-peer-deps` erzwingen. Erst nach kompatiblen Plugin-Releases gesondert angehen.

### 3.5 Dokumentationsrückstand

`frontend/README.md` nennt unter anderem noch Vite 7 statt 8, TypeScript 5 statt 6, React Router 6 statt 7, Recharts 2 statt 3, Tailwind 3 statt 4 und Vitest 3 statt 5. Auch Coverage- und Lint-Werte sind veraltet.

Die Root-`README.md` enthält außerdem noch den widersprüchlichen Eintrag **„No authentication“**, obwohl Session-Auth, Admin-Rollen und TOTP vorhanden sind. Die Node.js-Voraussetzungen in README und `CONTRIBUTING.md` müssen an die tatsächliche Toolchain angeglichen werden.

## 4. Arbeitsphasen

### Phase 1 – Risikoarme Konfigurations- und Test-Cleanups

**Vorschlag Branch:** `chore/test-config-cleanup`

- [x] `pool: 'vmThreads'` in `frontend/vite.config.ts` setzen; Isolation nicht global deaktivieren.
- [x] `asyncio_mode` sowie Test- und Fixture-Loop-Scopes explizit in `backend/pyproject.toml` konfigurieren; `function` passt zur aktuellen Teststruktur.
- [x] Pydantic in `app/config.py` auf `SettingsConfigDict` umstellen.
- [x] `path_separator = os` in `backend/alembic.ini` ergänzen.
- [x] Test-Dependencies schrittweise von `httpx` auf `httpx2` migrieren.
- [x] In einer sauber neu installierten Umgebung prüfen, ob `httpx` danach entfernt werden kann.
- [x] Normale Tests und Coverage-Tests wiederholen.

**Abnahmekriterien:**

- [x] Frontend weiterhin 203/203 Tests grün, auch mit Coverage.
- [x] Backend weiterhin 331/331 Tests grün.
- [x] Die bearbeiteten Deprecation-Warnungen sind verschwunden.
- [x] Keine Testisolation wurde geopfert.

**Ergebnis vom 2026-12-28:** Frontend normal und mit Coverage jeweils 203/203 Tests bestanden; Coverage unverändert. Backend normal und in einer frisch mit `uv sync --frozen` erstellten Umgebung jeweils 331/331 Tests bestanden. In der sauberen Umgebung ist `httpx` nicht installiert, `httpx2` dagegen schon; ein TestClient-`/health`-Request lieferte 200. Ruff und `mypy app/models` sind sauber, der Frontend-Build ist erfolgreich. Die Pytest-Startwarnung sowie die bearbeiteten Pydantic-, Alembic- und Starlette-Warnungen sind verschwunden. Es verbleiben 1.421 Warnungen durch `datetime.utcnow()`; deren Beseitigung ist Phase 3 vorbehalten. Die bekannte Vite-Chunk-Warnung bleibt ebenfalls für Phase 4 offen.

### Phase 2 – Alle 38 Frontend-Lint-Warnungen beseitigen

**Vorschlag Branch:** `chore/frontend-lint-cleanup`

- [x] Request-DTOs in `frontend/src/types/index.ts` ergänzen:
  - `MeterCreateData`,
  - `ReadingCreateData` / `ReadingUpdateData`,
  - `TariffPeriodCreateData` / `TariffPeriodUpdateData`.
- [x] Decimal-Werte in diesen DTOs als Strings typisieren.
- [x] Zentrale, `unknown`-sichere API-Fehlerhelfer einführen, beispielsweise in `src/api/errors.ts`.
- [x] Nur String-Fehlerdetails direkt übernehmen; FastAPI-Validierungsarrays nicht ungeprüft in React rendern.
- [x] Bestehende deutsche Fallback-Texte und spezielle Statusbehandlung wie 404 beibehalten.
- [x] API-Payloads in `src/api/client.ts` mit den DTOs typisieren.
- [x] `catch`-Variablen auf `unknown` umstellen.
- [x] Recharts-Callbacks, Dot-Payloads, Tooltips und Legenden mit konkreten Typen versehen.
- [x] Dynamische `Record<string, any>`-Konstruktionen in `YearsOverview.tsx` durch enge Typen ersetzen.
- [x] Console-Logs in Formularen und `useFetch` entfernen, sofern Fehler bereits über UI-State, Ergebnislisten oder Alerts sichtbar sind.
- [x] Für `useMeterTypes` einen Fehlerstate exposen und in den Verbrauchern anzeigen, statt die einzige Diagnose still zu löschen.
- [x] `buttonVariants` aus `components/ui/button.tsx` nicht mehr exportieren; bei späterem externem Bedarf in ein separates Nicht-Komponentenmodul auslagern.
- [x] Bestehende Tests anpassen und neue Tests für die Fehlerhelfer ergänzen.

**Bewusste fachliche Korrektur:** In `AddReading.tsx` soll der Zählerstand als Decimal-String statt mit `parseFloat()` als Number gesendet werden. Das entspricht den Projektregeln und vermeidet Präzisionsverlust; Tests müssen entsprechend Strings erwarten.

**Abnahmekriterien:**

- [x] `npm run lint`: **0 Errors, 0 Warnings, Exitcode 0**.
- [x] `npm run test`: alle Tests grün.
- [x] `npm run build`: TypeScript und Vite erfolgreich.
- [x] Keine globalen Regelabschaltungen und keine Aufweichung von `--max-warnings 0`.

**Ergebnis vom 2026-12-28:** `npm run lint` und `npx tsc --noEmit` sind ohne Befund; normal und mit Coverage bestehen jeweils **222/222 Tests in 34 Dateien**. Die Coverage beträgt **77,63 % Statements**, **58,71 % Branches**, **71,31 % Functions** und **79,15 % Lines**. TypeScript und Vite-Build sind erfolgreich; `npm audit` meldet **0 Schwachstellen**. Der Initial-Chunk bleibt mit **906,04 kB JS** beziehungsweise **259,57 kB gzip** über der Warnschwelle; diese bekannte Warnung ist weiterhin Phase 4 vorbehalten und wurde nicht durch eine angepasste Warnschwelle verdeckt. Der Produktionsstack wurde neu erstellt; Frontend-Asset, Deep Link, Backend-Health und API-Proxy wurden per Smoke-Test geprüft.

### Phase 3 – Backend-Typqualität und restliche Deprecations

**Vorschlag Branch:** `chore/backend-quality`

- [x] `Reading.reading_date` zu `Mapped[date]` korrigieren.
- [x] Fehlende Optional-/Union-Annotationen in `projection.py` und `cost_queries.py` ergänzen.
- [x] `_down_revisions()` in `backup.py` für alle von Alembic erlaubten Revisionsformen typisieren.
- [x] Die vier `meter_id`-Stellen in `app/api/costs.py` mit fachlich sauberem Narrowing und Tests lösen; keine Casts als Versteck.
- [x] `TimestampMixin.created_at` auf einen zeitzonenbewussten UTC-Default wie `datetime.now(UTC)` umstellen.
- [x] Mypy-Prüfung von `app/models` auf das gesamte `app/` ausweiten.
- [x] Nach der Modelländerung das ERD gemäß Repository-Workflow neu generieren.
- [x] Alle Backend-Tests erneut ausführen.

**Abnahmekriterien:**

- [x] `uv run --extra dev mypy app`: keine Errors.
- [x] `uv run --extra dev ruff check .`: sauber.
- [x] `uv run --extra dev pytest`: alle Tests grün.
- [x] Keine projektverursachten Pytest-Deprecations mehr.
- [x] ERD und zugehörige Dokumentation sind bei Modelländerungen aktualisiert.

**Ergebnis vom 2026-12-28:** `mypy app` prüft jetzt alle **43 Backend-Dateien ohne Errors**; die Kommandos in `AGENTS.md`, `README.md`, `CONTRIBUTING.md` und `backend/README.md` sind entsprechend vereinheitlicht. `ruff check .` ist sauber. Alle **337/337 Tests** bestehen **ohne Warnungen**; die bisherigen 1.421 `datetime.utcnow()`-Deprecations sind beseitigt. Neue Regressionstests decken die Alembic-Revisionsformen, den zeitzonenbewussten UTC-Default einschließlich PostgreSQL-Roundtrip und API-Serialisierung sowie die Kaltwasser-ID bei abweichender generischer `meter_id` ab. Das ERD wurde neu generiert; Mermaid-Quelle und Datenbankschema bleiben unverändert, das PNG wurde aktualisiert. `ruff format --check .` meldet weiterhin die bekannten **75 Dateien** und bleibt ausdrücklich Phase 5 vorbehalten.

**Offener Zusatzbefund aus Phase 3 (separater Change):**

- [ ] `alembic check` meldet drei Index-Abweichungen bei `advance_payments`: `ix_advance_payments_category`, `ix_advance_payments_water_cold_meter_id` und `ix_advance_payments_water_garden_meter_id` werden von Migration `60757ca5eeef` erzeugt, aber im unveränderten ORM-Modell nicht deklariert. Fachlich klären, ob die ORM-Deklarationen ergänzt oder die Indizes bewusst entfernt werden sollen; nicht im Typ-Cleanup stillschweigend ändern.

### Phase 4 – Vite-Bundle mit Route-based Code-Splitting verkleinern

**Vorschlag Branch:** `chore/frontend-code-splitting`

- [ ] Seiten in `App.tsx` über `React.lazy(() => import(...))` laden.
- [ ] Zwei Suspense-Bereiche vorsehen: außen für Login und innen nur um den Seiteninhalt, damit Header, Navigation und Footer stehen bleiben.
- [ ] Eine kleine deutsche, barrierearme Ladeanzeige mit `role="status"` ergänzen.
- [ ] `RequireAuth` und `RequireAdmin` unverändert um die Lazy-Komponenten herum belassen.
- [ ] Integrationstests für die echte `App.tsx`, Lazy-Routes, Deep Links und Admin-Guards hinzufügen.
- [ ] Build-Chunks und Preload-Beziehungen kontrollieren.
- [ ] Sicherstellen, dass Recharts nur von den vier Chart-Routen und `qrcode.react` nur vom Profil nachgeladen wird.
- [ ] Für hashed Assets sinnvolles nginx-Caching und Revalidation von `index.html` prüfen.
- [ ] Umgang mit veralteten Chunks nach Deployments vorsehen, beispielsweise über `vite:preloadError`.
- [ ] Erst bei weiterhin zu großem gemeinsamem Recharts-Chunk Vite-8-`codeSplitting` gezielt nachjustieren.

**Abnahmekriterien:**

- [ ] Deutlich kleinerer Initial-Chunk.
- [ ] Keine neue Chunk-Warnung oder ein fachlich begründetes Budget.
- [ ] Alle Routes, Deep Links, Auth- und Admin-Guards funktionieren.
- [ ] Frontend-Tests, Lint und Produktionsbuild sind grün.
- [ ] `chunkSizeWarningLimit` wurde nicht lediglich erhöht.

### Phase 5 – Formatierung und Dokumentation separat bereinigen

**Vorschlag Branch:** `chore/formatting-and-docs`

- [ ] `ruff format` für die 75 Dateien in einem eigenen mechanischen Commit ausführen.
- [ ] `ruff format --check` künftig verbindlich prüfen.
- [ ] Root- und Frontend-README auf tatsächliche Versionen, Testzahlen, Coverage und Lint-Status aktualisieren.
- [ ] Den falschen „No authentication“-Eintrag und veraltete Node.js-Voraussetzungen korrigieren.
- [ ] Auch `CONTRIBUTING.md` auf aktuelle Kommandos, Versionen und Warnungszahlen prüfen.
- [ ] Veraltete „38 known warnings“ aus `AGENTS.md` und `frontend/AGENTS.md` entfernen, sobald Phase 2 abgeschlossen ist.
- [ ] Dieses Cleanup-Dokument mit Datum und tatsächlich erreichtem Stand aktualisieren.

**Abnahmekriterien:**

- [ ] `ruff format --check .` ist sauber.
- [ ] Backend-Tests bleiben nach der Formatierung grün.
- [ ] Die Dokumentation entspricht dem nachweisbaren Ist-Zustand.
- [ ] Funktionsänderungen und Formatierungsdiff sind getrennt reviewbar.

### Phase 6 – Dependencies und dauerhafte Qualitätskontrolle

**Vorschlag Branches:** getrennt nach `chore/frontend-deps` und `chore/backend-deps`

- [ ] Minor-/Patch-Updates für Frontend und Backend getrennt gebündelt aktualisieren.
- [ ] Lockfiles aktualisieren.
- [ ] Striktes `npm ci` nach Frontend-Dependency-Änderungen in einer Scratch-Kopie prüfen.
- [ ] Vollständige Tests, Builds, Lint und Audits nach jedem Dependency-Block ausführen.
- [ ] Versionsbadges und Stack-Tabellen an die tatsächlich verwendeten Versionen anpassen, niemals `latest` eintragen.
- [ ] Major-Updates getrennt behandeln; React Router 8, jsdom 31, jest-dom 8 und ähnliche Sprünge nicht mit Routineupdates vermischen.
- [ ] ESLint 10 und TypeScript 7 erst nach Auflösung der dokumentierten Peer-Blockaden angehen.
- [ ] Auf dem vorhandenen Forgejo eine Actions-kompatible Qualitäts-Pipeline einrichten:
  - Frontend: `npm ci`, Lint, Tests, Build, `npm audit`,
  - Backend: Ruff Check und Format Check, `mypy app`, PostgreSQL-Tests, `pip-audit`.

**Abnahmekriterien:**

- [ ] Alle Updates sind mit Lockfile, Tests und Audits nachgewiesen.
- [ ] Die Qualitäts-Pipeline verhindert Regressionen bei Lint, Typen, Formatierung, Tests und Builds.
- [ ] Blockierte Major-Upgrades sind weiterhin ausdrücklich dokumentiert statt durch Peer-Tricks umgangen.

## 5. Verbindliche Abschlusskontrolle

Nach den jeweiligen Phasen und vor dem Gesamtabschluss:

```bash
cd frontend
npm run lint
npm run test
npm run test:coverage
npm run build
npm audit
```

```bash
cd backend
uv run --extra dev ruff check .
uv run --extra dev ruff format --check .
uv run --extra dev mypy app
uv run --extra dev pytest
```

Für image-relevante Änderungen zusätzlich den Produktionsstack gemäß Root-`AGENTS.md` neu erstellen und Frontend-Asset-Hash, Deep Links, Lazy-Chunks sowie Backend-/Frontend-Verbindung prüfen.

## 6. Fortschrittsführung

- Häkchen erst setzen, wenn das zugehörige Abnahmekriterium nachweisbar erfüllt ist.
- Bei jeder Phase das Datum der Bestandsaufnahme und echte Messergebnisse aktualisieren.
- Neue Warnungen als neuen Punkt ergänzen, statt alte Häkchen still zu verändern.
- Nicht erreichten Anforderungen als **FAILED / offen** kennzeichnen, nicht als „minor issue“ schönreden.
- Blockierte Upgrades mit Grund und benötigter Fremdvoraussetzung offen lassen.

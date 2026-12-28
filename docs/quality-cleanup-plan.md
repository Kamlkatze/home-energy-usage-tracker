# Qualitäts- und Cleanup-Plan

**Status:** Phasen 1–6 umgesetzt und verifiziert; separat dokumentierte Major-Upgrades und der `VITE_API_URL`-Infrastructure-Follow-up bleiben offen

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

### 3.5 Dokumentationsrückstand (in Phase 5 behoben)

**Historischer Befund vor Phase 5:** `frontend/README.md` nannte unter anderem Vite 7 statt 8, TypeScript 5 statt 6, React Router 6 statt 7, Recharts 2 statt 3, Tailwind 3 statt 4 und Vitest 3 statt 5. Auch Coverage- und Lint-Werte waren veraltet.

Die Root-`README.md` enthielt außerdem den widersprüchlichen Eintrag **„No authentication“**, obwohl Session-Auth, Admin-Rollen und TOTP vorhanden sind. Die Node.js-Voraussetzungen in README und `CONTRIBUTING.md` waren nicht an die tatsächliche Toolchain angeglichen. Diese Befunde wurden am 2026-12-28 in Phase 5 korrigiert; die Ausgangswerte oben bleiben als datierte Bestandsaufnahme erhalten.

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

- [x] Seiten in `App.tsx` über `React.lazy(() => import(...))` laden.
- [x] Zwei Suspense-Bereiche vorsehen: außen für Login und innen nur um den Seiteninhalt, damit Header, Navigation und Footer stehen bleiben.
- [x] Eine kleine deutsche, barrierearme Ladeanzeige mit `role="status"` ergänzen.
- [x] `RequireAuth` und `RequireAdmin` unverändert um die Lazy-Komponenten herum belassen.
- [x] Integrationstests für die echte `App.tsx`, Lazy-Routes, Deep Links und Admin-Guards hinzufügen.
- [x] Build-Chunks und Preload-Beziehungen kontrollieren.
- [x] Sicherstellen, dass Recharts nur von den vier Chart-Routen und `qrcode.react` nur vom Profil nachgeladen wird.
- [x] Für hashed Assets sinnvolles nginx-Caching und Revalidation von `index.html` prüfen.
- [x] Umgang mit veralteten Chunks nach Deployments vorsehen, beispielsweise über `vite:preloadError`.
- [x] Prüfen, ob der gemeinsame Recharts-Chunk weiterhin zu groß ist; bei **345,11 kB** ist keine Vite-8-`codeSplitting`-Anpassung erforderlich.

**Abnahmekriterien:**

- [x] Deutlich kleinerer Initial-Chunk.
- [x] Keine neue Chunk-Warnung oder ein fachlich begründetes Budget.
- [x] Alle Routes, Deep Links, Auth- und Admin-Guards funktionieren.
- [x] Frontend-Tests, Lint und Produktionsbuild sind grün.
- [x] `chunkSizeWarningLimit` wurde nicht lediglich erhöht.

**Ergebnis vom 2026-12-28:** Alle **16 Seiten** werden über eigene Dynamic Entries geladen; `index.html` enthält keine eager `modulepreload`-Links für diese Routen. Der Initial-Chunk sank von **906,04 kB auf 365,78 kB**, gzip von **259,57 kB auf 119,45 kB**. Recharts liegt in einem gemeinsamen Chunk mit **345,11 kB** beziehungsweise **98,77 kB gzip** und wird laut Build-Manifest nur von `MeterDetail`, `YearsOverview`, `YearDetail` und `CustomRange` referenziert; `qrcode.react` ist ausschließlich im Profil-Chunk enthalten. Der Build endet ohne Chunk-Warnung, eine weitere Chunk-Konfiguration oder geänderte Warnschwelle war nicht nötig. Zwei Suspense-Bereiche und die deutsche Statusanzeige sind durch deterministische Tests abgesichert; `vite:preloadError` lädt nach einem Deployment höchstens einmal pro Tab-Session neu. nginx liefert HTML mit `no-cache` und ETag-Revalidation, vorhandene Hash-Assets mit einjährigem immutable Cache und fehlende Chunks ohne immutable Cache aus. Die **23 neuen Integrationstests** decken alle echten Lazy-Routen, Deep Links, Session- und Admin-Guards ab; insgesamt bestehen **245/245 Tests in 36 Dateien**, auch mit Coverage (**78,00 % Statements**, **58,82 % Branches**, **72,11 % Functions**, **79,38 % Lines**). Lint, TypeScript/Vite-Build und `npm audit` mit **0 Schwachstellen** sind grün. Backend weiterhin **337/337 Tests**, Ruff und Mypy sauber; die bekannten **75 Formatierungsdateien** bleiben Phase 5 vorbehalten. Der neu erstellte Produktionsstack bestand `nginx -t` sowie Smoke-Tests für Asset-Hashes, Lazy-Chunks, Deep Links, API-Proxy, Cache-Header und ETag-304.

### Phase 5 – Formatierung und Dokumentation separat bereinigen

**Vorschlag Branch:** `chore/formatting-and-docs`

- [x] `ruff format` für die 75 Dateien in einem eigenen mechanischen Commit ausführen.
- [x] `ruff format --check` künftig verbindlich prüfen.
- [x] Root- und Frontend-README auf tatsächliche Versionen, Testzahlen, Coverage und Lint-Status aktualisieren.
- [x] Den falschen „No authentication“-Eintrag und veraltete Node.js-Voraussetzungen korrigieren.
- [x] Auch `CONTRIBUTING.md` auf aktuelle Kommandos, Versionen und Warnungszahlen prüfen.
- [x] Veraltete „38 known warnings“ aus `AGENTS.md` und `frontend/AGENTS.md` entfernen, sobald Phase 2 abgeschlossen ist.
- [x] Dieses Cleanup-Dokument mit Datum und tatsächlich erreichtem Stand aktualisieren.

**Abnahmekriterien:**

- [x] `ruff format --check .` ist sauber.
- [x] Backend-Tests bleiben nach der Formatierung grün.
- [x] Die Dokumentation entspricht dem nachweisbaren Ist-Zustand.
- [x] Funktionsänderungen und Formatierungsdiff sind getrennt reviewbar.

**Ergebnis vom 2026-12-28:** Ruff formatierte genau **75 Dateien** im eigenen mechanischen Commit `8cea4ea`; ein AST-Vergleich bestätigte unveränderten ausführbaren Code, lediglich Formatierung und Docstring-Whitespace wurden geändert. Anschließend meldet `ruff format --check .` **84 Dateien als sauber**. Der Format-Check ist nun in den Agent-Anweisungen, Root-/Backend-README und `CONTRIBUTING.md` verbindlich verankert; die automatisierte CI-Durchsetzung bleibt Phase 6 vorbehalten. Die Dokumentation wurde auf die lockfilebasierten Frontend-Versionen (unter anderem React 19.3.1, Vite 8.4.6, TypeScript 6.0.3, React Router 7.18.5, Recharts 3.10.1, Tailwind 4.3.3 und Vitest 5.0.5), die tatsächlichen Node.js-Anforderungen, Session-Auth, native Entwicklung auf Port 3000 mit Vite-Proxy sowie `.env.example` angeglichen. Verifiziert sind **245/245 Frontend-Tests in 36 Dateien**, Coverage von **78,00 % Statements**, **58,82 % Branches**, **72,11 % Functions** und **79,38 % Lines**, ESLint mit **0 Errors/0 Warnings**, erfolgreicher Build und `npm audit` mit **0 Schwachstellen**. Backend: **337/337 Tests**, Ruff Check/Format und Mypy sauber. Formatierung, Frontend-Dokumentation, Workflow-Dokumentation und dieser Abschlussstand sind getrennt reviewbar.

**Offener Zusatzbefund aus Phase 5 (separater Infrastructure-Change):**

- [ ] Der Produktionsbuild meldet `one or more build args were not consumed: [VITE_API_URL]`: `docker-compose.yml` übergibt den Wert als Build-Arg, aber `frontend/Dockerfile` deklariert oder verwendet ihn nicht. Der wirkungslose Root-Wert wurde aus `.env.example` und der Compose-Dokumentation entfernt. In einem separaten Change den toten Arg entfernen oder bewusst implementieren; vorher die API-Basis-URL prüfen, damit die bereits mit `/api` beginnenden Endpunktpfade nicht doppelt präfigiert werden. Anschließend Build und Produktions-Smoke-Test wiederholen.

### Phase 6 – Dependencies und dauerhafte Qualitätskontrolle

**Branches:** `chore/frontend-deps`, `chore/backend-deps` und `chore/quality-pipeline`

- [x] Minor-/Patch-Updates für Frontend und Backend getrennt gebündelt aktualisieren.
- [x] Lockfiles aktualisieren.
- [x] Striktes `npm ci` nach Frontend-Dependency-Änderungen in einer Scratch-Kopie prüfen.
- [x] Vollständige Tests, Builds, Lint und Audits nach jedem Dependency-Block ausführen.
- [x] Versionsbadges und Stack-Tabellen an die tatsächlich verwendeten Versionen anpassen, niemals `latest` eintragen.
- [x] Major-Updates nicht mit Routineupdates vermischen und als separate Änderungen ausdrücklich dokumentieren.
- [x] ESLint 10 und TypeScript 7 wegen der weiterhin bestehenden Peer-Blockaden nicht angehen.
- [x] Auf GitHub Actions eine Qualitäts-Pipeline einrichten und einen echten erfolgreichen Lauf nachweisen:
  - Frontend: `npm ci`, Lint, Tests, Coverage, Build, `npm audit`,
  - Backend: Ruff Check und Format Check, `mypy app`, PostgreSQL-Tests, Paketbuild, `pip-audit`.

**Abnahmekriterien:**

- [x] Alle Routine-Updates sind mit Lockfile, Tests, Builds und Audits nachgewiesen.
- [x] Die Qualitäts-Pipeline verhindert Regressionen bei Lint, Typen, Formatierung, Tests und Builds; der reale GitHub-Lauf ist erfolgreich und ohne Annotations.
- [x] Blockierte beziehungsweise zurückgestellte Major-Upgrades sind ausdrücklich dokumentiert statt durch Peer-Tricks umgangen.

**Ergebnisstand vom 2026-12-28:** Der Frontend-Branch `chore/frontend-deps` enthält die kompatiblen Routine-Updates, unter anderem React Router 7.18.8, Recharts 3.11.3, Tailwind 4.3.5 und Vitest 5.1.2. Verifiziert sind striktes `npm ci` in einer leeren Scratch-Kopie, **245/245 Tests in 36 Dateien**, unveränderte Coverage (**78,00 % Statements**, **58,82 % Branches**, **72,11 % Functions**, **79,38 % Lines**), ESLint mit **0 Errors/0 Warnings**, erfolgreicher Build und `npm audit` mit **0 Schwachstellen**. Der Backend-Branch `chore/backend-deps` aktualisiert unter anderem FastAPI auf 0.170.0, SQLAlchemy auf 2.1.10 und Pydantic auf 2.14.4 innerhalb der bestehenden Constraints; `pip-audit` 2.10.1 ist als Dev-Dependency aufgenommen. Verifiziert sind Ruff Check/Format, Mypy für **43 Dateien**, **337/337 PostgreSQL-Tests**, Source- und Wheel-Build sowie `pip-audit` ohne bekannte Schwachstellen.

React Router 8, jsdom 31, jest-dom 8, Tailwind-Merge 3 und eslint-plugin-react-refresh 0.5 wurden bewusst **nicht** in die Routine-Updates gemischt und benötigen separate Major-Changes. ESLint 10 bleibt durch die Peer-Bereiche von `eslint-plugin-react` und `eslint-plugin-jsx-a11y` blockiert; TypeScript 7 bleibt durch `typescript-eslint` einschließlich Canary mit `typescript <6.1.0` blockiert. Es wurden keine Peer-Dependency-Workarounds verwendet.

**CI-Nachweis:** Auf ausdrückliche Entscheidung des Maintainers wird GitHub Actions statt Forgejo Actions verwendet. Der Workflow `.github/workflows/quality.yml` ist lokal mit `actionlint` 1.7.7 ohne Befund geprüft und wird bei Pushes, Pull Requests und manueller Auslösung ausgeführt. Der erste reale Lauf **52349464327** war erfolgreich, meldete aber die Node.js-20-Annotation für ältere Action-Releases. Der Folge-Branch `chore/actions-node24` pinnte `actions/checkout` 7.0.1, `actions/setup-node` 7.2.0 und `astral-sh/setup-uv` 10.4.2; alle drei verwenden nativ `node24`. Der abschließende Lauf **52350420191** auf Commit **9eb9bc7** endete mit **success**; die GitHub-API bestätigt für Frontend und Backend jeweils erfolgreiche Steps und **0 Annotations**. Forgejo- und GitHub-`main` waren auf demselben Commit synchron.

**Produktionsnachweis:** Nach den Dependency-Merges wurden Backend und Frontend neu gebaut und mit `--force-recreate` ersetzt; die Container-Image-IDs stimmen mit den gebauten Images überein. Backend-Health lieferte `{"status":"healthy"}`, `nginx -t` war erfolgreich, der Frontend-Asset-Hash änderte sich von `index-Di0uR8JB.js` auf `index-DXT_gFyv.js`, Deep Link `/meters` und Lazy-Chunk `MeterDetail-CIJMRPeG.js` lieferten HTTP 200, und der API-Proxy antwortete ohne Session korrekt mit HTTP 401 und der deutschen Authentifizierungsmeldung. Der separat dokumentierte Build-Hinweis zum ungenutzten `VITE_API_URL`-Argument bleibt als eigener Infrastructure-Follow-up offen.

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
uv build
uv run --extra dev pip-audit
```

Für image-relevante Änderungen zusätzlich den Produktionsstack gemäß Root-`AGENTS.md` neu erstellen und Frontend-Asset-Hash, Deep Links, Lazy-Chunks sowie Backend-/Frontend-Verbindung prüfen.

## 6. Fortschrittsführung

- Häkchen erst setzen, wenn das zugehörige Abnahmekriterium nachweisbar erfüllt ist.
- Bei jeder Phase das Datum der Bestandsaufnahme und echte Messergebnisse aktualisieren.
- Neue Warnungen als neuen Punkt ergänzen, statt alte Häkchen still zu verändern.
- Nicht erreichten Anforderungen als **FAILED / offen** kennzeichnen, nicht als „minor issue“ schönreden.
- Blockierte Upgrades mit Grund und benötigter Fremdvoraussetzung offen lassen.

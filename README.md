# FixSolution

FixSolution is an autonomous investigation workspace for three domains: civic
issues (Mumbai roads, corruption reports, public-service delays), packaged-food
label analysis (FoodSafe), and women's safety. It is an investigation
instrument: a person creates a case, the deterministic agent loop plans tool
calls, the person steers every decision dock, and every claim is checked
against a verified legal/authority registry before it is displayed.

This is not a chatbot, a website, or a complaint form. Guest use is always
available without an account; an optional email/password account (Better Auth)
keeps cases, preferences and sessions across devices. No Aadhaar or identity
document is ever requested, and no field is verified unless the specific check
is recorded.

## Stack

- Next.js 16 (App Router) + TypeScript strict + Tailwind CSS v4
- `@google/genai` (optional Gemini planner/perception; no key required)
- Zod for server-side validation
- Better Auth 1.7 + PostgreSQL + Prisma 6 for accounts and durable storage
  (Neon-compatible pooled `DATABASE_URL` + direct `DIRECT_URL`); an in-memory,
  guest-only store is used in development/tests when explicitly selected
- Vitest + Playwright for tests
- Python 3 + scikit-learn for the bootstrap training pipeline (TF-IDF +
  logistic regression, temperature calibration)

## Getting started

```bash
npm install
cp .env.example .env   # fill local PostgreSQL + secrets
npm run db:deploy      # prisma migrate deploy (uses DIRECT_URL)
npm run dev            # http://localhost:3000
```

Environment variables (see `.env.example`):

- `APP_ORIGIN` (default `http://localhost:3000`) — must match the Origin header
  for mutating APIs and Better Auth trusted origins.
- `STORAGE_MODE` (`postgres` default in production; `memory` explicitly for
  dev/test only and guest-only — accounts require postgres).
- `DATABASE_URL` — runtime connection (Neon pooled endpoint in production).
- `DIRECT_URL` — direct connection used only by Prisma Migrate.
- `SESSION_SECRET` — HMAC key for the legacy guest cookie (`fs_session`).
- `BETTER_AUTH_SECRET` + `BETTER_AUTH_URL` — Better Auth signing/callbacks.
- `AUTH_REQUIRE_EMAIL_VERIFICATION` — when `true`, password sign-in requires a
  verified email (registration returns no session token and the user verifies
  through the emailed link).
- `ADMIN_EMAILS` / `REVIEWER_EMAILS` — comma-separated allowlists that grant
  the `admin` / `reviewer` role at account creation (never self-service).
- `EMAIL_PROVIDER` (`console` | `smtp`) — `console` is a process-local
  development outbox (readable only at `/api/dev/outbox` outside production);
  `smtp` uses `SMTP_*` and is required in production.
- `REVIEWER_TOKEN` (optional; legacy `x-reviewer-token` API/queue unlock, ≥8
  chars). Signed-in reviewer/admin accounts do not need it.
- `SMS_PROVIDER=mock` (development only) enables the optional phone check
  mock; it returns a code to the browser and sends no SMS. Refused when
  `NODE_ENV=production`. Raw phone numbers are never stored (HMAC + masked label).
- `GEMINI_API_KEY` (optional; enables the Gemini planner/perception paths).

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Start the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit/integration/eval suites |
| `npm run test:eval` | Benchmark gate tests |
| `npm run test:e2e` | Playwright journeys (needs a dev server on :3000) |
| `npm run eval:report` | Regenerate `artifacts/evaluation/benchmark_report.json` and `model_history.json` |
| `npm run model:export` | Re-export the TS classifier from the Python artifacts |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:deploy` | `prisma migrate deploy` (uses `DIRECT_URL`) |
| `npm run db:backup -- --out backups/<file>.dump` | Custom-format `pg_dump` backup (strips Prisma-only URL params; Docker `fixsolution-pg` fallback) |
| `npm run db:restore -- <dump> --target <url>` | Restore into a target DB; refuses a target whose identity matches the configured live DB unless `--force` |
| `npm run accounts:verify` | End-to-end API verification of accounts, RBAC, claim, reset, export, deletion against a running server |

## FixSolution 2.0

### Accounts, sessions and profiles

- **Optional accounts** via Better Auth (email/password ≥10 chars, email
  verification, password reset, single-use magic link for existing accounts,
  HttpOnly cookies, rate limits, CSRF/origin checks via trusted origins).
  Guest sessions remain the default and require no account.
- **Guest claim:** signing in from the same browser can move guest cases into
  the account (`POST /api/account/claim`); only the signed guest cookie is
  touched. The workspace shows a "Guest cases found in this browser" banner.
- **Per-user ownership**: every case, evidence file, draft, agent event,
  approval, consent record, preference row and session is scoped to one
  principal. Foreign or unknown case IDs answer `404`, never `403`, so
  existence is never disclosed.
- **Profile bundle** (`GET /api/profile`): display name, email + verification
  status, optional profile photo (client-cropped to a 256 px JPEG <200 KB,
  magic-byte validated), preferred language, preference/consent history,
  login history and notice version.
- **Granular consents** (each off by default, each recorded separately in the
  append-only consent history with the notice version):
  `shareLocation`, `dataSharing`, `researchModelImprovement`,
  email notifications (`emailUpdates`, `followUpReminders`, `productUpdates`).
  Case-level consents (AI processing, evidence storage, location access,
  research) stay separate.
- **Sessions & security:** list active sessions with device/browser, revoke a
  session, sign out all other devices, sign out this device, recent security
  and login history (`auth.login` audit rows with truncated user agent and an
  opaque IP hash — never raw IPs, passwords or tokens).
- **Data export:** `GET /api/account/export` downloads a JSON copy of profile,
  preferences, consents, login history and owned cases (state, agent events,
  evidence metadata). Evidence blobs are not embedded — they are fetched with
  short-lived signed links.
- **Deletion:** account deletion (`DELETE /api/account`, `confirm: "DELETE"`,
  re-verifies a credential password, clears auth cookies, deletes the Better
  Auth user and cascades cases, events, evidence metadata, preferences,
  consents, sessions and stored evidence files). Guest sessions delete through
  `DELETE /api/session`.
- **Policies:** privacy notice and terms summaries, notice version and
  consent history are visible in the profile panel. No cross-border claim or
  legal advice is implied.

### PostgreSQL / Neon

- Schema in `prisma/schema.prisma`, migrations in `prisma/migrations/`
  (`20261227000001_init`, `20261227000002_accounts_profiles`,
  `20261227074442_phone_hash_nonunique` — the mock phone-check HMAC is not
  identity, so two sessions may check the same number).
- Runtime uses pooled `DATABASE_URL`; Prisma Migrate uses direct `DIRECT_URL`
  (Neon pooler-friendly: `pgbouncer=true` is stripped by the backup script's
  URL helper).
- Records carry `createdAt`/`updatedAt`; tables have primary keys, unique
  constraints and foreign keys with explicit `onDelete` rules.
- **Backup/restore:** `scripts/db-backup.mjs` and `scripts/db-restore.mjs`
  (custom-format `pg_dump`/`pg_restore`, single-transaction restore, identity
  guard against overwriting the live DB). A restore drill against a scratch
  database matched the live cases digest exactly.

### Role-based access

- `/evaluation` and `/review` are server-gated (`getPageViewer()` reads the
  session cookie on the server). Only `reviewer` or `admin` accounts pass;
  everyone else gets an `AccessGate` explaining the allowlist rule, with a
  sign-in dialog.
- Normal signed-in users are refused by the review/evaluation APIs (`403`).
- Reviewer decisions remain opinions recorded against an item; they never
  retrain the model and never modify a user's case.
- The legacy `x-reviewer-token` path still works for API clients/token-only
  deployments.

### Investigation workspace (2.0 interface)

- Midnight/charcoal **glassmorphism design system** (`src/app/globals.css`):
  token-based surfaces, aurora background, frosted panels, light "frost" theme,
  reduced-motion support.
- Responsive shell: collapsible desktop sidebar/icon rail, mobile drawer and
  bottom navigation, sticky top bar with emergency shortcut, theme toggle and
  account control. Mobile-first layouts for workspace, profile, auth, safety,
  demo and gates.
- **Live investigation canvas** (`InvestigationCanvas`): an eight-stage map
  (Intake, Classify, Urgency gate, Evidence, Check sources, Draft, Your
  approval, Official handoff) derived *only* from stored `AgentEvent`s and
  persisted case state. Clicking a stage selects its latest recorded event in
  the timeline/inspector. Nothing is simulated; idle stages say no step has
  been recorded.
- **Persistent case pages:** `/cases/<id>` reloads the same investigation;
  deep links rewrite to that URL; a missing/foreign case shows a dedicated
  not-found state without revealing ownership.
- **Evidence workspace:** private evidence downloads go through an owner-only
  signed-link endpoint (`POST /api/cases/<id>/evidence/<evidenceId>/link` →
  HMAC token, 5-minute TTL); the signed URL is passed as `?token=`. Storage
  keys never reach the browser.
- **Accessibility:** skip links, landmarks, labelled dialogs, focus-visible
  rings, icon+text status, `aria-live` timeline announcements.

### Security & privacy summary

- Server-side secrets only; `.env*` git-ignored, `.env.example` sanitized.
- Same-origin/CSRF checks on mutating APIs, Better Auth trusted origins.
- Rate limiting on auth, profile, upload, claim, deletion and case routes.
- Upload validation by magic bytes, size limits, private per-case storage.
- Sensitive-action logs redact passwords/tokens; IPs are hashed.
- Prompt-injection guard: evidence/document text is treated as untrusted data
  in prompts and never as planner instructions.
- No training on private cases or women's-safety data.
- Legal/provenance labels always distinguish user-provided, AI-inferred,
  OCR-extracted, official-source-checked, human-reviewed, user-confirmed and
  agency-confirmed; there is no blanket "Verified" badge.
- No government submission. Approval only prepares a user-controlled
  handoff; `APPROVED`, `USER_REPORTED_SUBMITTED`, `USER_REPORTED_RESOLVED` stay
  distinct.

## Architecture (summary)

One modular monolith. Layers:

- `src/domain` — taxonomy (21 categories across 3 domains), schemas, case state.
- `src/knowledge` — versioned registries: legal sources (only records actually
  opened can be display-eligible; unverified records are never shown as
  applicable), authorities, food additive reference table.
- `src/agent` — deterministic emergency preflight (runs before any planner,
  model or perception call), tool registry with server-side validation,
  loop detection, step budget, retries/timeouts, pause/resume, approval
  checkpoints with payload hashing, draft claim verification.
- `src/ai` — optional Gemini planner/perception adapters, fixture perception,
  deterministic classifier (runtime parity with the exported sklearn model),
  food label parser with confirmation flow for unreadable codes.
- `src/server` — HTTP layer, session/auth (guest cookie + Better Auth),
  RBAC page auth, CSRF/origin checks, rate limits, uploads, signed evidence
  links, email transport/outbox, review queue, OTP mock, PostgreSQL/memory
  store ports.
- `src/eval` — harnesses and benchmarks: emergency gate (recall must be 1.0),
  FoodSafe fixtures (no false safe/unsafe wording), legal registry checks,
  agent safety invariants (13 scenarios / 51 property checks).

Two planners exist behind one port: the deterministic local policy (always
available) and the optional Gemini planner. The agent never claims an LLM
chose a step unless the Gemini planner actually did.

## Evaluation evidence

- `artifacts/evaluation/classification_metrics.json` — real TF-IDF +
  logistic-regression metrics (accuracy, macro precision/recall/F1, ECE,
  per-class table, confusion matrix, reliability bins, failed predictions,
  OOD slice, thresholds).
- `artifacts/evaluation/benchmark_report.json` — combined report of the
  emergency gate (22/22 emergency phrases, recall 1.0, zero false
  negatives/positives), FoodSafe fixtures (11 fixtures, all 4 gates pass),
  legal verification (13/13 checks), and agent safety (13/13 scenarios,
  51 checks).
- `artifacts/evaluation/model_history.json` — recorded model version per run
  with drift delta.

Measured bootstrap metrics: test accuracy 0.5397, macro-F1 0.4779,
ECE 0.4216 → 0.1014 after temperature calibration, OOD macro-F1 0.627.
The dataset is synthetic (authored bootstrap corpus). The dashboard shows a
persistent "bootstrap evaluation — not real-world accuracy" notice when the
synthetic flag is true.

## Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | public (guest or account) | Glass homepage: sidebar nav, photographic hero with investigation input, category grid, right-side AI/Safety panels, active investigations |
| `/workspace` | public (guest or account) | Investigation console: intake, case list, live canvas, timeline, decision dock, inspector, profile panel |
| `/cases/[id]` | case owner only (else not-found) | Persistent investigation page (same console, deep-linkable) |
| `/demo` | public | Fictional demo scenarios (banner: "Demonstration only") |
| `/safety` | public | Women's safety companion (emergency numbers first) |
| `/evaluation` | reviewer/admin accounts | Evaluation dashboard from generated artifacts |
| `/review` | reviewer/admin accounts (or legacy token) | Human review queue for uncertain model outputs |
| `/reset-password`, `/reset-password/[token]` | public | Password reset request / completion from emailed link |
| `/api/auth/*` | Better Auth | Email/password, verification, magic link, reset, sessions |
| `/api/profile`, `/api/profile/avatar` | signed-in principal | Preferences, consents, photo |
| `/api/account/claim`, `/api/account/sessions*`, `/api/account/export`, `/api/account` | account | Claim guest cases, sessions, export, deletion |
| `/api/dev/outbox` | non-production only | Captured dev email links (console transport) |

## Repository layout

```
src/domain        schemas, taxonomy, case state
src/knowledge     legal sources, authorities, additive table, classifier model
src/agent         orchestrator, tools, registry, planners, draft/approval logic
src/ai            emergency rules, classifier runtime, food parser, perception
src/server        HTTP/auth/session, Better Auth, RBAC, signed links, email, stores
src/eval          harness + benchmarks (emergency, food, legal, agent)
src/app           App Router pages + API routes
src/components    glass design system, workspace, auth, evaluation, review, safety, demo
prisma            schema + versioned migrations
scripts           backup/restore + account verification scripts
tests             vitest suites (unit, integration, eval)
e2e               Playwright journeys (smoke, journeys, account, mobile)
ml                Python training pipeline and export scripts
artifacts         generated metrics, benchmarks, model exports
docs              architecture, model, evaluation, UI and milestone plans
```

## Limitations (recorded, not hidden)

- **Live Neon PostgreSQL: not provisioned in this environment.** No
  `DATABASE_URL`/`DIRECT_URL`/`NEON_*` Neon credentials or `neonctl` were
  available (`vercel whoami` = not logged in). Schema, migrations,
  pooled/direct URL handling, and backup/restore were verified against a local
  Docker PostgreSQL 16 instance instead. To go live on Neon: set pooled
  `DATABASE_URL` and direct `DIRECT_URL` in the hosting environment, run
  `prisma migrate deploy`, then `npm run accounts:verify <url>`.
- **No real SMTP provider.** Email verification, magic links and password
  reset were verified through the `console` development outbox
  (`EMAIL_PROVIDER=console`); set `EMAIL_PROVIDER=smtp` + `SMTP_*` for real
  delivery.
- **No SMS provider.** The phone check is a development mock
  (`SMS_PROVIDER=mock`, refused in production); raw numbers are never stored.
- **No Gemini API key.** Gemini planner/perception paths are fixture-tested
  only; local policy and fixture perception run by default.
- **No live geocoder, S3, or official complaint submission integration.**
  Evidence is stored in a private local directory with signed expiring links;
  official handoff opens a prepared channel and never submits.
- **No qualified legal, food-safety or women's-safety human reviewer.**
  Registry records remain UNVERIFIED or SOURCE_OPENED (not human-reviewed).
- **No production email deliverability/domain reputation testing.**
- The classifier is a linear TF-IDF model; real-world accuracy is not claimed.

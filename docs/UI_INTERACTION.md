# FixSolution — UI Interaction Plan

## 1. Concept

The interface is an **investigation instrument**, not a website with a chatbot. The central object is a live case that the person can watch, inspect, steer and pause. Visual language: deep ink/charcoal surfaces in dark mode, warm paper in light mode, a single signal-orange accent for agent action, teal only for checked-source states, amber for uncertainty and red reserved for emergency. Typography pairs a characterful serif display face with a precise sans and monospace metadata. No generic gradients, chat bubbles or decorative dashboard cards.

## 2. Surfaces

### `/workspace` — Investigation console
- **Signal rail (left, desktop):** brand mark, New investigation, Safety shortcut, Demo, Evaluation, theme toggle. On mobile it becomes a top bar plus a bottom sheet trigger for case memory.
- **Case memory strip:** recent cases with domain glyph, title, status pill and relative time; actions resume or delete. Cases are owned by the signed guest session.
- **Intake sheet (empty state):** one large prompt ("What went wrong?") with a domain hint line. Attachments dropzone (images/PDF), location field with consent checkbox and a "Use demo area" helper, language selector, advanced disclosure for optional display name. Separate, unchecked consent switches for AI processing, evidence storage and optional research use. No long form; only the description is required. Location and upload are requested contextually.
- **Investigation canvas (active):**
  - Objective header: title, domain glyph, status, urgency, case id; controls Pause/Resume (run in progress), Delete.
  - **Mission timeline:** vertical node graph. Each node is one actual tool call or system decision with icon, plain-language label, duration, expandable "why this step" reason, validated arguments, observation summary and provenance tag. Clicking a node syncs the inspector. Node states: running / done / needs-you / blocked / emergency. `aria-live="polite"` announces new nodes.
  - **Decision dock:** appears when the agent needs the person: clarification options, missing location, evidence confirmation, approval card (exact payload, what will be shared, Approve / Edit / Reject), reference entry, follow-up scheduling. The agent never proceeds past a decision dock without the corresponding action.
  - **Outcome panel:** recommendation, confidence explanation, next action, official channel button (opens in a new tab, labelled handoff not submission), "I submitted it" and "It was resolved" controls with provenance notes.
- **Inspector (right, desktop; tabbed drawer on mobile):** Evidence / Findings / Sources / Draft / Case log. Evidence shows preview thumbnail (owned route), extracted text with confidence highlights, missing fields and confirmation status. Sources show section, official link, last checked date, next review date, review status and caveats. Draft shows version, claim-by-claim verification and the edit workspace. Case log is the provenance-labelled event trail.

### `/demo` — Reference demo
- Explicit banner: **"Demonstration only — fictional data, simulated actions and no real government submission."** Present on the page and passed into the demo state so it cannot be mistaken for live guidance.
- Four fictional scenarios: pothole + location, alleged bribe request, packaged-food label with a misread additive code, and a women's-safety non-emergency stalking incident (with emergency notice).
- Scenario card opens the same timeline/canvas components in demo mode. The engine executes live in a sandbox; the client reveals events at a readable pace with a speed control and allows clicking any step. Where the demo asks a question (e.g., confirm INS 621), the user answers; approval is explicit; after handoff the user can simulate "mark submitted" and follow-up to see provenance. All such actions are labelled simulated.
- Each step expansion includes "Why the agent chose this" and "What would change the path".

### `/safety` — Women's Safety Companion
- Emergency panel is the first content in DOM order: **112** and **181** call actions, 112 India emergency info, official Women Helpline link, note that FixSolution does not dispatch help and calls depend on network/device. No sign-in, no form, no AI needed.
- Below: trip check-in (start, expected end, remaining time, "I reached safely", local timer), trusted-contact sharing card with off-by-default explicit opt-in, contact label, visible status and one-tap Stop. Because no outbound messaging provider is configured, activation is clearly labelled **"Simulated on this device — no message is sent"**, and browser geolocation is only requested on an explicit click.
- Incident note builder lets the user open a private workspace case or copy a factual timeline; no risk of confronting an alleged offender is suggested.
- Discreet mode reduces visual prominence only and states it does not hide the app from device monitoring.

### `/evaluation` — Evaluation dashboard
- Data completeness strip: dataset version, synthetic flag, model version, last run, environment. Capability tabs: Classification, Calibration, Emergency gate, FoodSafe, Agent safety, Legal verification. Shows per-class table, confusion matrix, reliability bins, failed predictions, OOD slice, thresholds and gates. A persistent "bootstrap evaluation — not real-world accuracy" notice when `synthetic` is true. Model history and drift delta versus previous recorded version.

### `/review` — Human review queue (token-gated API)
- Minimal reviewer console: enter reviewer token (kept in memory only), list uncertain items with model prediction/confidence, enter corrected label and note. Guidance states corrections are reviewer opinions, not automatically training truth. No raw case narrative beyond the reviewed snippet.

## 3. Interaction states and motion

- States: idle → creating → running → needs information → awaiting approval → approved/handoff → user reported submitted → follow-up → user reported resolved / closed. Every state has a distinct pill and plain-language explanation.
- Motion: 180–320 ms ease-out reveals for new timeline nodes and inspector content; pulse only on an actively running node; `prefers-reduced-motion` disables transforms and reveals instantly. No looping decorative animation.
- Loading shows real stage labels from streamed events, not a generic spinner.
- Errors: actionable inline message with retry; provider absence explained in-context ("Photo analysis is not configured here. Describe what is visible or type the label text.").

## 4. Accessibility and responsiveness

- Mobile-first: single column, sticky status bar, bottom tab switch Canvas / Evidence / Sources / Draft; touch targets ≥ 44 px.
- Landmarks (`header`, `nav`, `main`, `aside`), one `h1` per view, ordered headings, visible focus rings, keyboard-operable disclosure nodes (native buttons), labelled inputs and error associations.
- Status never conveyed by colour alone (icon + text + pill). Contrast targets WCAG AA on both themes. Theme respects saved choice then system preference.
- Language selection updates guidance templates and `lang` where feasible; English, Hindi and Marathi available; unvalidated translations are labelled as such.

## 5. Design QA checklist

- No element exists without information or an action.
- No generic "Verified" badge; every provenance label says what was checked and by whom.
- No "safe to eat", "unsafe", "FIR filed", "complaint submitted" or rescue guarantee unless backed by the specific state (and these phrases are blocked in relevant outputs).
- Emergency guidance is reachable in one click from any main surface and needs no session.
- Demo statement visible without scrolling on initial `/demo` viewport.

## 6. FixSolution 2.0 — glass system, accounts, live canvas and mobile-first shell

### 6.1 Visual language

- **Night (default) and frost (light) themes** built on semantic CSS tokens:
  midnight/charcoal glass surfaces (`--bg`, `--surface`, `--surface2`,
  `--surface3`, `--elev`), hairline borders (`--line`, `--line-strong`),
  frosted highlights, and a fixed aurora backdrop. Primary accents: signal
  accent for agent action, teal for checked/done, amber for uncertainty and
  waiting, red reserved for emergency/blocked, violet for staff areas.
- Reusable classes: `panel`, `card`, `glass-strong`, `glass-soft`, `btn`,
  `btn-primary`, `btn-ghost`, `btn-danger`, `btn-teal`, `field`, `tag`,
  `tag-teal`, `tag-amber`, `tag-violet`, `eyebrow`, `display`, `segmented`,
  `nav-item`, `skip-link`, `thin-scroll`, `canvas-grid`, `canvas-node`,
  `canvas-connector`. Motion respects `prefers-reduced-motion`.

### 6.2 Workspace shell (responsive, mobile-first)

- **Desktop (≥1024 px):** collapsible left sidebar (expanded 300 px with
  brand, New investigation, Safety, Demo, staff-only Evaluation/Review, Case
  memory list, Profile & privacy card, sign-in CTA for guests, storage/AI
  capability line) or an 80 px icon rail. Collapse state persists in
  `localStorage`.
- **Tablet/phone (<1024 px):** sticky top bar with menu button, brand,
  emergency shortcut, `ThemeToggle` and Sign in / account button. Menu opens a
  left drawer (same sidebar) with a backdrop; a fixed bottom nav offers Cases
  (opens drawer), New, Safety 112 and Account/Sign in. Safe-area inset is
  respected.
- **Top bar:** breadcrumb "Workspace / <case title>", emergency 112 link
  (always one click), theme toggle, account chip (`Profile & privacy: <name>`)
  or Sign in button.
- **Account & auth:** `AuthPanel` modal provides sign in, create account
  (display name, email, password ≥10 chars), passwordless magic link for
  existing accounts and password reset request. In development the console
  email outbox exposes captured links inside the modal ("Show development
  outbox"). `SessionChip`/`SiteNav` reflect the live session; signing in,
  sign-out or guest claim refresh the workspace through a shared session event
  bus.

### 6.3 Live investigation canvas

- Placed between the case header and the decision dock/timeline column.
- Eight stages: Intake & consent → Classify issue → Urgency gate → Read
  evidence → Check sources → Draft & verify → Your approval → Official
  handoff. Node tones: `done` (teal), `active` (accent, running), `waiting`
  (amber, needs you), `emergency` (red), `blocked` (red), `idle` (muted).
- **Derived only from stored data:** stage state comes from persisted case
  state (`classification`, `urgency`, `evidence`, `legalMatches`,
  `authorities`, `draft`, `pendingApproval`, `approvals`, `officialChannel`)
  and recorded `AgentEvent`s. No timers, fake progress or invented steps; the
  header states "N stored events · derived from the case log only".
- Clicking a clickable node selects its latest recorded event, syncs the
  timeline highlight and switches the inspector to the matching tab.
- Evidence stage is hidden until evidence or a recorded evidence step exists.

### 6.4 Case page & evidence workspace

- Opening/creating a case rewrites the URL to `/cases/<id>`; reloading loads
  the same case. A missing or foreign case shows "This case isn’t available
  here" with an explanation that existence is never disclosed, plus actions to
  start a new investigation / open the workspace / sign in.
- Inspector Evidence cards keep the authenticated preview route and add
  **Open with signed link**: the client asks
  `POST /api/cases/<id>/evidence/<evidenceId>/link` for an HMAC-signed URL
  (5-minute TTL), then opens it in a new tab. Storage keys never reach the
  browser; expired/tampered links are refused.
- Provenance legend stays under the inspector.

### 6.5 Profile panel (account or guest)

- Header: avatar, "Account" or "Guest session", email + verification status +
  role. Tabs: **Profile**, **Privacy & consents**, **Sessions & security**
  (accounts), **Delete account / Delete data**.
- Profile: display name; profile photo upload (client-side square crop +
  JPEG re-encode, under 200 KB, EXIF stripped) and removal; email verification
  status with "Resend verification email" (dev outbox link shown when
  available); preferred language (English/Hindi/Marathi, unvalidated
  translations labelled); optional phone verification mock (code shown in the
  panel, masked number stored, raw number never persisted). Guests see an
  invitation to create an optional account.
- Privacy & consents: separate off-by-default switches for location sharing,
  data sharing, research/model improvement, notification categories, and an
  evidence retention window. Every consent change is appended to the visible
  consent history (purpose, scope, notice version, timestamp, granted or
  withdrawn). Policy and terms summaries are expandable.
- Sessions & security (accounts): active session list with current/other
  labels, "Sign out all other devices", per-session revoke / "Sign out here",
  recent security & login history (action, browser, timestamp, truncated IP
  hash), "Export my data (JSON)" download, and "Sign out on this device".
- Danger zone: account deletion requires typing the password and confirming;
  guest deletion removes the whole guest session; both state clearly that the
  action cannot be undone.
- On mobile the panel becomes a full-width sheet above the workspace.

### 6.6 RBAC gates

- `/evaluation` and `/review` render `AccessGate` for guests and non-staff
  accounts: staff-area tag, explanation of `REVIEWER_EMAILS`/`ADMIN_EMAILS`,
  current role when signed in, Sign in (opens `AuthPanel`, then
  `router.refresh()`) and Back to workspace.
- Staff accounts see the glass-styled dashboard/review queue directly using
  their session cookie; the legacy reviewer-token unlock form remains only for
  token-only deployments.

### 6.7 2.0 QA checklist

- 390 px viewport: workspace, drawer, bottom nav, profile sheet, auth dialog,
  gates, safety and demo pages have no horizontal page overflow.
- Every interactive icon has an accessible name; dialogs are labelled and
  close on Escape/backdrop click.
- Canvas never displays an event that is not stored; stage counts are visible.
- Phone mock UI never shows the raw number in the panel (tests assert the
  dialog does not contain `+919876543210`).
- No page uses a blanket "Verified" label; profile photo privacy, consent
  history and deletion consequences are stated before acting.

### 6.8 Design upgrade — glass material system

Design tokens (both themes): deep midnight navy (`--navy-950: #07131f`,
`--navy-900: #0b1d2b`), mint (`--mint: #75e9b4`) and teal
(`--teal-accent: #37c8b0`) accents, alongside the existing signal accent.

Three explicit glass material levels are defined in `globals.css`:

- `.glass-frosted` — translucent white glass, `backdrop-filter` 20 px,
  hairline border, fine highlight, used for sidebars, drawers and compact tiles.
- `.glass-crystal` — stronger translucency, 32 px blur, brighter edge
  highlights and layered shadows; used for top bars, dialogs, profile sheets
  and the investigation workspace.
- `.glass-spatial` — multi-layer surfaces with a soft ambient glow; used for
  large content panels and the investigation canvas region.

Micro-interactions (background/border/shadow/transform transitions of 240 ms)
apply to `.panel`, `.card`, `.btn`, the glass level classes, inputs/selects
and nav items; `prefers-reduced-motion` is respected. Existing surfaces were
moved onto the new classes: the workspace sidebar uses
`.glass-frosted`, the top bar uses `.glass-crystal`, and the auth/profile
dialogs use `.glass-crystal`.

Reusable presentational components live in
`src/components/ui/Glass.tsx`: `GlassPanel`, `GlassButton`, `GlassInput`,
`GlassDialog`, `GlassBottomSheet`, `CrystalCard`, `GlassCategoryCard`,
`GlassInvestigationNode`, `GlassSidebar`, `GlassTopbar`. Parents own state,
data and event handlers; components are drop-in wrappers over the CSS
classes.

Known limits: the reference screenshot was not available in this environment,
so the hero photography and the inline microphone/attachment/location controls
from the written brief could not be reproduced; no fake data or simulated
agent events were added.

In-page view switching: the home sidebar items for Home, New Investigation,
My Investigations, Training & Validation, FoodSafe, Women's Safety,
Help & Guidance and Profile & Privacy link to `/?view=<view>` (`home`,
`workspace`, `demo`, `safety`) so the home page stays the only page; the
matching view content (home sections, workspace console, demo and safety
apps) is rendered inside the home shell. `src/app/page.tsx` parses the
`view` search parameter and passes it to `HomeShell`. AI Evaluation and
Review Queue remain links to `/evaluation` and `/review` because those
pages are server-gated with server-only evaluation artifacts.


### 6.9 Home page (glass homepage)

`/` now renders the home shell instead of redirecting to `/workspace`. The
home is built from `src/components/home/*`:

- `HomeSidebar` — floating frosted-glass sidebar (~255 px) with the
  Workspace / Insights / Support groups (Home, New Investigation, My
  Investigations, FoodSafe, Women's Safety; AI Evaluation, Training &
  Validation, Review Queue; Help & Guidance, Profile & Privacy), a compact
  privacy note, and a bottom profile block (avatar, display name, account
  verification status, sign out).
- `HomeTopbar` — floating glass top bar with a manual location selector
  (no GPS request), language selector (English/Hindi/Marathi), notification
  button (shows "No new notifications.") and the account avatar/profile
  menu.
- `HomeHero` — full-width photographic hero (`public/images/hero-mumbai.jpg`,
  a real Wikimedia Commons photo) with a dark navy gradient overlay, the
  spec label, heading "How can we help you today?", the spec description,
  and a crystal-glass investigation input (problem description, image
  attachment, document upload, voice input when the browser supports
  SpeechRecognition, location-off-by-default note, mint Continue that switches to the in-home workspace view
  (`/?view=workspace`).
  Below the input: "You're in control. Review and approve every external
  action." and a floating Mumbai location badge.
- `HomeRightPanels` — FixSolution AI panel (online status derived from the
  real session capabilities, so it reports "Offline (AI features
  unavailable)" when Gemini is not configured), Safety First panel
  (explicit that FixSolution is not an emergency service; 112 emergency
  number; women's safety guidance; link to `/safety`), and a small
  photographic civic-help panel (`public/images/home-civic.jpg`).
- `CategoryGrid` — "How can we help?" with the eight quick-access category
  tiles and an "All categories" link.
- `ActiveInvestigations` — "Your active investigations" with the real
  count from the case list and case cards (title, category, created date,
  status, Continue link to the persistent `/cases/<id>` URL).

Image and document controls only record the selected file names in the
hero input; nothing is uploaded or persisted by the home. No reference
screenshot was available, so the layout follows the written brief.

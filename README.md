# GRIT

**Health advice, proven on you.**

A calm, voice-first health assistant that speaks **English + 10 Indian languages**, brings every watch and lab report into one memory you own, runs simple **2-week tests on your own habits**, and shares a clean, view-only summary with your doctor or AI — while keeping your private journal locked.


---

## Why GRIT? (New Year Resolution Fit)

Most people quit New Year health resolutions by Week 3 for two reasons:
1. **Generic advice doesn't fit real life** — apps give conflicting opaque scores and treat everyone's body the same.
2. **Logging feels like a chore** — 10-tab form apps drain attention until you stop opening them.

**GRIT takes the opposite approach:**
- **Open to 1 calm screen:** A breathing audio-reactive voice orb, a 1-sentence brief, and 3 quiet cards (`Today`, `Active Test`, `What Works`).
- **Speak naturally, no forms:** Talk in English or any of 10 Indian languages to log meals, tea/coffee, sleep, workouts, mood, or daily body-test check-ins.
- **Test instead of guess:** Run simple 2-week tests (*"no tea after 2 PM"*, *"3-hour dinner cutoff"*, *"15-min morning sunlight"*) backed by **deterministic Bayesian math** in TypeScript — not LLM guesses.
- **Own & share safely:** Bring history from Apple Health, Garmin, Oura, WHOOP, Health Connect, or lab results, and share a view-only bilingual summary with a doctor or AI agent via a scoped **read-only MCP server**.

---

## 60-Second Judge Walkthrough

1. Open the app → sign up with any email (local or hosted).
2. Go to **Playbook** (`/biology`) → click **Try Sample Data** to populate 18 days of wearable sleep/HRV/steps, 6 lab markers, 1 completed proven habit, and 1 active 2-week body test.
3. Return to **Home** (`/`) → tap the **Audio-Reactive Orb** (or **Listen**) and speak in Hindi, Tamil, Hinglish, or English:
   - *"Aaj shaam 5 baje chai pi, stress high tha — mark today's caffeine test."*
   - Tap **Confirm** on the action card and watch the brief pulse with live sync feedback.
4. Open **Playbook → What Works for You** → pick any Indian language, click **Translate**, then hit **Listen** to hear the spoken verdict.
5. Toggle **`Math & Dev`** (top right of Playbook) → reveals Bayesian priors, numeric 90% credible intervals, and opens the **Share Safely** preview for `get_clinical_brief` (read-only MCP JSON, `journalIncluded: false`).

---

## How It Works (5-Layer Architecture)

```mermaid
flowchart TD
    A["Voice (10 Indian Languages + en-IN) · Wearables · Lab Results"] --> B["Open Health Memory (PGlite / Supabase + RLS + JSON Export)"]
    B --> C["Deterministic Bayesian 2-Week Body Tests (TypeScript Math)"]
    C --> D["What Works for You (Canonical EN + Translated Native + Spoken)"]
    D --> E["Read-Only Scoped MCP Server (/api/mcp) -> Any AI, Coach, or Doctor"]
```

- **Human front, deep tech back:** Everyday users only see *"2-Week Body Tests"*, *"What Works for You"*, and *"Share Safely"*. Flipping **`Math & Dev`** reveals the statistical engine and MCP developer tooling.

---

## Sarvam AI Stack (4 Products, Deep Integration)

Every Sarvam product has a structural job across GRIT — not a shallow wrapper:

| Sarvam Product | Default Model | Where It Runs |
| :--- | :--- | :--- |
| **Speech-to-Text (Saaras)** | `saaras:v4` | `POST /api/voice/transcribe` — transcribes natural speech and codemix (Hinglish / regional languages) including real-world confounders like late meals or stress. |
| **Conversational LLM (Sarvam 105B)** | `sarvam-105b-conversations` | `POST /api/voice/chat` (voice agent controlling logs + body-test check-ins/start/complete), `POST /api/ai/parse-log`, `POST /api/trials/propose` (suggests the next 2-week test), `POST /api/trials/[id]/complete` (narrates already-computed Bayesian posteriors without altering numbers), `POST /api/insights/ask`, and `POST /api/insights/reports`. |
| **Text-to-Speech (Bulbul)** | `bulbul:v4-flash` | `POST /api/voice/speak` — streams spoken voice replies, Daily Brief playback, and audio verdicts for completed body tests (drives the live Web Audio `AnalyserNode` orb). |
| **Translate (Sarvam Translate)** | `sarvam-translate:v1` | `POST /api/trials/[id]/translate`, `POST /api/insights/translate`, and `get_clinical_brief` inside `POST /api/mcp` — translates verdicts, weekly reports, and doctor briefs bidirectionally between English and 10 Indian languages. |

*(Optional Google Gemini via `@google/genai` is used only for food-photo estimation and as a fallback if Sarvam is unreachable.)*

---

## Supported Indian Languages (10 + English)

Available across the **Voice Assistant**, **Daily Brief**, **Playbook verdicts**, **Weekly Reports**, and **Bilingual Doctor Briefs (MCP)**:

| Language | Native Script | BCP-47 Code |
| :--- | :--- | :--- |
| Hindi | हिन्दी | `hi-IN` |
| Bengali | বাংলা | `bn-IN` |
| Tamil | தமிழ் | `ta-IN` |
| Telugu | తెలుగు | `te-IN` |
| Kannada | ಕನ್ನಡ | `kn-IN` |
| Marathi | मराठी | `mr-IN` |
| Gujarati | ગુજરાતી | `gu-IN` |
| Punjabi | ਪੰਜਾਬੀ | `pa-IN` |
| Malayalam | മലയാളം | `ml-IN` |
| Odia | ଓଡ଼ିଆ | `od-IN` |
| English (India) | English | `en-IN` |

---

## Core Features

- **Calm 1-Screen Home (`/`)** — Centered Web Audio-reactive orb (reacts to both mic amplitude and Bulbul TTS output), blur-to-crisp Daily Brief, chime mute toggle, 3 quiet cards, and a collapsible **`View full day ↓`** log view.
- **Playbook (`/biology`)** — Sliding pill tabs with progressive disclosure:
  - **What Works for You:** Verified outcomes with visual range bars, bidirectional Sarvam Translate, and Bulbul spoken playback.
  - **2-Week Body Tests:** 1-tap `Did it` / `Skipped` check-ins, tactile dot matrix, hidden `+ add note` confounder pills, `+ Start new test` protocol library, and **Suggest Next Test** (Sarvam 105B).
  - **Your Health Memory:** CSV/JSON importer for **Apple Health, Garmin, Oura, WHOOP, Health Connect, GRIT Backup**, and **Lab Biomarkers** (with auto reference-range flags) + 1-click full JSON export.
  - **Share Safely:** Scoped, revocable, SHA-256 hashed read-only tokens for **`POST /api/mcp`** (JSON-RPC 2.0) with live in-app preview.
- **Minimal Navigation + Deep Drilldowns** — Primary sidebar shows just **Home**, **Playbook**, and **Settings**, with **`All logs ▸`** collapsing `Sleep`, `Nutrition`, `Activity`, `Mind`, `Recovery`, `Habits`, and `Insights`.
- **Voice-Controlled OS** — Floating voice assistant (auto-hidden on `/` to avoid duplicate orbs) supports logging water/tea/coffee, meals, sleep, activity, mood, energy, stress, habits, **and** body-test check-ins, starts, and completions — with 1-tap confirmation and beam-highlight sync feedback.
- **Thoughtful Motion (Zero Heavy Libs)** — Real `AnalyserNode` audio-reactive orb, specular cursor-tracking borders, `tabular-nums` roll-up counters, sliding pill tabs, tactile dot-matrix pops, optional muted Web Audio micro-chimes, and full `prefers-reduced-motion` support.

---

## Read-Only MCP Server (`/api/mcp`)

GRIT exposes a read-only JSON-RPC 2.0 MCP endpoint (`initialize`, `ping`, `tools/list`, `tools/call`, plus `GET /api/mcp` metadata) authenticated via revocable `Authorization: Bearer grit_mcp_...` tokens:

| Tool | Purpose |
| :--- | :--- |
| `get_verified_biology_ledger` | Completed 2-week tests with deterministic posterior mean, 90% CI, probability of benefit, sample counts, and optional native-language summaries. |
| `get_active_trials` | Active tests, adherence counts, confounders, and provisional estimates. |
| `get_vault_summary` | Compressed multi-day trends, top correlations, and latest biomarkers (strictly filtered by privacy toggles + token scopes). |
| `get_clinical_brief` | Concise doctor-ready brief with flagged lab markers and optional Sarvam Translate bilingual summary. |

---

## Tech Stack

| Area | Technology |
| :--- | :--- |
| Framework | Next.js 15 App Router |
| UI & Motion | React 19, TypeScript, Tailwind CSS, Recharts, Web Audio API |
| Local Database | PGlite (embedded PostgreSQL in `.grit-data/pgdata`) |
| Production Database | Supabase / PostgreSQL with Row-Level Security |
| Authentication | Supabase Auth or signed local HTTP-only sessions |
| AI Stack | **Sarvam AI** (`saaras:v4`, `sarvam-105b-conversations`, `bulbul:v4-flash`, `sarvam-translate:v1`) |
| Optional Vision Fallback | Google Gemini (`@google/genai`) |
| Validation & Testing | Zod, Vitest (6 test files, 36 tests) |

---

## Local Setup

### Requirements
- Node.js 20+ and npm 10+
- A **Sarvam AI API key** (`SARVAM_API_KEY`)

### 1. Install dependencies

```powershell
npm install
```

### 2. Configure environment variables

```powershell
Copy-Item .env.example .env.local
```

For zero-config local PostgreSQL (PGlite):

```dotenv
GRIT_FORCE_LOCAL_PG=true
GRIT_SESSION_SECRET=replace-with-a-long-random-secret

# Sarvam AI (voice, reasoning, translation, spoken playback)
SARVAM_API_KEY=your-sarvam-api-key
SARVAM_LLM_MODEL=sarvam-105b-conversations
SARVAM_STT_MODEL=saaras:v4
SARVAM_TTS_MODEL=bulbul:v4-flash
SARVAM_TTS_SPEAKER=shubh_enhi_ads
SARVAM_TRANSLATE_MODEL=sarvam-translate:v1
```

> Never commit `.env`, `.env.local`, or API keys. All AI calls execute strictly on server routes.

### 3. Run the app

```powershell
npm run dev
```

Open `http://localhost:3000`, create an account, visit **Playbook**, and click **Try Sample Data**.

---

## Database Modes & Migrations

GRIT chooses storage in this order:
1. **Supabase** — when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set.
2. **Direct PostgreSQL** — when `DATABASE_URL` is set.
3. **PGlite** — embedded local PostgreSQL otherwise (or when `GRIT_FORCE_LOCAL_PG=true`; schema auto-applies on startup).

For **Supabase**, run all 4 migrations in order in the SQL editor:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_policies.sql`
3. `supabase/migrations/0003_biology_vault_mcp.sql`
4. `supabase/migrations/0004_rls_biology_vault_mcp.sql`

For **direct PostgreSQL**, run:

```powershell
node scripts/migrate.mjs
```

---

## Deployment (Vercel)

1. Push to GitHub and import into Vercel.
2. Configure environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` *(required for `/api/mcp` hashed Bearer token lookup in Supabase mode)*
   - `GRIT_SESSION_SECRET`
   - `SARVAM_API_KEY`, `SARVAM_LLM_MODEL`, `SARVAM_STT_MODEL`, `SARVAM_TTS_MODEL`, `SARVAM_TTS_SPEAKER`, `SARVAM_TRANSLATE_MODEL`
   - Optional: `GEMINI_API_KEY`, `GEMINI_MODEL`
3. Deploy and verify `GET /api/health` returns `"ok": true` and `"sarvamConfigured": true`.

---

## Verification

```powershell
npm run typecheck   # TypeScript strict check (0 errors)
npm test            # Vitest suite (6 files, 36 tests)
npm run build       # Next.js production build (43 routes)
```

---

## Privacy & Safety Guarantees

- **Strict isolation:** Row-level security policies isolate every user's data in Supabase.
- **Locked by default:** Journal entries and body metrics are excluded from AI prompts and MCP tools unless explicitly opted in from both user settings and token scopes.
- **No LLM math or diagnosis:** All correlations and Bayesian N-of-1 posteriors run deterministically in TypeScript (`src/lib/analytics/`). Observations are framed as personal evidence — never medical diagnosis or causation.
- **Portable ownership:** Full JSON export (`grit-open-vault/1.0`) and account deletion are available anytime in Settings.
- **Red-flag escalation:** Urgent symptoms (e.g., chest pain, severe breathing trouble, fainting) bypass coaching and direct users to seek immediate medical care.

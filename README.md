# GRIT

**Personal fitness & health habit OS, powered by voice in 10 Indian languages.**

GRIT helps you build lasting fitness and wellbeing habits by removing logging friction. Speak in **English or any of 10 Indian languages** to log workouts, Indian meals, hydration, sleep, mood, or habit check-ins — then review cross-metric correlations and **listen to translated weekly insight reports** spoken back to you in your native language.

> **Live Link:** `https://your-deployment-url.vercel.app` *(update with your live Vercel URL before final submission)*  
> **Demo Video:** `https://your-demo-video-link` *(update with your 60–90s demo video before final submission)*

---

## Sarvam AI Stack (4 Products, Deep Integration)

Sarvam AI is at the core of GRIT's voice, parsing, coaching, and multilingual insight loop:

| Sarvam Product | Default Model | Where It Runs in GRIT |
| :--- | :--- | :--- |
| **Speech-to-Text (Saaras)** | `saaras:v4` | `POST /api/voice/transcribe` — transcribes voice logs and questions in `codemix` (Hinglish/English) or native Indian scripts. |
| **Conversational LLM (Sarvam 105B)** | `sarvam-105b-conversations` | `POST /api/voice/chat` (fitness coach + 1-tap action cards including habit check-ins), `POST /api/ai/parse-log` (natural-language meal/workout/sleep logging), `POST /api/insights/ask` (data-grounded Q&A), and `POST /api/insights/reports` (weekly fitness narrative synthesis). |
| **Text-to-Speech (Bulbul)** | `bulbul:v4-flash` | `POST /api/voice/speak` — streams spoken voice replies and lets users listen to GRIT Intelligence answers and weekly reports. |
| **Translate (Sarvam Translate)** | `sarvam-translate:v1` | `POST /api/insights/translate` — translates generated Weekly Personal Reports into the user's selected Indian language. |

*(Optional Google Gemini is retained only for food-photo vision estimation and as a fallback if Sarvam is unreachable.)*

---

## Supported Indian Languages (10 + English)

Available across the **GRIT Voice Agent** (STT, LLM, TTS + localized sample prompts) and **Insights** (multilingual Q&A, Translate Report, and Listen):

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

- **Personal GRIT Agent** — A skippable setup captures focus, coaching style, units, regional date/number format, week start, timezone, reminder preference, and voice/insight language. The home briefing is grounded in the day's recorded data; voice actions still require confirmation.
- **GRIT Voice Agent** — Floating multilingual voice drawer (mic orb + text input). Speak a workout, Indian meal, water log, sleep record, or habit completion in any supported language and confirm with one tap.
- **Fitness & Recovery Habits** — One-click starter habits (`Gym / Strength session`, `8,000+ daily steps`, `2.5 L hydration`, `Hit daily protein target`, `7h+ sleep window`), streaks, 7-day checklists, and 30-day completion heatmaps.
- **Activity & Movement** — Track gym sessions, strength training, runs, walks, yoga, duration, distance, steps, and intensity.
- **Sleep & Recovery** — Record bedtime, wake time, duration, quality, freshness, disturbances, and body metrics.
- **Nutrition & Hydration** — Track meals, macros, water, and caffeine (with optional Gemini food-photo estimation).
- **Mind & Private Journal** — Capture mood, energy, stress, and journal reflections (excluded from AI prompts unless explicitly enabled in Settings).
- **Insights & Multilingual Weekly Reports** — Cross-metric correlations (requires ≥ 5 paired days; observational only), Sarvam-powered Q&A, weekly narrative reports, **Translate to any of the 10 Indian languages**, and **Listen via Bulbul TTS**.
- **Installable PWA** — Web manifest and service worker (plus Android TWA support in `ANDROID_TWA.md`).

---

## Technology

| Area | Technology |
| :--- | :--- |
| Framework | Next.js 15 App Router |
| UI | React 19, TypeScript, Tailwind CSS |
| Charts | Recharts |
| Local database | PGlite (embedded PostgreSQL in `.grit-data/pgdata`) |
| Production database | Supabase / PostgreSQL with RLS |
| Authentication | Supabase Auth or signed local HTTP-only sessions |
| Primary AI | **Sarvam AI** (`saaras:v4`, `sarvam-105b-conversations`, `bulbul:v4-flash`, `sarvam-translate:v1`) |
| Optional Vision Fallback | Google Gemini via `@google/genai` |
| Validation & Testing | Zod, Vitest |

---

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- A **Sarvam AI API key** (`SARVAM_API_KEY`) for voice, coaching, natural-language parsing, and translation
- Optional: Supabase project (for hosted production mode) and Google Gemini key (for food-photo estimation)

---

## Local Setup

### 1. Install dependencies

```powershell
npm install
```

### 2. Configure environment variables

Copy the example file:

```powershell
Copy-Item .env.example .env.local
```

For zero-config local PostgreSQL (PGlite), set:

```dotenv
GRIT_FORCE_LOCAL_PG=true
GRIT_SESSION_SECRET=replace-with-a-long-random-secret

# Required for Sarvam AI voice, coaching, parsing & translation
SARVAM_API_KEY=your-sarvam-api-key
SARVAM_LLM_MODEL=sarvam-105b-conversations
SARVAM_STT_MODEL=saaras:v4
SARVAM_TTS_MODEL=bulbul:v4-flash
SARVAM_TTS_SPEAKER=shubh_enhi_ads
SARVAM_TRANSLATE_MODEL=sarvam-translate:v1
```

> Never commit `.env`, `.env.local`, or API keys. Keep all AI keys server-side only (never prefix with `NEXT_PUBLIC_`).

### 3. Run the app

```powershell
npm run dev
```

Open `http://localhost:3000`, create an account, and:
1. Go to **Habits** and click any of the **Suggested Habits** to get started quickly.
2. Click the floating **mic orb** (bottom right), pick any of the **10 Indian languages**, and tap a sample prompt or speak!
3. Visit **Insights**, generate a **Weekly Personal Report**, translate it with **Sarvam Translate**, and press **Listen** for **Bulbul** playback.

---

## Database Modes

GRIT selects storage in this order:
1. **Supabase** — when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set.
2. **Direct PostgreSQL** — when `DATABASE_URL` is set.
3. **PGlite** — embedded local PostgreSQL otherwise (or when `GRIT_FORCE_LOCAL_PG=true`).

For Supabase setup, run migrations `0001` through `0005` in order from `supabase/migrations/` in the SQL editor. For direct PostgreSQL, run `node scripts/migrate.mjs`.

---

## Verification Commands

```powershell
npm run typecheck
npm test
npm run build
```

Health check endpoint: `GET /api/health` (reports database connectivity, `sarvamConfigured`, and `geminiConfigured`).

---

## Deployment (Vercel)

1. Push to GitHub and import into Vercel.
2. Set environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (or `DATABASE_URL`)
   - `GRIT_SESSION_SECRET`
   - `SARVAM_API_KEY`, `SARVAM_LLM_MODEL`, `SARVAM_STT_MODEL`, `SARVAM_TTS_MODEL`, `SARVAM_TTS_SPEAKER`, `SARVAM_TRANSLATE_MODEL`
   - Optional: `GEMINI_API_KEY`, `GEMINI_MODEL`
3. Deploy and verify `https://your-app.vercel.app/api/health` returns `"ok": true` and `"sarvamConfigured": true`.

---

## Privacy & Safety Notes

- All AI calls run strictly on server routes; API keys are never sent to the browser.
- Supabase tables use owner checks and row-level security policies.
- Journal entries and body metrics are excluded from AI prompts unless opted in from Settings.
- Nutrition and natural-language parses are estimates that require user confirmation before saving.
- Correlations require at least 5 paired observations and are never presented as medical diagnosis or causation.

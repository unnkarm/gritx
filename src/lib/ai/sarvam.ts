import { z } from "zod";
import { SUPPORTED_SARVAM_LANG_CODES } from "@/lib/ai/sarvam-languages";
import type { ParsedNaturalLog } from "@/lib/ai/gemini";
import type { WeeklyReportRecord, WeeklyReportSnapshot } from "@/types/grit";

const SARVAM_BASE_URL = "https://api.sarvam.ai";

export const DEFAULT_SARVAM_LLM_MODEL = "sarvam-105b-conversations";
export const DEFAULT_SARVAM_STT_MODEL = "saaras:v4";
export const DEFAULT_SARVAM_TTS_MODEL = "bulbul:v4-flash";
export const DEFAULT_SARVAM_TTS_SPEAKER = "shubh_enhi_ads";
export const DEFAULT_SARVAM_TRANSLATE_MODEL = "sarvam-translate:v1";

export function getSarvamConfig() {
  return {
    apiKey: process.env.SARVAM_API_KEY?.trim() || "",
    llmModel: process.env.SARVAM_LLM_MODEL?.trim() || DEFAULT_SARVAM_LLM_MODEL,
    sttModel: process.env.SARVAM_STT_MODEL?.trim() || DEFAULT_SARVAM_STT_MODEL,
    ttsModel: process.env.SARVAM_TTS_MODEL?.trim() || DEFAULT_SARVAM_TTS_MODEL,
    ttsSpeaker: process.env.SARVAM_TTS_SPEAKER?.trim() || DEFAULT_SARVAM_TTS_SPEAKER,
    translateModel:
      process.env.SARVAM_TRANSLATE_MODEL?.trim() || DEFAULT_SARVAM_TRANSLATE_MODEL,
  };
}

export function isSarvamConfigured(): boolean {
  return Boolean(process.env.SARVAM_API_KEY?.trim());
}

export function normalizeSarvamLanguage(code?: string | null): string {
  if (code && SUPPORTED_SARVAM_LANG_CODES.has(code)) return code;
  return "en-IN";
}

function assertApiKey(): string {
  const { apiKey } = getSarvamConfig();
  if (!apiKey) {
    throw new Error(
      "SARVAM_API_KEY is not configured on the server. Add it to your environment variables to enable the GRIT Voice Agent."
    );
  }
  return apiKey;
}

const voiceActionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("water"),
    summary: z.string(),
    data: z.object({
      log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      amount_ml: z.number().positive().max(10000),
      beverage_type: z.enum(["water", "tea", "coffee", "electrolytes", "other"]).default("water"),
      caffeine_mg: z.number().min(0).max(2000).default(0),
    }),
  }),
  z.object({
    kind: z.literal("sleep"),
    summary: z.string(),
    data: z.object({
      record_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      bedtime: z.string().min(10),
      wake_time: z.string().min(10),
      sleep_quality: z.number().int().min(1).max(10).nullable().optional(),
      notes: z.string().max(2000).nullable().optional(),
    }),
  }),
  z.object({
    kind: z.literal("activity"),
    summary: z.string(),
    data: z.object({
      activity_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      activity_type: z.enum([
        "walking",
        "running",
        "cycling",
        "gym",
        "strength_training",
        "yoga",
        "swimming",
        "sports",
        "other",
      ]),
      title: z.string().max(200).nullable().optional(),
      duration_minutes: z.number().int().min(0).max(1440),
      distance_km: z.number().min(0).max(1000).nullable().optional(),
      steps: z.number().int().min(0).max(200000).nullable().optional(),
      intensity: z.enum(["low", "moderate", "vigorous", "max"]).default("moderate"),
      notes: z.string().max(2000).nullable().optional(),
    }),
  }),
  z.object({
    kind: z.literal("meal"),
    summary: z.string(),
    data: z.object({
      meal_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      category: z.enum(["breakfast", "lunch", "dinner", "snacks", "other"]),
      title: z.string().max(200).nullable().optional(),
      items: z
        .array(
          z.object({
            name: z.string().min(1).max(200),
            quantity: z.number().positive(),
            unit: z.string().min(1).max(40).default("serving"),
            calories: z.number().min(0).max(20000),
            protein_g: z.number().min(0).max(2000).default(0),
            carbs_g: z.number().min(0).max(2000).default(0),
            fat_g: z.number().min(0).max(2000).default(0),
            fibre_g: z.number().min(0).max(1000).nullable().optional(),
            caffeine_mg: z.number().min(0).max(5000).nullable().optional(),
            confidence: z.enum(["high", "medium", "low"]).default("medium"),
          })
        )
        .min(1),
    }),
  }),
  z.object({
    kind: z.literal("mood"),
    summary: z.string(),
    data: z.object({
      log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      mood_label: z.enum([
        "happy",
        "calm",
        "neutral",
        "anxious",
        "stressed",
        "sad",
        "frustrated",
        "motivated",
        "tired",
        "other",
      ]),
      intensity: z.number().int().min(1).max(10),
      notes: z.string().max(2000).nullable().optional(),
    }),
  }),
  z.object({
    kind: z.literal("energy"),
    summary: z.string(),
    data: z.object({
      log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      level: z.number().int().min(1).max(10),
      notes: z.string().max(1000).nullable().optional(),
    }),
  }),
  z.object({
    kind: z.literal("stress"),
    summary: z.string(),
    data: z.object({
      log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      level: z.number().int().min(1).max(10),
      explanation: z.string().max(2000).nullable().optional(),
    }),
  }),
  z.object({
    kind: z.literal("habit"),
    summary: z.string(),
    data: z.object({
      habit_id: z.string().min(1),
      habit_name: z.string().min(1).max(120),
      completed_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      status: z.enum(["completed", "skipped", "clear"]).default("completed"),
    }),
  }),
  z.object({
    kind: z.literal("trial_checkin"),
    summary: z.string(),
    data: z.object({
      trial_id: z.string().min(1),
      trial_title: z.string().min(1).max(140),
      checkin_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      adhered: z.boolean(),
      confounders: z.array(z.string().max(40)).max(6).default([]),
      notes: z.string().max(500).nullable().optional(),
    }),
  }),
  z.object({
    kind: z.literal("start_trial"),
    summary: z.string(),
    data: z.object({
      protocol_key: z.string().min(1).max(80).default("custom"),
      title: z.string().min(2).max(140),
      hypothesis: z.string().min(4).max(400),
      intervention_label: z.string().min(2).max(120),
      outcome_metric: z.enum([
        "sleep_quality",
        "sleep_latency_minutes",
        "sleep_duration_minutes",
        "morning_freshness",
        "energy_level",
        "stress_level",
        "mood_intensity",
        "readiness",
        "hrv",
        "resting_heart_rate",
      ]),
      outcome_unit: z.string().max(24).default("pts"),
      higher_is_better: z.boolean().default(true),
      lag_days: z.number().int().min(0).max(3).default(0),
      start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      target_days: z.number().int().min(5).max(90).default(14),
      prior_mean: z.number().finite().default(0),
      prior_sd: z.number().finite().positive().default(1),
      min_samples: z.number().int().min(4).max(60).default(6),
      confounder_tags: z.array(z.string().max(40)).max(6).default([]),
    }),
  }),
  z.object({
    kind: z.literal("complete_trial"),
    summary: z.string(),
    data: z.object({
      trial_id: z.string().min(1),
      trial_title: z.string().min(1).max(140),
    }),
  }),
]);

export type VoiceAction = z.infer<typeof voiceActionSchema>;

export interface VoiceAgentTurnResult {
  reply: string;
  action: VoiceAction | null;
  modelUsed: string;
}

export interface SarvamChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** Extract the first valid JSON object from an LLM completion, handling markdown fences. */
export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const unfenced = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const tryParseObject = (candidate: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(candidate);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  };

  let obj = tryParseObject(unfenced);
  if (!obj) {
    const start = unfenced.indexOf("{");
    const end = unfenced.lastIndexOf("}");
    if (start !== -1 && end > start) {
      obj = tryParseObject(unfenced.slice(start, end + 1));
    }
  }
  return obj;
}

/** Parse structured JSON returned by sarvam-105b-conversations safely with plain-text fallback. */
export function parseVoiceAgentResponse(raw: string): { reply: string; action: VoiceAction | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { reply: "I did not catch a response. Please try again.", action: null };
  }

  const obj = extractJsonObject(trimmed);
  if (!obj) {
    return { reply: trimmed.replace(/\s+/g, " ").slice(0, 600), action: null };
  }

  const reply =
    typeof obj.reply === "string" && obj.reply.trim()
      ? obj.reply.trim()
      : "Ready whenever you are.";

  let action: VoiceAction | null = null;
  if (obj.action && typeof obj.action === "object") {
    const validated = voiceActionSchema.safeParse(obj.action);
    if (validated.success) {
      action = validated.data;
    }
  }

  return { reply, action };
}

/**
 * Strip codec parameters (e.g. "audio/webm;codecs=opus" -> "audio/webm")
 * and guarantee a matching extension so Sarvam STT accepts recordings from every browser.
 */
export function normalizeAudioMime(rawType?: string | null, rawName?: string | null): {
  mimeType: string;
  extension: string;
} {
  const base = (rawType ?? "").split(";")[0].trim().toLowerCase();
  const lowerName = (rawName ?? "").toLowerCase();

  if (base === "audio/wav" || base === "audio/wave" || base === "audio/x-wav" || lowerName.endsWith(".wav")) {
    return { mimeType: "audio/wav", extension: "wav" };
  }
  if (base === "audio/mp4" || base === "audio/m4a" || base === "audio/x-m4a" || base === "audio/aac" || lowerName.endsWith(".m4a") || lowerName.endsWith(".mp4")) {
    return { mimeType: "audio/mp4", extension: "m4a" };
  }
  if (base === "audio/ogg" || base === "application/ogg" || lowerName.endsWith(".ogg")) {
    return { mimeType: "audio/ogg", extension: "ogg" };
  }
  if (base === "audio/mpeg" || base === "audio/mp3" || lowerName.endsWith(".mp3")) {
    return { mimeType: "audio/mpeg", extension: "mp3" };
  }
  return { mimeType: "audio/webm", extension: "webm" };
}

export async function transcribeAudioWithSarvam(
  audio: File,
  options: { mode?: "transcribe" | "translate" | "verbatim" | "translit" | "codemix"; languageCode?: string } = {}
): Promise<{
  transcript: string;
  language_code: string | null;
  language_probability: number | null;
  modelUsed: string;
}> {
  const apiKey = assertApiKey();
  const { sttModel } = getSarvamConfig();

  const { mimeType, extension } = normalizeAudioMime(audio.type, audio.name);
  const bytes = await audio.arrayBuffer();
  const cleanBlob = new Blob([bytes], { type: mimeType });
  const filename = `recording.${extension}`;

  const form = new FormData();
  form.append("file", cleanBlob, filename);
  form.append("model", sttModel);
  form.append("mode", options.mode ?? "codemix");
  if (options.languageCode && options.languageCode !== "unknown") {
    form.append("language_code", normalizeSarvamLanguage(options.languageCode));
  }

  const res = await fetch(`${SARVAM_BASE_URL}/speech-to-text`, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
    },
    body: form,
  });

  const payload = (await res.json().catch(() => ({}))) as {
    transcript?: string;
    language_code?: string | null;
    language_probability?: number | null;
    error?: { message?: string } | string;
    message?: string;
  };

  if (!res.ok) {
    const msg =
      typeof payload.error === "object"
        ? payload.error?.message
        : payload.error || payload.message;
    throw new Error(msg || `Sarvam STT failed with status ${res.status}.`);
  }

  return {
    transcript: (payload.transcript ?? "").trim(),
    language_code: payload.language_code ?? null,
    language_probability: payload.language_probability ?? null,
    modelUsed: sttModel,
  };
}

async function callSarvamChat(params: {
  messages: SarvamChatMessage[];
  temperature?: number;
  maxTokens?: number;
  sessionId?: string;
}): Promise<{ content: string; modelUsed: string }> {
  const apiKey = assertApiKey();
  const { llmModel } = getSarvamConfig();

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  if (params.sessionId) {
    headers["x-session-affinity"] = params.sessionId;
  }

  const res = await fetch(`${SARVAM_BASE_URL}/v2/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: llmModel,
      messages: params.messages,
      temperature: params.temperature ?? 0.4,
      max_tokens: params.maxTokens ?? 450,
      stream: false,
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string } | string;
    message?: string;
  };

  if (!res.ok) {
    const msg =
      typeof payload.error === "object"
        ? payload.error?.message
        : payload.error || payload.message;
    throw new Error(msg || `Sarvam LLM failed with status ${res.status}.`);
  }

  return {
    content: payload.choices?.[0]?.message?.content ?? "",
    modelUsed: llmModel,
  };
}

export async function runSarvamVoiceAgentTurn(params: {
  message: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  compactSummary: Record<string, unknown>;
  currentDateKey: string;
  timezone: string;
  languageCode?: string;
  primaryFocus?: string;
  coachingStyle?: string;
  sessionId?: string;
}): Promise<VoiceAgentTurnResult> {
  const targetLang = normalizeSarvamLanguage(params.languageCode);
  const coachingStyles: Record<string, string> = {
    supportive: "warm and encouraging, without pressure",
    direct: "clear and concise, while remaining respectful",
    data_led: "evidence-led, citing relevant logged data and uncertainty",
  };
  const coachingStyle =
    coachingStyles[params.coachingStyle ?? "supportive"] ??
    "warm and encouraging, without pressure";

  const systemPrompt = `You are GRIT, a calm, concise personal health assistant ("JARVIS for health").
Strict rules:
- Speak naturally in 1 to 3 short sentences suitable for text-to-speech playback. No markdown, no bullet lists, no asterisks, no emojis.
- Use simple, warm everyday language — NEVER use technical jargon like "Bayesian", "posterior", "credible interval", "N-of-1", or "MCP". Say "2-week body test", "what works for you", "still learning", or "your health memory".
- Respond in the user's selected/detected language (${targetLang}). For English/Hindi/Hinglish/regional Indian languages, sound natural, calm, and idiomatic.
- Help the user stay consistent with sleep, nutrition, hydration, movement, daily habits, and their active body tests. Never shame missed days.
- The user's preferred coaching style is ${coachingStyle}. Their current focus is ${params.primaryFocus ?? "consistency"}; prioritize it only when relevant to their request and verified data.
- SAFETY: GRIT is NOT a doctor. Never diagnose or prescribe. If the user reports urgent red-flag symptoms (chest pain, trouble breathing, fainting, severe bleeding, self-harm thoughts), calmly tell them to seek professional or emergency medical care right away and return "action": null.
- Only cite numbers, habit IDs, and trial IDs present in the verified backend summary below. If data is missing or null, say so simply.
- Current local date: ${params.currentDateKey} (timezone: ${params.timezone}).

If the user clearly wants to log an entry or manage a body test, include an "action" object so the UI shows a one-tap confirmation card:
- water: { "kind": "water", "summary": "...", "data": { "log_date": "YYYY-MM-DD", "amount_ml": 250, "beverage_type": "water|tea|coffee|electrolytes|other", "caffeine_mg": 0 } }
- sleep: { "kind": "sleep", "summary": "...", "data": { "record_date": "YYYY-MM-DD", "bedtime": "ISO-8601", "wake_time": "ISO-8601", "sleep_quality": 1-10|null, "notes": null } }
- activity: { "kind": "activity", "summary": "...", "data": { "activity_date": "YYYY-MM-DD", "activity_type": "walking|running|cycling|gym|strength_training|yoga|swimming|sports|other", "title": "...", "duration_minutes": 30, "distance_km": null, "steps": null, "intensity": "low|moderate|vigorous|max", "notes": null } }
- meal: { "kind": "meal", "summary": "...", "data": { "meal_date": "YYYY-MM-DD", "category": "breakfast|lunch|dinner|snacks|other", "title": "...", "items": [{ "name": "...", "quantity": 1, "unit": "serving", "calories": 250, "protein_g": 15, "carbs_g": 20, "fat_g": 8, "confidence": "low|medium|high" }] } }
- mood: { "kind": "mood", "summary": "...", "data": { "log_date": "YYYY-MM-DD", "mood_label": "happy|calm|neutral|anxious|stressed|sad|frustrated|motivated|tired|other", "intensity": 1-10, "notes": null } }
- energy: { "kind": "energy", "summary": "...", "data": { "log_date": "YYYY-MM-DD", "level": 1-10, "notes": null } }
- stress: { "kind": "stress", "summary": "...", "data": { "log_date": "YYYY-MM-DD", "level": 1-10, "explanation": null } }
- habit: { "kind": "habit", "summary": "...", "data": { "habit_id": "<exact id from habits list>", "habit_name": "<exact name>", "completed_date": "YYYY-MM-DD", "status": "completed" } }
- trial_checkin: { "kind": "trial_checkin", "summary": "...", "data": { "trial_id": "<exact id from activeBodyTests>", "trial_title": "<exact title>", "checkin_date": "YYYY-MM-DD", "adhered": true, "confounders": ["high_stress"], "notes": null } }
- start_trial: { "kind": "start_trial", "summary": "...", "data": { "protocol_key": "caffeine_cutoff_2pm|late_meal_cutoff_3h|morning_sunlight_15m|zone2_cardio_30m|consistent_sleep_window|custom", "title": "...", "hypothesis": "...", "intervention_label": "...", "outcome_metric": "sleep_quality|sleep_latency_minutes|sleep_duration_minutes|morning_freshness|energy_level|stress_level|mood_intensity|readiness|hrv|resting_heart_rate", "outcome_unit": "pts|min|ms|bpm", "higher_is_better": true, "lag_days": 0, "start_date": "YYYY-MM-DD", "target_days": 14, "prior_mean": 0.4, "prior_sd": 0.8, "min_samples": 6, "confounder_tags": [] } }
- complete_trial: { "kind": "complete_trial", "summary": "...", "data": { "trial_id": "<exact id from activeBodyTests>", "trial_title": "<exact title>" } }

Only emit "habit", "trial_checkin", or "complete_trial" when an exact matching id exists in the summary below.
Return ONLY valid JSON with this exact shape:
{"reply":"short spoken reply","action":null}

Verified backend summary:
${JSON.stringify(params.compactSummary)}`;

  const messages: SarvamChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...params.history.slice(-8).map((m) => ({
      role: m.role,
      content: m.content.slice(0, 800),
    })),
    { role: "user", content: params.message },
  ];

  const { content, modelUsed } = await callSarvamChat({
    messages,
    temperature: 0.5,
    maxTokens: 450,
    sessionId: params.sessionId,
  });

  const parsed = parseVoiceAgentResponse(content);
  return {
    ...parsed,
    modelUsed,
  };
}

const naturalLogActionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("sleep"),
    summary: z.string(),
    data: z.object({
      record_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      bedtime: z.string().min(10),
      wake_time: z.string().min(10),
      sleep_quality: z.number().int().min(1).max(10).optional(),
      notes: z.string().max(2000).optional(),
    }),
  }),
  z.object({
    kind: z.literal("meal"),
    summary: z.string(),
    data: z.object({
      meal_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      category: z.enum(["breakfast", "lunch", "dinner", "snacks", "other"]),
      title: z.string().max(200).optional(),
      items: z
        .array(
          z.object({
            name: z.string().min(1).max(200),
            quantity: z.number().positive(),
            unit: z.string().min(1).max(40).default("serving"),
            calories: z.number().min(0).max(20000),
            protein_g: z.number().min(0).max(2000).default(0),
            carbs_g: z.number().min(0).max(2000).default(0),
            fat_g: z.number().min(0).max(2000).default(0),
            fibre_g: z.number().min(0).max(1000).optional(),
            caffeine_mg: z.number().min(0).max(5000).optional(),
            confidence: z.enum(["high", "medium", "low"]).default("medium"),
          })
        )
        .min(1),
    }),
  }),
  z.object({
    kind: z.literal("water"),
    summary: z.string(),
    data: z.object({
      log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      amount_ml: z.number().positive().max(10000),
      beverage_type: z.enum(["water", "tea", "coffee", "electrolytes", "other"]).default("water"),
      caffeine_mg: z.number().min(0).max(2000).default(0),
    }),
  }),
  z.object({
    kind: z.literal("activity"),
    summary: z.string(),
    data: z.object({
      activity_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      activity_type: z.enum([
        "walking",
        "running",
        "cycling",
        "gym",
        "strength_training",
        "yoga",
        "swimming",
        "sports",
        "other",
      ]),
      title: z.string().max(200).optional(),
      duration_minutes: z.number().int().min(0).max(1440),
      distance_km: z.number().min(0).max(1000).optional(),
      steps: z.number().int().min(0).max(200000).optional(),
      intensity: z.enum(["low", "moderate", "vigorous", "max"]).default("moderate"),
      notes: z.string().max(2000).optional(),
    }),
  }),
  z.object({
    kind: z.literal("mood"),
    summary: z.string(),
    data: z.object({
      log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      mood_label: z.enum([
        "happy",
        "calm",
        "neutral",
        "anxious",
        "stressed",
        "sad",
        "frustrated",
        "motivated",
        "tired",
        "other",
      ]),
      intensity: z.number().int().min(1).max(10),
      notes: z.string().max(2000).optional(),
    }),
  }),
]);

export function parseSarvamNaturalLogResponse(raw: string): {
  parsed: ParsedNaturalLog;
  disclaimer: string;
} {
  const obj = extractJsonObject(raw);
  if (!obj) {
    throw new Error("Sarvam did not return structured JSON for this log entry.");
  }
  const candidate = obj.parsed ?? obj;
  const validated = naturalLogActionSchema.safeParse(candidate);
  if (!validated.success) {
    throw new Error("Sarvam returned an invalid log structure. Please rephrase and try again.");
  }
  const disclaimer =
    typeof obj.disclaimer === "string" && obj.disclaimer.trim()
      ? obj.disclaimer.trim()
      : "Parsed by Sarvam AI. Review values carefully before saving.";

  return { parsed: validated.data as ParsedNaturalLog, disclaimer };
}

export async function parseNaturalLanguageLogWithSarvam(
  input: string,
  referenceDateKey: string,
  timezone: string
): Promise<{ parsed: ParsedNaturalLog; disclaimer: string; modelUsed: string }> {
  const systemPrompt = `You parse natural-language fitness, meal, hydration, sleep, or mood logs (in English, Hindi, Hinglish, or any Indian language) into structured JSON for GRIT.
Current local date: ${referenceDateKey} (timezone: ${timezone}).
For Indian foods (dal, roti, paneer, idli, dosa, poha, chai, whey, etc.), give sensible estimated macros and mark confidence "medium" or "low".

Return ONLY valid JSON with shape:
{
  "parsed": <one of the shapes below>,
  "disclaimer": "Estimate parsed by Sarvam AI. Review before saving."
}

Allowed shapes for "parsed":
- sleep: { "kind": "sleep", "summary": "...", "data": { "record_date": "YYYY-MM-DD", "bedtime": "ISO-8601", "wake_time": "ISO-8601", "sleep_quality": 1-10 } }
- meal: { "kind": "meal", "summary": "...", "data": { "meal_date": "YYYY-MM-DD", "category": "breakfast|lunch|dinner|snacks|other", "title": "...", "items": [{ "name": "...", "quantity": 1, "unit": "serving", "calories": 250, "protein_g": 15, "carbs_g": 20, "fat_g": 8, "confidence": "low|medium|high" }] } }
- water: { "kind": "water", "summary": "...", "data": { "log_date": "YYYY-MM-DD", "amount_ml": 250, "beverage_type": "water|tea|coffee|electrolytes|other", "caffeine_mg": 0 } }
- activity: { "kind": "activity", "summary": "...", "data": { "activity_date": "YYYY-MM-DD", "activity_type": "walking|running|cycling|gym|strength_training|yoga|swimming|sports|other", "title": "...", "duration_minutes": 45, "intensity": "low|moderate|vigorous|max" } }
- mood: { "kind": "mood", "summary": "...", "data": { "log_date": "YYYY-MM-DD", "mood_label": "happy|calm|neutral|anxious|stressed|sad|frustrated|motivated|tired|other", "intensity": 1-10 } }`;

  const { content, modelUsed } = await callSarvamChat({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: input },
    ],
    temperature: 0.2,
    maxTokens: 600,
  });

  const result = parseSarvamNaturalLogResponse(content);
  return { ...result, modelUsed };
}

export async function askGritIntelligenceWithSarvam(
  question: string,
  compactSummary: Record<string, unknown>,
  languageCode?: string,
  coachingStyle = "supportive"
): Promise<{ answer: string; modelUsed: string }> {
  const targetLang = normalizeSarvamLanguage(languageCode);
  const coachingStyles: Record<string, string> = {
    supportive: "warm and encouraging, without pressure",
    direct: "clear and concise, while remaining respectful",
    data_led: "evidence-led, citing relevant logged data and uncertainty",
  };
  const systemPrompt = `You are GRIT Intelligence, a personal fitness and health habit analyst powered by Sarvam AI.
Strict rules:
- Answer clearly and concisely in ${targetLang} (match English/Hindi/regional script naturally).
- GRIT is NOT a medical diagnostic tool. Never diagnose, prescribe, or suggest extreme dieting.
- Never state correlation as causation; describe patterns strictly as observed co-variations with sample sizes.
- Only cite numbers and records present in the verified backend data summary below. If data is missing or insufficient, say so plainly.
- Give practical consistency observations tied to workouts, hydration, protein, sleep, and daily habits.
- Match the user's preferred coaching style: ${coachingStyles[coachingStyle] ?? coachingStyles.supportive}.`;

  const { content, modelUsed } = await callSarvamChat({
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `User question: ${question}\n\nVerified backend data summary:\n${JSON.stringify(
          compactSummary
        )}`,
      },
    ],
    temperature: 0.4,
    maxTokens: 650,
  });

  return {
    answer: content.trim() || "I could not generate an answer from the available records.",
    modelUsed,
  };
}

const weeklyNarrativeSchema = z.object({
  overview: z.string(),
  activitySummary: z.string(),
  sleepSummary: z.string(),
  nutritionSummary: z.string(),
  mindSummary: z.string(),
  habitSummary: z.string(),
  notableTrends: z.array(z.string()).default([]),
  potentialCorrelations: z.array(z.string()).default([]),
  attentionAreas: z.array(z.string()).default([]),
});

export async function generateNarrativeWeeklyReportWithSarvam(
  snapshot: WeeklyReportSnapshot
): Promise<{ narrative: WeeklyReportRecord["narrative_report"]; modelUsed: string }> {
  const systemPrompt = `Write a calm, clear, factual weekly fitness & health habit report for GRIT using ONLY the numbers in the provided snapshot.
Never fabricate metrics, never diagnose medical conditions, and never state correlation as causation.
Return ONLY valid JSON with these exact keys:
{
  "overview": "...",
  "activitySummary": "...",
  "sleepSummary": "...",
  "nutritionSummary": "...",
  "mindSummary": "...",
  "habitSummary": "...",
  "notableTrends": ["..."],
  "potentialCorrelations": ["..."],
  "attentionAreas": ["..."]
}`;

  const { content, modelUsed } = await callSarvamChat({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: JSON.stringify(snapshot) },
    ],
    temperature: 0.3,
    maxTokens: 900,
  });

  const obj = extractJsonObject(content);
  if (!obj) {
    throw new Error("Sarvam did not return valid JSON for the weekly report.");
  }
  const validated = weeklyNarrativeSchema.safeParse(obj);
  if (!validated.success) {
    throw new Error("Sarvam returned an incomplete weekly report structure.");
  }

  return { narrative: validated.data, modelUsed };
}

/** Translate text via Sarvam Translate (POST /translate, sarvam-translate:v1). */
export async function translateWithSarvam(params: {
  text: string;
  targetLanguageCode: string;
  sourceLanguageCode?: string;
}): Promise<{
  translatedText: string;
  sourceLanguageCode: string;
  targetLanguageCode: string;
  modelUsed: string;
}> {
  const apiKey = assertApiKey();
  const { translateModel } = getSarvamConfig();
  const targetLang = normalizeSarvamLanguage(params.targetLanguageCode);
  const sourceLang = params.sourceLanguageCode?.trim() || "auto";
  const input = params.text.trim().slice(0, 1950);

  if (!input) {
    return {
      translatedText: "",
      sourceLanguageCode: sourceLang,
      targetLanguageCode: targetLang,
      modelUsed: translateModel,
    };
  }

  const res = await fetch(`${SARVAM_BASE_URL}/translate`, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input,
      source_language_code: sourceLang,
      target_language_code: targetLang,
      model: translateModel,
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    translated_text?: string;
    source_language_code?: string;
    error?: { message?: string } | string;
    message?: string;
  };

  if (!res.ok) {
    const msg =
      typeof payload.error === "object"
        ? payload.error?.message
        : payload.error || payload.message;
    throw new Error(msg || `Sarvam Translate failed with status ${res.status}.`);
  }

  return {
    translatedText: (payload.translated_text ?? input).trim(),
    sourceLanguageCode: payload.source_language_code ?? sourceLang,
    targetLanguageCode: targetLang,
    modelUsed: translateModel,
  };
}

export async function synthesizeSpeechStreamWithSarvam(params: {
  text: string;
  languageCode?: string | null;
  speaker?: string;
}): Promise<Response> {
  const apiKey = assertApiKey();
  const { ttsModel, ttsSpeaker } = getSarvamConfig();

  const res = await fetch(`${SARVAM_BASE_URL}/text-to-speech/stream`, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: params.text.slice(0, 1500),
      language_code: normalizeSarvamLanguage(params.languageCode),
      model: ttsModel,
      speaker: params.speaker?.trim() || ttsSpeaker,
      output_audio_codec: "mp3",
      speech_sample_rate: 22050,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(errBody || `Sarvam TTS failed with status ${res.status}.`);
  }

  return res;
}

const trialProposalSchema = z.object({
  protocol_key: z.string().min(1).max(80),
  title: z.string().min(2).max(140),
  hypothesis: z.string().min(4).max(400),
  intervention_label: z.string().min(2).max(120),
  outcome_metric: z.enum([
    "sleep_quality",
    "sleep_latency_minutes",
    "sleep_duration_minutes",
    "morning_freshness",
    "energy_level",
    "stress_level",
    "mood_intensity",
    "readiness",
    "hrv",
    "resting_heart_rate",
  ]),
  outcome_unit: z.string().max(24),
  higher_is_better: z.boolean(),
  lag_days: z.number().int().min(0).max(3).default(0),
  target_days: z.number().int().min(5).max(90).default(14),
  prior_mean: z.number().finite(),
  prior_sd: z.number().finite().positive(),
  min_samples: z.number().int().min(4).max(60).default(6),
  confounder_tags: z.array(z.string()).max(6).default([]),
  rationale: z.string().min(4).max(500),
});

export type SarvamTrialProposal = z.infer<typeof trialProposalSchema>;

/**
 * Use Sarvam 105B to propose the highest-leverage next N-of-1 trial based on
 * the user's compressed vault snapshot & existing trials (never touches raw journals unless opted in).
 */
export async function proposeTrialWithSarvam(params: {
  snapshotSummary: Record<string, unknown>;
  availableProtocols: Array<Record<string, unknown>>;
  existingProtocolKeys: string[];
}): Promise<{ proposal: SarvamTrialProposal; modelUsed: string }> {
  const systemPrompt = `You are GRIT's N-of-1 Causal Trial Designer.
Pick the single highest-value next personal trial from the provided protocol library based on the user's health snapshot and correlations.
Avoid repeating keys already in existingProtocolKeys when alternatives exist.
Do NOT fabricate statistics, do NOT diagnose conditions, and keep the rationale calm and observational.
Return ONLY valid JSON matching:
{
  "protocol_key": "...",
  "title": "...",
  "hypothesis": "...",
  "intervention_label": "...",
  "outcome_metric": "sleep_quality | sleep_latency_minutes | sleep_duration_minutes | morning_freshness | energy_level | stress_level | mood_intensity | readiness | hrv | resting_heart_rate",
  "outcome_unit": "pts | min | ms | bpm",
  "higher_is_better": true,
  "lag_days": 0,
  "target_days": 14,
  "prior_mean": 0.4,
  "prior_sd": 0.8,
  "min_samples": 6,
  "confounder_tags": ["..."],
  "rationale": "One calm sentence explaining why this trial fits their data."
}`;

  const { content, modelUsed } = await callSarvamChat({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: JSON.stringify(params) },
    ],
    temperature: 0.25,
    maxTokens: 500,
  });

  const obj = extractJsonObject(content);
  if (!obj) {
    throw new Error("Sarvam did not return valid JSON for trial proposal.");
  }
  const validated = trialProposalSchema.safeParse(obj);
  if (!validated.success) {
    throw new Error("Sarvam returned an invalid trial proposal schema.");
  }
  return { proposal: validated.data, modelUsed };
}

/**
 * Use Sarvam 105B to narrate an ALREADY-COMPUTED deterministic Bayesian posterior.
 * Explicitly forbids altering numbers or inventing medical claims.
 */
export async function explainTrialVerdictWithSarvam(params: {
  title: string;
  hypothesis: string;
  outcomeMetric: string;
  outcomeUnit: string;
  higherIsBetter: boolean;
  posterior: {
    comparisonMode: string;
    posteriorMean: number;
    posteriorSd: number;
    credibleInterval90: [number, number];
    probabilityHelps: number;
    onSamples: number;
    offSamples: number;
    totalPairedSamples: number;
    verdict: string;
    confounderSummary: Array<{ tag: string; onCount: number; offCount: number }>;
  };
}): Promise<{ summaryEn: string; modelUsed: string }> {
  const systemPrompt = `You are GRIT's Personal Biology Ledger narrator.
Explain the ALREADY-COMPUTED deterministic Bayesian N-of-1 trial posterior in 2-3 calm, plain-language sentences.
Rules:
1. NEVER change, round inconsistently, or invent any number. Use the exact numbers provided.
2. Mention effect size, 90% credible interval, probability it helps, sample size, and any notable confounders.
3. Explicitly frame this as observational N-of-1 evidence, not medical advice or diagnosis.
Return ONLY plain English text (no markdown, no JSON).`;

  const { content, modelUsed } = await callSarvamChat({
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: JSON.stringify(params) },
    ],
    temperature: 0.2,
    maxTokens: 260,
  });

  return { summaryEn: content.trim(), modelUsed };
}

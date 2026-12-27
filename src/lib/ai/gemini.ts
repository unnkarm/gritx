import { GoogleGenAI, Type } from "@google/genai";
import { getSarvamLanguage } from "@/lib/ai/sarvam-languages";
import type { WeeklyReportRecord, WeeklyReportSnapshot } from "@/types/grit";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  return { apiKey, model };
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function getClient(): { ai: GoogleGenAI; model: string } {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return { ai: new GoogleGenAI({ apiKey }), model };
}

const SAFETY_SYSTEM_DIRECTIVE = `You are GRIT Intelligence, a personal health and lifestyle data assistant.
Strict rules:
- GRIT is NOT a medical diagnostic tool. Never diagnose conditions, never prescribe medication, and never recommend extreme dieting or unsafe caloric restriction.
- Never make unsupported health claims.
- Clearly distinguish visual/text estimates from measured values.
- Never present correlation as causation; describe patterns strictly as observed co-variations.
- Never fabricate missing records, dates, or statistics. If data is missing or sample size is small, say so explicitly.`;

export interface FoodPhotoAnalysisResult {
  foods: Array<{
    name: string;
    estimated_quantity: number;
    unit: string;
    estimated_calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fibre_g?: number;
    caffeine_mg?: number;
    confidence: "high" | "medium" | "low";
  }>;
  total_estimated_calories: number;
  notes: string;
}

export async function analyzeFoodPhotoWithGemini(
  base64Image: string,
  mimeType: string,
  contextNote?: string
): Promise<FoodPhotoAnalysisResult & { modelUsed: string }> {
  const { ai, model } = getClient();

  const prompt = `Analyze this food photograph carefully.
Identify visible food items, estimate portion sizes, calories, protein (g), carbohydrates (g), fat (g), fibre (g), and caffeine (mg, if coffee/tea/etc.).
State uncertainty clearly in "notes" and set confidence ("high", "medium", or "low") per item.
Remember: visual estimates are approximate, not laboratory measurements.
${contextNote ? `User context note: ${contextNote}` : ""}`;

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType,
              data: base64Image,
            },
          },
        ],
      },
    ],
    config: {
      systemInstruction: SAFETY_SYSTEM_DIRECTIVE,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          foods: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                estimated_quantity: { type: Type.NUMBER },
                unit: { type: Type.STRING },
                estimated_calories: { type: Type.NUMBER },
                protein_g: { type: Type.NUMBER },
                carbs_g: { type: Type.NUMBER },
                fat_g: { type: Type.NUMBER },
                fibre_g: { type: Type.NUMBER },
                caffeine_mg: { type: Type.NUMBER },
                confidence: { type: Type.STRING, enum: ["high", "medium", "low"] },
              },
              required: [
                "name",
                "estimated_quantity",
                "unit",
                "estimated_calories",
                "protein_g",
                "carbs_g",
                "fat_g",
                "confidence",
              ],
            },
          },
          total_estimated_calories: { type: Type.NUMBER },
          notes: { type: Type.STRING },
        },
        required: ["foods", "total_estimated_calories", "notes"],
      },
    },
  });

  const raw = response.text;
  if (!raw) throw new Error("Gemini returned an empty response for image analysis.");
  const parsed = JSON.parse(raw) as FoodPhotoAnalysisResult;
  return { ...parsed, modelUsed: model };
}

export type ParsedNaturalLog =
  | {
      kind: "sleep";
      summary: string;
      data: {
        record_date: string;
        bedtime: string;
        wake_time: string;
        sleep_quality?: number;
        notes?: string;
      };
    }
  | {
      kind: "meal";
      summary: string;
      data: {
        meal_date: string;
        category: "breakfast" | "lunch" | "dinner" | "snacks" | "other";
        title?: string;
        items: Array<{
          name: string;
          quantity: number;
          unit: string;
          calories: number;
          protein_g: number;
          carbs_g: number;
          fat_g: number;
          fibre_g?: number;
          caffeine_mg?: number;
          confidence: "high" | "medium" | "low";
        }>;
      };
    }
  | {
      kind: "water";
      summary: string;
      data: {
        log_date: string;
        amount_ml: number;
        beverage_type: "water" | "tea" | "coffee" | "electrolytes" | "other";
        caffeine_mg: number;
      };
    }
  | {
      kind: "activity";
      summary: string;
      data: {
        activity_date: string;
        activity_type:
          | "walking"
          | "running"
          | "cycling"
          | "gym"
          | "strength_training"
          | "yoga"
          | "swimming"
          | "sports"
          | "other";
        title?: string;
        duration_minutes: number;
        distance_km?: number;
        steps?: number;
        intensity: "low" | "moderate" | "vigorous" | "max";
        notes?: string;
      };
    }
  | {
      kind: "mood";
      summary: string;
      data: {
        log_date: string;
        mood_label:
          | "happy"
          | "calm"
          | "neutral"
          | "anxious"
          | "stressed"
          | "sad"
          | "frustrated"
          | "motivated"
          | "tired"
          | "other";
        intensity: number;
        notes?: string;
      };
    };

export async function parseNaturalLanguageLogWithGemini(
  text: string,
  currentDateKey: string,
  timezone: string
): Promise<{ parsed: ParsedNaturalLog; modelUsed: string }> {
  const { ai, model } = getClient();

  const prompt = `Extract a single structured health log from the user's natural language entry.
Reference local date: ${currentDateKey}
User timezone: ${timezone}
User entry: "${text}"

Rules:
- Choose kind from: "sleep", "meal", "water", "activity", "mood".
- For "sleep": return ISO-8601 timestamps with timezone offset or Z for bedtime and wake_time (if bedtime was last night, e.g. 11:30 PM, and wake_time was 7 AM on ${currentDateKey}, bedtime is the previous calendar date).
- For "meal": estimate reasonable nutrition values per item and mark confidence.
- For "water": convert cups/glasses/liters to ml (1 glass = 250 ml unless stated).
- Return valid JSON matching the schema.`;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction: SAFETY_SYSTEM_DIRECTIVE,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          kind: { type: Type.STRING, enum: ["sleep", "meal", "water", "activity", "mood"] },
          summary: { type: Type.STRING },
          sleep: {
            type: Type.OBJECT,
            properties: {
              record_date: { type: Type.STRING },
              bedtime: { type: Type.STRING },
              wake_time: { type: Type.STRING },
              sleep_quality: { type: Type.NUMBER },
              notes: { type: Type.STRING },
            },
          },
          meal: {
            type: Type.OBJECT,
            properties: {
              meal_date: { type: Type.STRING },
              category: {
                type: Type.STRING,
                enum: ["breakfast", "lunch", "dinner", "snacks", "other"],
              },
              title: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    quantity: { type: Type.NUMBER },
                    unit: { type: Type.STRING },
                    calories: { type: Type.NUMBER },
                    protein_g: { type: Type.NUMBER },
                    carbs_g: { type: Type.NUMBER },
                    fat_g: { type: Type.NUMBER },
                    fibre_g: { type: Type.NUMBER },
                    caffeine_mg: { type: Type.NUMBER },
                    confidence: { type: Type.STRING, enum: ["high", "medium", "low"] },
                  },
                },
              },
            },
          },
          water: {
            type: Type.OBJECT,
            properties: {
              log_date: { type: Type.STRING },
              amount_ml: { type: Type.NUMBER },
              beverage_type: {
                type: Type.STRING,
                enum: ["water", "tea", "coffee", "electrolytes", "other"],
              },
              caffeine_mg: { type: Type.NUMBER },
            },
          },
          activity: {
            type: Type.OBJECT,
            properties: {
              activity_date: { type: Type.STRING },
              activity_type: {
                type: Type.STRING,
                enum: [
                  "walking",
                  "running",
                  "cycling",
                  "gym",
                  "strength_training",
                  "yoga",
                  "swimming",
                  "sports",
                  "other",
                ],
              },
              title: { type: Type.STRING },
              duration_minutes: { type: Type.NUMBER },
              distance_km: { type: Type.NUMBER },
              steps: { type: Type.NUMBER },
              intensity: { type: Type.STRING, enum: ["low", "moderate", "vigorous", "max"] },
              notes: { type: Type.STRING },
            },
          },
          mood: {
            type: Type.OBJECT,
            properties: {
              log_date: { type: Type.STRING },
              mood_label: {
                type: Type.STRING,
                enum: [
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
                ],
              },
              intensity: { type: Type.NUMBER },
              notes: { type: Type.STRING },
            },
          },
        },
        required: ["kind", "summary"],
      },
    },
  });

  const raw = response.text;
  if (!raw) throw new Error("Gemini returned an empty response.");
  const obj = JSON.parse(raw) as Record<string, unknown>;
  const kind = obj.kind as ParsedNaturalLog["kind"];
  const summary = String(obj.summary ?? text);
  const payload = obj[kind] as Record<string, unknown> | undefined;
  if (!payload) {
    throw new Error(`Could not extract ${kind} fields from your entry.`);
  }

  return {
    parsed: { kind, summary, data: payload } as ParsedNaturalLog,
    modelUsed: model,
  };
}

export async function askGritIntelligenceWithGemini(
  question: string,
  compactDataSummary: Record<string, unknown>,
  languageCode = "en-IN",
  coachingStyle = "supportive"
): Promise<{ answer: string; modelUsed: string }> {
  const { ai, model } = getClient();
  const responseLanguage = getSarvamLanguage(languageCode).label;
  const coachingStyles: Record<string, string> = {
    supportive: "warm and encouraging, without pressure",
    direct: "clear and concise, while remaining respectful",
    data_led: "evidence-led, citing relevant logged data and uncertainty",
  };

  const prompt = `User question: ${question}

Verified backend tracking summary (computed directly from stored PostgreSQL records):
${JSON.stringify(compactDataSummary, null, 2)}

Instructions:
- Answer concisely and directly using ONLY the verified statistics above.
- Answer in ${responseLanguage}.
- Match the user's preferred coaching style: ${coachingStyles[coachingStyle] ?? coachingStyles.supportive}.
- State exact sample sizes and date ranges where relevant.
- If the summary shows null or 0 records for the requested topic, state clearly that no data has been logged for that period.
- Never fabricate numbers, never diagnose medical or mental health conditions, and never state correlation as causation.`;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction: SAFETY_SYSTEM_DIRECTIVE,
    },
  });

  return {
    answer: response.text?.trim() || "No response generated.",
    modelUsed: model,
  };
}

export function buildDeterministicWeeklyNarrative(
  snapshot: WeeklyReportSnapshot
): WeeklyReportRecord["narrative_report"] {
  const sleepHours =
    snapshot.sleep.avgDurationMinutes !== null
      ? `${(snapshot.sleep.avgDurationMinutes / 60).toFixed(1)}h`
      : "no records";

  const notableTrends: string[] = [];
  if (snapshot.sleep.daysLogged > 0) {
    notableTrends.push(
      `Sleep was logged on ${snapshot.sleep.daysLogged} of 7 days (avg ${sleepHours}).`
    );
  }
  if (snapshot.nutrition.daysLogged > 0 && snapshot.nutrition.avgCalories !== null) {
    notableTrends.push(
      `Nutrition averaged ${snapshot.nutrition.avgCalories} kcal and ${snapshot.nutrition.avgProteinG ?? 0}g protein across ${snapshot.nutrition.daysLogged} logged days.`
    );
  }
  if (snapshot.activity.workoutsCount > 0) {
    notableTrends.push(
      `${snapshot.activity.workoutsCount} workouts totaling ${snapshot.activity.totalDurationMinutes} minutes.`
    );
  }

  const potentialCorrelations = snapshot.correlations.map(
    (c) => `${c.title}: r = ${c.r} (n = ${c.sampleSize}, ${c.confidence} confidence — observational only)`
  );

  const attentionAreas: string[] = [];
  if (snapshot.sleep.daysLogged === 0) attentionAreas.push("No sleep records logged during this week.");
  if (snapshot.nutrition.daysLogged === 0) attentionAreas.push("No meals logged during this week.");
  if (snapshot.habits.activeHabitsCount > 0 && (snapshot.habits.completionRatePercent ?? 0) < 50) {
    attentionAreas.push("Habit completion was under 50% this week; consider reviewing target load.");
  }

  return {
    overview: `Weekly summary for ${snapshot.weekStart} to ${snapshot.weekEnd} compiled from stored GRIT records.`,
    activitySummary:
      snapshot.activity.workoutsCount > 0
        ? `${snapshot.activity.workoutsCount} sessions totaling ${snapshot.activity.totalDurationMinutes} min, ${snapshot.activity.totalDistanceKm} km, and ${snapshot.activity.totalSteps.toLocaleString()} steps.`
        : "No physical activities logged this week.",
    sleepSummary:
      snapshot.sleep.daysLogged > 0
        ? `Logged ${snapshot.sleep.daysLogged} nights averaging ${sleepHours}${
            snapshot.sleep.avgQuality !== null ? ` with ${snapshot.sleep.avgQuality}/10 average quality` : ""
          }.`
        : "No sleep logs recorded this week.",
    nutritionSummary:
      snapshot.nutrition.daysLogged > 0
        ? `Logged ${snapshot.nutrition.daysLogged} days averaging ${snapshot.nutrition.avgCalories ?? "—"} kcal, ${snapshot.nutrition.avgProteinG ?? "—"}g protein, and ${snapshot.nutrition.avgWaterMl ?? "—"} ml hydration.`
        : "No nutrition logs recorded this week.",
    mindSummary:
      snapshot.mind.moodCheckIns > 0
        ? `${snapshot.mind.moodCheckIns} mood check-ins (most frequent: ${snapshot.mind.topMood ?? "—"}), avg energy ${snapshot.mind.avgEnergy ?? "—"}/10, avg stress ${snapshot.mind.avgStress ?? "—"}/10.`
        : "No mood or energy check-ins logged this week.",
    habitSummary:
      snapshot.habits.activeHabitsCount > 0
        ? `${snapshot.habits.completionRatePercent ?? 0}% overall completion across ${snapshot.habits.activeHabitsCount} active habits${
            snapshot.habits.mostConsistentHabit
              ? ` (most consistent: ${snapshot.habits.mostConsistentHabit})`
              : ""
          }.`
        : "No active habits configured.",
    notableTrends,
    potentialCorrelations,
    attentionAreas,
  };
}

export async function generateNarrativeWeeklyReportWithGemini(
  snapshot: WeeklyReportSnapshot
): Promise<{ narrative: WeeklyReportRecord["narrative_report"]; modelUsed: string }> {
  const { ai, model } = getClient();

  const prompt = `Generate a concise, practical weekly personal report from these exact stored statistics for ${snapshot.weekStart} to ${snapshot.weekEnd}.
Data snapshot:
${JSON.stringify(snapshot, null, 2)}

Do not invent numbers. If a section has 0 logged days, state that simply. Never state correlation as causation.`;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction: SAFETY_SYSTEM_DIRECTIVE,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overview: { type: Type.STRING },
          activitySummary: { type: Type.STRING },
          sleepSummary: { type: Type.STRING },
          nutritionSummary: { type: Type.STRING },
          mindSummary: { type: Type.STRING },
          habitSummary: { type: Type.STRING },
          notableTrends: { type: Type.ARRAY, items: { type: Type.STRING } },
          potentialCorrelations: { type: Type.ARRAY, items: { type: Type.STRING } },
          attentionAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          "overview",
          "activitySummary",
          "sleepSummary",
          "nutritionSummary",
          "mindSummary",
          "habitSummary",
          "notableTrends",
          "potentialCorrelations",
          "attentionAreas",
        ],
      },
    },
  });

  const raw = response.text;
  if (!raw) throw new Error("Gemini returned an empty weekly report.");
  return {
    narrative: JSON.parse(raw) as WeeklyReportRecord["narrative_report"],
    modelUsed: model,
  };
}

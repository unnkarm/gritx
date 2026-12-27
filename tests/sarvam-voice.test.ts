import { describe, expect, it } from "vitest";
import {
  normalizeAudioMime,
  normalizeSarvamLanguage,
  parseSarvamNaturalLogResponse,
  parseVoiceAgentResponse,
} from "../src/lib/ai/sarvam";
import { SARVAM_LANGUAGES } from "../src/lib/ai/sarvam-languages";

describe("Sarvam voice agent response parsing", () => {
  it("parses valid JSON reply with a water log action", () => {
    const raw = JSON.stringify({
      reply: "Got it, I prepared a 500 ml water log. Tap confirm to save it.",
      action: {
        kind: "water",
        summary: "500 ml water",
        data: {
          log_date: "2026-12-24",
          amount_ml: 500,
          beverage_type: "water",
          caffeine_mg: 0,
        },
      },
    });
    const parsed = parseVoiceAgentResponse(raw);
    expect(parsed.reply).toContain("500 ml water");
    expect(parsed.action?.kind).toBe("water");
  });

  it("parses valid JSON reply with a habit check-in action", () => {
    const raw = JSON.stringify({
      reply: "Great job hitting the gym today. Tap confirm to mark it done.",
      action: {
        kind: "habit",
        summary: "Complete Gym Session",
        data: {
          habit_id: "habit-123",
          habit_name: "Gym Session",
          completed_date: "2026-12-25",
          status: "completed",
        },
      },
    });
    const parsed = parseVoiceAgentResponse(raw);
    expect(parsed.action?.kind).toBe("habit");
    if (parsed.action?.kind === "habit") {
      expect(parsed.action.data.habit_id).toBe("habit-123");
    }
  });

  it("handles markdown-fenced JSON responses", () => {
    const raw = '```json\n{"reply":"You averaged 7.4 hours of sleep this week.","action":null}\n```';
    const parsed = parseVoiceAgentResponse(raw);
    expect(parsed.reply).toBe("You averaged 7.4 hours of sleep this week.");
    expect(parsed.action).toBeNull();
  });

  it("falls back cleanly to plain text when JSON is absent", () => {
    const parsed = parseVoiceAgentResponse("You logged no workouts yet today.");
    expect(parsed.reply).toBe("You logged no workouts yet today.");
    expect(parsed.action).toBeNull();
  });

  it("strips invalid actions while preserving the spoken reply", () => {
    const raw = JSON.stringify({
      reply: "I tried to prepare a water log.",
      action: { kind: "water", summary: "bad", data: { log_date: "not-a-date", amount_ml: -10 } },
    });
    const parsed = parseVoiceAgentResponse(raw);
    expect(parsed.reply).toBe("I tried to prepare a water log.");
    expect(parsed.action).toBeNull();
  });

  it("supports English plus 10 Indian languages and normalizes unsupported codes to en-IN", () => {
    expect(SARVAM_LANGUAGES.length).toBe(11);
    const indianCodes = SARVAM_LANGUAGES.filter((l) => l.code !== "en-IN").map((l) => l.code);
    expect(indianCodes).toEqual([
      "hi-IN",
      "bn-IN",
      "ta-IN",
      "te-IN",
      "kn-IN",
      "mr-IN",
      "gu-IN",
      "pa-IN",
      "ml-IN",
      "od-IN",
    ]);
    expect(normalizeSarvamLanguage("hi-IN")).toBe("hi-IN");
    expect(normalizeSarvamLanguage("od-IN")).toBe("od-IN");
    expect(normalizeSarvamLanguage("fr-FR")).toBe("en-IN");
    expect(normalizeSarvamLanguage(null)).toBe("en-IN");
  });

  it("parses Sarvam natural-language workout logs cleanly", () => {
    const raw = JSON.stringify({
      parsed: {
        kind: "activity",
        summary: "45 min gym workout",
        data: {
          activity_date: "2026-12-25",
          activity_type: "gym",
          title: "Upper body strength",
          duration_minutes: 45,
          intensity: "vigorous",
        },
      },
      disclaimer: "Parsed by Sarvam AI. Review before saving.",
    });
    const res = parseSarvamNaturalLogResponse(raw);
    expect(res.parsed.kind).toBe("activity");
    expect(res.disclaimer).toContain("Sarvam");
  });

  it("normalizes browser MediaRecorder MIME types and extensions cleanly", () => {
    expect(normalizeAudioMime("audio/webm;codecs=opus", "grit.webm")).toEqual({
      mimeType: "audio/webm",
      extension: "webm",
    });
    expect(normalizeAudioMime("audio/mp4;codecs=mp4a.40.2", "clip.m4a")).toEqual({
      mimeType: "audio/mp4",
      extension: "m4a",
    });
    expect(normalizeAudioMime("audio/ogg;codecs=opus", "clip.ogg")).toEqual({
      mimeType: "audio/ogg",
      extension: "ogg",
    });
    expect(normalizeAudioMime("audio/wav", "test.wav")).toEqual({
      mimeType: "audio/wav",
      extension: "wav",
    });
    expect(normalizeAudioMime("", "fallback.mp3")).toEqual({
      mimeType: "audio/mpeg",
      extension: "mp3",
    });
  });

  it("parses voice-agent body-test check-in actions with confounders", () => {
    const raw = JSON.stringify({
      reply: "Got it, I logged day 6 with late caffeine noted.",
      action: {
        kind: "trial_checkin",
        summary: "Log OFF for caffeine cutoff test",
        data: {
          trial_id: "trial-abc",
          trial_title: "No Caffeine After 2 PM",
          checkin_date: "2026-12-27",
          adhered: false,
          confounders: ["caffeine_late", "high_stress"],
        },
      },
    });
    const parsed = parseVoiceAgentResponse(raw);
    expect(parsed.action?.kind).toBe("trial_checkin");
    if (parsed.action?.kind === "trial_checkin") {
      expect(parsed.action.data.adhered).toBe(false);
      expect(parsed.action.data.confounders).toEqual(["caffeine_late", "high_stress"]);
    }
  });
});

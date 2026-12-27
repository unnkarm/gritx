"use client";

import React, { useRef, useState } from "react";
import { Sparkles, Send, Globe, Volume2, Square } from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  Input,
  SectionHeading,
  Surface,
} from "@/components/ui/primitives";
import { MonochromeScatterChart } from "@/components/charts/MonochromeCharts";
import { useGrit } from "@/components/layout/GritContext";
import { formatDurationMinutes, formatLocalizedDate } from "@/lib/utils/dates";
import { getSarvamLanguage, SARVAM_LANGUAGES } from "@/lib/ai/sarvam-languages";
import type { CorrelationInsight, WeeklyReportRecord, WeeklyReportSnapshot } from "@/types/grit";

interface InsightsPayload {
  periodStart: string;
  periodEnd: string;
  periodDays: number;
  insights: CorrelationInsight[];
  insufficientPairs: Array<{ pair: string; availableSamples: number; requiredSamples: number }>;
  scatterSeries: Record<string, Array<{ date: string; x: number; y: number }>>;
  currentWeekSnapshot: WeeklyReportSnapshot;
  previousWeekSnapshot: WeeklyReportSnapshot;
  savedReports: WeeklyReportRecord[];
  sarvamConfigured: boolean;
  geminiConfigured: boolean;
}

const EXAMPLE_QUESTIONS = [
  "How has my sleep been this week?",
  "What was my average protein intake?",
  "Have my stress levels changed?",
  "What patterns exist between my sleep and mood?",
  "Summarise my last seven days.",
  "What habits have I been most consistent with?",
];

export function InsightsModule({ initialData }: { initialData: InsightsPayload }) {
  const { preferences, refreshSettings } = useGrit();
  const [data, setData] = useState<InsightsPayload>(initialData);
  const [selectedCorrelationId, setSelectedCorrelationId] = useState<string | null>(
    initialData.insights[0]?.id ?? null
  );
  const [busyPeriod, setBusyPeriod] = useState(false);

  // Weekly report + Sarvam Translate / TTS
  const [generatingReport, setGeneratingReport] = useState(false);
  const [reportNotice, setReportNotice] = useState<string | null>(null);
  const [languageCode, setLanguageCode] = useState(preferences.assistant_language);
  const [translatingReport, setTranslatingReport] = useState(false);
  const [translatedReport, setTranslatedReport] = useState<{
    reportId: string;
    languageCode: string;
    narrative: WeeklyReportRecord["narrative_report"];
  } | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const handleLanguageChange = async (next: string) => {
    const previous = languageCode;
    setLanguageCode(next);
    if (next === "en-IN") setTranslatedReport(null);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: { assistant_language: next } }),
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(result.error || "Could not save the assistant language.");
      }
      await refreshSettings();
    } catch (err) {
      setLanguageCode(previous);
      setReportNotice(err instanceof Error ? err.message : "Could not save the assistant language.");
    }
  };

  const stopSpeech = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setSpeakingKey(null);
  };

  const speakText = async (key: string, text: string, langCode: string) => {
    if (speakingKey === key) {
      stopSpeech();
      return;
    }
    stopSpeech();
    if (!text.trim()) return;
    setSpeakingKey(key);
    try {
      const res = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.slice(0, 1400), languageCode: langCode }),
      });
      if (!res.ok) {
        stopSpeech();
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = stopSpeech;
      audio.onerror = stopSpeech;
      await audio.play();
    } catch {
      stopSpeech();
    }
  };

  // GRIT Intelligence chat
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [chatHistory, setChatHistory] = useState<
    Array<{ role: "user" | "assistant"; text: string; model?: string; languageCode?: string }>
  >([]);
  const [aiError, setAiError] = useState<string | null>(null);

  const loadPeriod = async (days: number) => {
    setBusyPeriod(true);
    try {
      const res = await fetch(`/api/insights?days=${days}`);
      if (res.ok) {
        const json = (await res.json()) as InsightsPayload;
        setData(json);
        setSelectedCorrelationId(json.insights[0]?.id ?? null);
      }
    } finally {
      setBusyPeriod(false);
    }
  };

  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    setReportNotice(null);
    try {
      const res = await fetch("/api/insights/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useAi: preferences.ai_enabled }),
      });
      const json = await res.json();
      if (res.ok && json.report) {
        setData((prev) => ({
          ...prev,
          savedReports: [
            json.report,
            ...prev.savedReports.filter((r) => r.week_start !== json.report.week_start),
          ],
        }));
        if (json.fallbackNote) setReportNotice(json.fallbackNote);
      }
    } finally {
      setGeneratingReport(false);
    }
  };

  const handleTranslateReport = async (report: WeeklyReportRecord) => {
    if (languageCode === "en-IN") {
      setTranslatedReport(null);
      setReportNotice(null);
      return;
    }
    setTranslatingReport(true);
    setReportNotice(null);
    try {
      const res = await fetch("/api/insights/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetLanguageCode: languageCode,
          sourceLanguageCode: "en-IN",
          narrative: report.narrative_report,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setReportNotice(json.error || "Sarvam Translate is unavailable right now.");
        return;
      }
      setTranslatedReport({
        reportId: report.id,
        languageCode,
        narrative: json.narrative,
      });
      setReportNotice(
        `Translated into ${getSarvamLanguage(languageCode).label} (${json.modelUsed || "sarvam-translate:v1"}).`
      );
    } catch {
      setReportNotice("Network error while translating report.");
    } finally {
      setTranslatingReport(false);
    }
  };

  const handleAsk = async (qOverride?: string) => {
    const q = (qOverride ?? question).trim();
    if (!q) return;
    setAsking(true);
    setAiError(null);
    setChatHistory((prev) => [...prev, { role: "user", text: q, languageCode }]);
    if (!qOverride) setQuestion("");
    try {
      const res = await fetch("/api/insights/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, days: data.periodDays, languageCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAiError(json.error || "Unable to query GRIT Intelligence.");
        return;
      }
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", text: json.answer, model: json.modelUsed, languageCode },
      ]);
    } catch {
      setAiError("Network error while contacting GRIT Intelligence.");
    } finally {
      setAsking(false);
    }
  };

  const activeCorrelation = data.insights.find((i) => i.id === selectedCorrelationId) ?? null;
  const activeScatter = activeCorrelation ? data.scatterSeries[activeCorrelation.id] ?? [] : [];
  const cur = data.currentWeekSnapshot;
  const prev = data.previousWeekSnapshot;
  const latestReport = data.savedReports[0] ?? null;
  const displayedNarrative =
    latestReport &&
    translatedReport &&
    translatedReport.reportId === latestReport.id &&
    translatedReport.languageCode === languageCode
      ? translatedReport.narrative
      : latestReport?.narrative_report ?? null;

  return (
    <div className="space-y-8">
      <SectionHeading
        title="Insights"
        subtitle={`Cross-metric patterns from ${formatLocalizedDate(
          data.periodStart,
          preferences.timezone,
          preferences.regional_format
        )} to ${formatLocalizedDate(
          data.periodEnd,
          preferences.timezone,
          preferences.regional_format
        )}. Correlation analysis requires at least 5 paired days and never implies causation.`}
        action={
          <div className="flex border border-[var(--border)] rounded-[4px] overflow-hidden">
            {[14, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                disabled={busyPeriod}
                onClick={() => loadPeriod(d)}
                className={`px-3 py-1.5 font-mono-ui text-xs cursor-pointer ${
                  data.periodDays === d
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "text-[var(--text-2)] hover:text-[var(--text-1)]"
                }`}
              >
                {d}D
              </button>
            ))}
          </div>
        }
      />

      {/* Weekly Comparison Snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Avg Sleep (7D vs Prior)
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {formatDurationMinutes(cur.sleep.avgDurationMinutes)}
          </div>
          <div className="font-mono-ui text-[11px] text-[var(--text-2)] mt-1">
            Prior: {formatDurationMinutes(prev.sleep.avgDurationMinutes)}
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Avg Protein (7D vs Prior)
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {cur.nutrition.avgProteinG !== null ? `${cur.nutrition.avgProteinG} g` : "—"}
          </div>
          <div className="font-mono-ui text-[11px] text-[var(--text-2)] mt-1">
            Prior: {prev.nutrition.avgProteinG !== null ? `${prev.nutrition.avgProteinG} g` : "—"}
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Exercise (7D vs Prior)
          </div>
          <div className="font-mono-ui text-2xl mt-2">{cur.activity.totalDurationMinutes} min</div>
          <div className="font-mono-ui text-[11px] text-[var(--text-2)] mt-1">
            Prior: {prev.activity.totalDurationMinutes} min
          </div>
        </Surface>
        <Surface className="p-4">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Habit Consistency (7D)
          </div>
          <div className="font-mono-ui text-2xl mt-2">
            {cur.habits.completionRatePercent !== null
              ? `${cur.habits.completionRatePercent}%`
              : "—"}
          </div>
          <div className="font-mono-ui text-[11px] text-[var(--text-2)] mt-1">
            Prior:{" "}
            {prev.habits.completionRatePercent !== null
              ? `${prev.habits.completionRatePercent}%`
              : "—"}
          </div>
        </Surface>
      </div>

      {/* Cross-Metric Correlations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <h3 className="font-display text-lg font-light">Cross-Metric Correlations</h3>
              <p className="text-xs text-[var(--text-2)]">
                Calculated only where n ≥ 5 paired days exist. Observational only.
              </p>
            </div>
            <span className="font-mono-ui text-xs text-[var(--text-muted)]">
              {data.insights.length} detected
            </span>
          </div>

          {data.insights.length === 0 ? (
            <EmptyState
              title="Insufficient paired data for correlations"
              description="Continue logging across Sleep, Nutrition, Activity, Mind, and Habits. Correlations appear automatically once at least 5 paired days are recorded."
            />
          ) : (
            <div className="space-y-2.5">
              {data.insights.map((ins) => (
                <button
                  key={ins.id}
                  type="button"
                  onClick={() => setSelectedCorrelationId(ins.id)}
                  className={`w-full text-left p-4 rounded-[4px] border transition-colors cursor-pointer ${
                    selectedCorrelationId === ins.id
                      ? "bg-[var(--surface-2)] border-[var(--border-strong)]"
                      : "bg-[var(--bg)] border-[var(--border)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[var(--text-1)]">{ins.title}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge>r = {ins.r}</Badge>
                      <Badge>n = {ins.sampleSize}</Badge>
                      <Badge>{ins.confidence}</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--text-2)] mt-1.5 leading-relaxed">
                    {ins.summary}
                  </p>
                </button>
              ))}
            </div>
          )}

          {data.insufficientPairs.length > 0 ? (
            <div className="pt-3 border-t border-[var(--border)]">
              <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] mb-2">
                Awaiting Sufficient Samples (Need ≥ 5 paired days)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-[var(--text-2)]">
                {data.insufficientPairs.map((p) => (
                  <div key={p.pair} className="flex items-center justify-between font-mono-ui text-[11px]">
                    <span className="truncate pr-2">{p.pair}</span>
                    <span className="text-[var(--text-muted)]">
                      {p.availableSamples}/{p.requiredSamples}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </Surface>

        {/* Scatter Visualisation */}
        <Surface className="lg:col-span-5 p-5 space-y-4">
          <div className="border-b border-[var(--border)] pb-3">
            <h3 className="font-display text-lg font-light">Paired Observation Plot</h3>
            <p className="text-xs text-[var(--text-2)]">
              {activeCorrelation
                ? `${activeCorrelation.metricA} vs ${activeCorrelation.metricB}`
                : "Select a correlation pair to inspect"}
            </p>
          </div>
          {activeCorrelation && activeScatter.length > 0 ? (
            <>
              <MonochromeScatterChart
                data={activeScatter}
                xKey="x"
                yKey="y"
                xLabel={activeCorrelation.metricA}
                yLabel={activeCorrelation.metricB}
                height={240}
              />
              <div className="font-mono-ui text-[11px] text-[var(--text-muted)]">
                Period: {activeCorrelation.periodStart} → {activeCorrelation.periodEnd} · Sample
                size: {activeCorrelation.sampleSize} days
              </div>
            </>
          ) : (
            <EmptyState
              title="No plot selected"
              description="Paired scatter plots appear once a correlation reaches 5 or more paired days."
            />
          )}
        </Surface>
      </div>

      {/* GRIT Intelligence Assistant */}
      <Surface className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <h3 className="font-display text-xl font-light">GRIT Intelligence</h3>
            </div>
            <p className="text-xs text-[var(--text-2)]">
              Ask questions grounded strictly in your stored PostgreSQL statistics.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <select
                aria-label="Insights language"
                value={languageCode}
                onChange={(e) => void handleLanguageChange(e.target.value)}
                className="h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border)] text-[11px] text-[var(--text-1)] focus:outline-none focus:border-[var(--text-1)] cursor-pointer"
              >
                {SARVAM_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel} · {lang.label}
                  </option>
                ))}
              </select>
            </div>
            <Badge>
              {!preferences.ai_enabled
                ? "AI Disabled"
                : data.sarvamConfigured
                  ? "Sarvam Ready"
                  : data.geminiConfigured
                    ? "Gemini Fallback"
                    : "API Key Needed"}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {EXAMPLE_QUESTIONS.map((q) => (
            <Button key={q} size="sm" onClick={() => handleAsk(q)} disabled={asking}>
              {q}
            </Button>
          ))}
        </div>

        {aiError ? (
          <div className="border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-xs">
            {aiError}
          </div>
        ) : null}

        {chatHistory.length > 0 ? (
          <div className="space-y-3 max-h-96 overflow-y-auto border border-[var(--border)] rounded-[4px] p-4 bg-[var(--bg)]">
            {chatHistory.map((msg, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-[4px] text-sm ${
                  msg.role === "user"
                    ? "bg-[var(--surface-2)] border border-[var(--border)] ml-8"
                    : "bg-[var(--surface-1)] border border-[var(--border-strong)] mr-4"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    {msg.role === "user"
                      ? "You"
                      : `GRIT Intelligence${msg.model ? ` (${msg.model})` : ""}`}
                  </div>
                  {msg.role === "assistant" && data.sarvamConfigured ? (
                    <button
                      type="button"
                      onClick={() =>
                        void speakText(
                          `msg-${idx}`,
                          msg.text,
                          msg.languageCode || languageCode
                        )
                      }
                      className="inline-flex items-center gap-1 font-mono-ui text-[10px] text-[var(--text-2)] hover:text-[var(--text-1)] cursor-pointer"
                    >
                      {speakingKey === `msg-${idx}` ? (
                        <>
                          <Square className="w-2.5 h-2.5 fill-current" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3 h-3" />
                          Listen
                        </>
                      )}
                    </button>
                  ) : null}
                </div>
                <div
                  lang={msg.languageCode || "en"}
                  dir="auto"
                  className="break-words whitespace-pre-wrap leading-relaxed text-[var(--text-1)]"
                >
                  {msg.text}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="flex gap-2"
        >
          <Input
            placeholder="Ask about your sleep, protein, stress, habits, or trends..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <Button type="submit" variant="primary" disabled={asking || !question.trim()}>
            <Send className="w-3.5 h-3.5" />
            {asking ? "Analyzing..." : "Ask"}
          </Button>
        </form>
      </Surface>

      {/* Weekly Personal Report */}
      <Surface className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <h3 className="font-display text-xl font-light">Weekly Personal Report</h3>
            <p className="text-xs text-[var(--text-2)]">
              7-day structured synthesis of activity, sleep, nutrition, wellbeing, habits, and correlations ({cur.weekStart} to {cur.weekEnd}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {latestReport && languageCode !== "en-IN" ? (
              <Button
                size="sm"
                onClick={() => void handleTranslateReport(latestReport)}
                disabled={translatingReport || !data.sarvamConfigured}
              >
                <Globe className="w-3.5 h-3.5" />
                {translatingReport
                  ? "Translating..."
                  : `Translate to ${getSarvamLanguage(languageCode).label}`}
              </Button>
            ) : null}
            {latestReport && displayedNarrative && data.sarvamConfigured ? (
              <Button
                size="sm"
                onClick={() =>
                  void speakText(
                    "weekly-report",
                    displayedNarrative.overview || displayedNarrative.activitySummary || "",
                    languageCode
                  )
                }
              >
                {speakingKey === "weekly-report" ? (
                  <Square className="w-3 h-3 fill-current" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                {speakingKey === "weekly-report" ? "Stop" : "Listen"}
              </Button>
            ) : null}
            <Button variant="primary" onClick={handleGenerateReport} disabled={generatingReport}>
              <Sparkles className="w-3.5 h-3.5" />
              {generatingReport ? "Generating..." : "Generate Weekly Report"}
            </Button>
          </div>
        </div>

        {reportNotice ? (
          <div className="border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-2)]">
            {reportNotice}
          </div>
        ) : null}

        {!latestReport ? (
          <EmptyState
            title="No weekly report generated yet"
            description="Generate your weekly report to summarize actual stored tracking records for the last 7 days."
            action={
              <Button variant="primary" size="sm" onClick={handleGenerateReport}>
                Generate Report
              </Button>
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>
                {formatLocalizedDate(
                  latestReport.week_start,
                  preferences.timezone,
                  preferences.regional_format
                )}{" "}
                →{" "}
                {formatLocalizedDate(
                  latestReport.week_end,
                  preferences.timezone,
                  preferences.regional_format
                )}
              </Badge>
              <Badge>
                {latestReport.ai_generated
                  ? `AI Synthesis (${latestReport.model_used})`
                  : "Deterministic Summary"}
              </Badge>
            </div>

            {displayedNarrative?.overview ? (
              <p
                lang={languageCode}
                dir="auto"
                className="break-words font-serif-editorial text-sm leading-relaxed text-[var(--text-1)]"
              >
                {displayedNarrative.overview}
              </p>
            ) : null}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="border border-[var(--border)] p-3.5 rounded-[4px] space-y-1">
                <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                  1. Activity Summary
                </div>
                <p className="text-[var(--text-1)] leading-relaxed">
                  {displayedNarrative?.activitySummary}
                </p>
              </div>
              <div className="border border-[var(--border)] p-3.5 rounded-[4px] space-y-1">
                <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                  2. Sleep Summary
                </div>
                <p className="text-[var(--text-1)] leading-relaxed">
                  {displayedNarrative?.sleepSummary}
                </p>
              </div>
              <div className="border border-[var(--border)] p-3.5 rounded-[4px] space-y-1">
                <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                  3. Nutrition Summary
                </div>
                <p className="text-[var(--text-1)] leading-relaxed">
                  {displayedNarrative?.nutritionSummary}
                </p>
              </div>
              <div className="border border-[var(--border)] p-3.5 rounded-[4px] space-y-1">
                <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                  4. Mental Wellbeing Summary
                </div>
                <p className="text-[var(--text-1)] leading-relaxed">
                  {displayedNarrative?.mindSummary}
                </p>
              </div>
              <div className="border border-[var(--border)] p-3.5 rounded-[4px] space-y-1">
                <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                  5. Habit Consistency
                </div>
                <p className="text-[var(--text-1)] leading-relaxed">
                  {displayedNarrative?.habitSummary}
                </p>
              </div>
              <div className="border border-[var(--border)] p-3.5 rounded-[4px] space-y-1">
                <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                  6. Notable Trends
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[var(--text-1)]">
                  {(displayedNarrative?.notableTrends ?? []).map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="border border-[var(--border)] p-3.5 rounded-[4px] space-y-1">
                <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                  7. Potential Correlations
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[var(--text-1)]">
                  {(displayedNarrative?.potentialCorrelations ?? []).length > 0 ? (
                    displayedNarrative!.potentialCorrelations!.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))
                  ) : (
                    <li className="text-[var(--text-muted)]">
                      Insufficient paired records for correlation analysis.
                    </li>
                  )}
                </ul>
              </div>
              <div className="border border-[var(--border)] p-3.5 rounded-[4px] space-y-1">
                <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                  8. Areas Worth Paying Attention To
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[var(--text-1)]">
                  {(displayedNarrative?.attentionAreas ?? []).length > 0 ? (
                    displayedNarrative!.attentionAreas!.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))
                  ) : (
                    <li className="text-[var(--text-muted)]">No specific gaps flagged.</li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}
      </Surface>
    </div>
  );
}

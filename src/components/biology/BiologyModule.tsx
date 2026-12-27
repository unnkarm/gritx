"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Download,
  FlaskConical,
  Globe,
  KeyRound,
  Lock,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  FieldLabel,
  Input,
  SectionHeading,
  Select,
  Surface,
  Textarea,
} from "@/components/ui/primitives";
import { getSarvamLanguage, SARVAM_LANGUAGES } from "@/lib/ai/sarvam-languages";
import {
  COMMON_CONFOUNDER_TAGS,
  formatVerdictLabel,
  type TrialProtocolTemplate,
} from "@/lib/analytics/bayesian-trials";
import { cn } from "@/lib/utils/cn";
import { addDaysToDateKey } from "@/lib/utils/dates";
import { playMicroChime } from "@/lib/utils/motion";
import type {
  BiomarkerRecord,
  McpTokenPublic,
  NOf1TrialWithStats,
  TrialVerdict,
  VaultImportResult,
} from "@/types/grit";

type PlaybookTab = "ledger" | "trials" | "vault" | "mcp";

interface BiologyInitialData {
  trials: NOf1TrialWithStats[];
  protocols: readonly TrialProtocolTemplate[];
  biomarkers: BiomarkerRecord[];
  tokens: McpTokenPublic[];
  sarvamConfigured: boolean;
  todayKey: string;
}

function humanVerdictLabel(verdict: TrialVerdict): string {
  switch (verdict) {
    case "verified_helps":
      return "Proven to help";
    case "hurts":
      return "Likely hurts";
    case "no_clear_effect":
      return "No clear difference";
    default:
      return "Still learning";
  }
}

function humanMetricLabel(metric: string): string {
  return metric
    .replace(/_/g, " ")
    .replace(/\bminutes\b/g, "")
    .replace(/\blevel\b/g, "")
    .replace(/\bintensity\b/g, "")
    .trim();
}

function humanConfounderLabel(tag: string): string {
  const map: Record<string, string> = {
    high_stress: "Stressful day",
    late_dinner: "Late dinner",
    caffeine_late: "Late tea/coffee",
    travel: "Travel",
    screen_late: "Late screens",
    alcohol: "Alcohol",
    poor_sleep: "Rough sleep",
    illness: "Feeling unwell",
    heavy_meal: "Heavy meal",
    deadline: "Work deadline",
    nap: "Afternoon nap",
    skipped_workout: "Skipped workout",
    family_event: "Late event",
  };
  return map[tag] ?? tag.replace(/_/g, " ");
}

function CredibleIntervalBar({
  low,
  high,
  mean,
  higherIsBetter,
  showNumbers,
}: {
  low: number;
  high: number;
  mean: number;
  higherIsBetter: boolean;
  showNumbers: boolean;
}) {
  const maxAbs = Math.max(Math.abs(low), Math.abs(high), Math.abs(mean), 0.5) * 1.15;
  const toPct = (v: number) => Math.max(0, Math.min(100, ((v + maxAbs) / (2 * maxAbs)) * 100));
  const left = toPct(low);
  const width = Math.max(2, toPct(high) - left);
  const zero = toPct(0);
  const meanPos = toPct(mean);
  const favorsGood = higherIsBetter ? mean > 0 : mean < 0;

  return (
    <div className="space-y-1">
      <div className="relative h-2.5 w-full bg-[var(--surface-2)] border border-[var(--border)] rounded-[2px] overflow-hidden">
        <div
          className="absolute top-0 bottom-0 w-px bg-[var(--text-muted)]"
          style={{ left: `${zero}%` }}
          title="No change"
        />
        <div
          className={cn(
            "absolute top-0.5 bottom-0.5 rounded-[1px] transition-all duration-500",
            favorsGood ? "bg-[var(--text-1)]" : "bg-[var(--text-2)]/50"
          )}
          style={{ left: `${left}%`, width: `${width}%` }}
        />
        <div
          className="absolute top-0 bottom-0 w-[2px] bg-[var(--bg)]"
          style={{ left: `${meanPos}%` }}
        />
      </div>
      <div className="flex justify-between font-mono-ui text-[10px] text-[var(--text-muted)]">
        <span>{showNumbers ? low : "Worse"}</span>
        <span>{showNumbers ? "0" : "No change"}</span>
        <span>{showNumbers ? high : "Better"}</span>
      </div>
    </div>
  );
}

const SAMPLE_CSV_TEMPLATE = `date,sleep_hours,sleep_quality,sleep_latency_minutes,steps,hrv,rhr
2026-12-20,7.5,8,12,9200,68,54
2026-12-21,6.4,6,31,5800,56,60`;

const SAMPLE_BIOMARKER_TEMPLATE = JSON.stringify(
  [
    {
      measured_date: "2026-12-15",
      marker_name: "Vitamin D (25-OH)",
      category: "vitamin",
      value: 26,
      unit: "ng/mL",
      ref_low: 30,
      ref_high: 100,
    },
  ],
  null,
  2
);

export function BiologyModule({ initialData }: { initialData: BiologyInitialData }) {
  const [tab, setTab] = useState<PlaybookTab>("ledger");
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [showNoteControls, setShowNoteControls] = useState(false);
  const [showStarterLibrary, setShowStarterLibrary] = useState(
    initialData.trials.filter((t) => t.status === "active").length === 0
  );
  const [trials, setTrials] = useState<NOf1TrialWithStats[]>(initialData.trials);
  const [biomarkers, setBiomarkers] = useState<BiomarkerRecord[]>(initialData.biomarkers);
  const [tokens, setTokens] = useState<McpTokenPublic[]>(initialData.tokens);
  const [languageCode, setLanguageCode] = useState("hi-IN");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [proposal, setProposal] = useState<{
    protocol_key: string;
    title: string;
    hypothesis: string;
    intervention_label: string;
    outcome_metric: string;
    outcome_unit: string;
    higher_is_better: boolean;
    lag_days: number;
    target_days: number;
    prior_mean: number;
    prior_sd: number;
    min_samples: number;
    confounder_tags: string[];
    rationale: string;
    modelUsed?: string;
    aiGenerated?: boolean;
  } | null>(null);

  const [checkinDate, setCheckinDate] = useState(initialData.todayKey);
  const [selectedConfounders, setSelectedConfounders] = useState<string[]>([]);

  const [importSource, setImportSource] = useState<
    | "apple_health"
    | "garmin"
    | "oura"
    | "whoop"
    | "health_connect"
    | "grit_open_json"
    | "lab_biomarkers"
  >("apple_health");
  const [importFormat, setImportFormat] = useState<"csv" | "json">("csv");
  const [importContent, setImportContent] = useState(SAMPLE_CSV_TEMPLATE);
  const [lastImportResult, setLastImportResult] = useState<VaultImportResult | null>(null);

  const [bmName, setBmName] = useState("");
  const [bmValue, setBmValue] = useState("");
  const [bmUnit, setBmUnit] = useState("mg/dL");
  const [bmLow, setBmLow] = useState("");
  const [bmHigh, setBmHigh] = useState("");
  const [bmDate, setBmDate] = useState(initialData.todayKey);

  const [tokenLabel, setTokenLabel] = useState("My AI Assistant (Read-Only)");
  const [allowJournal, setAllowJournal] = useState(false);
  const [allowBodyMetrics, setAllowBodyMetrics] = useState(false);
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(null);
  const [inspectTool, setInspectTool] = useState<
    "get_verified_biology_ledger" | "get_active_trials" | "get_vault_summary" | "get_clinical_brief"
  >("get_clinical_brief");
  const [inspectLang, setInspectLang] = useState("en-IN");
  const [inspectOutput, setInspectOutput] = useState<string | null>(null);

  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  // Sliding pill tab indicator refs
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });

  useEffect(() => {
    const updatePill = () => {
      const el = tabRefs.current[tab];
      if (!el) return;
      setPillStyle({ left: el.offsetLeft, width: el.offsetWidth });
    };
    updatePill();
    window.addEventListener("resize", updatePill);
    return () => window.removeEventListener("resize", updatePill);
  }, [tab]);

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

  const speakText = async (key: string, text: string, lang: string) => {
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
        body: JSON.stringify({ text: text.slice(0, 1400), languageCode: lang }),
      });
      if (!res.ok) {
        setStatusMessage("Voice playback isn't available right now.");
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

  const refreshAll = async () => {
    const [tRes, bRes, mRes] = await Promise.all([
      fetch("/api/trials"),
      fetch("/api/vault/biomarkers"),
      fetch("/api/mcp/tokens"),
    ]);
    if (tRes.ok) {
      const json = (await tRes.json()) as { trials: NOf1TrialWithStats[] };
      setTrials(json.trials);
    }
    if (bRes.ok) {
      const json = (await bRes.json()) as { biomarkers: BiomarkerRecord[] };
      setBiomarkers(json.biomarkers);
    }
    if (mRes.ok) {
      const json = (await mRes.json()) as { tokens: McpTokenPublic[] };
      setTokens(json.tokens);
    }
  };

  const startProtocolTrial = async (proto: {
    protocol_key?: string;
    key?: string;
    title: string;
    hypothesis: string;
    intervention_label?: string;
    interventionLabel?: string;
    outcome_metric?: string;
    outcomeMetric?: string;
    outcome_unit?: string;
    outcomeUnit?: string;
    higher_is_better?: boolean;
    higherIsBetter?: boolean;
    lag_days?: number;
    lagDays?: number;
    target_days?: number;
    targetDays?: number;
    prior_mean?: number;
    priorMean?: number;
    prior_sd?: number;
    priorSd?: number;
    min_samples?: number;
    minSamples?: number;
    confounder_tags?: string[];
    confounderTags?: string[];
  }) => {
    setBusyKey(`start-${proto.protocol_key ?? proto.key}`);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/trials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          protocol_key: proto.protocol_key ?? proto.key ?? "custom",
          title: proto.title,
          hypothesis: proto.hypothesis,
          intervention_label: proto.intervention_label ?? proto.interventionLabel ?? proto.title,
          outcome_metric: proto.outcome_metric ?? proto.outcomeMetric ?? "sleep_quality",
          outcome_unit: proto.outcome_unit ?? proto.outcomeUnit ?? "pts",
          higher_is_better: proto.higher_is_better ?? proto.higherIsBetter ?? true,
          lag_days: proto.lag_days ?? proto.lagDays ?? 0,
          start_date: initialData.todayKey,
          target_days: proto.target_days ?? proto.targetDays ?? 14,
          prior_mean: proto.prior_mean ?? proto.priorMean ?? 0,
          prior_sd: proto.prior_sd ?? proto.priorSd ?? 1,
          min_samples: proto.min_samples ?? proto.minSamples ?? 6,
          confounder_tags: proto.confounder_tags ?? proto.confounderTags ?? [],
          native_language_code: languageCode,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setStatusMessage(err.error || "Could not start this test.");
        return;
      }
      setProposal(null);
      await refreshAll();
      setTab("trials");
      setStatusMessage(`Started 2-week body test: ${proto.title}`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleProposeTrial = async () => {
    setBusyKey("propose");
    setStatusMessage(null);
    try {
      const res = await fetch("/api/trials/propose", { method: "POST" });
      const data = (await res.json()) as {
        proposal?: NonNullable<typeof proposal>;
        modelUsed?: string;
        aiGenerated?: boolean;
        error?: string;
      };
      if (!res.ok || !data.proposal) {
        setStatusMessage(data.error || "Could not suggest a test right now.");
        return;
      }
      setProposal({
        ...data.proposal,
        modelUsed: data.modelUsed,
        aiGenerated: data.aiGenerated,
      });
    } finally {
      setBusyKey(null);
    }
  };

  const logTrialCheckin = async (trialId: string, adhered: boolean) => {
    setBusyKey(`checkin-${trialId}`);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/trials/${trialId}/checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkin_date: checkinDate,
          adhered,
          confounders: selectedConfounders,
          source: "manual",
        }),
      });
      if (!res.ok) {
        setStatusMessage("Failed to save today's check-in.");
        return;
      }
      playMicroChime("confirm");
      await refreshAll();
      setStatusMessage(`Saved ${adhered ? "Did it" : "Skipped"} for ${checkinDate}.`);
    } finally {
      setBusyKey(null);
    }
  };

  const completeTrial = async (trialId: string) => {
    setBusyKey(`complete-${trialId}`);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/trials/${trialId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ languageCode }),
      });
      if (!res.ok) {
        setStatusMessage("Could not wrap up this test.");
        return;
      }
      playMicroChime("confirm");
      await refreshAll();
      setTab("ledger");
      setStatusMessage("Done — saved to What Works for You.");
    } finally {
      setBusyKey(null);
    }
  };

  const translateTrial = async (trialId: string) => {
    setBusyKey(`tr-${trialId}`);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/trials/${trialId}/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ languageCode }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setStatusMessage(json.error || "Translation failed.");
        return;
      }
      await refreshAll();
      setStatusMessage(`Translated into ${getSarvamLanguage(languageCode).label}.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteTrial = async (trialId: string) => {
    await fetch(`/api/trials/${trialId}`, { method: "DELETE" });
    await refreshAll();
  };

  const handleLoadSamplePack = async () => {
    setBusyKey("sample-pack");
    setStatusMessage(null);
    try {
      const res = await fetch("/api/vault/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "sample_pack", format: "json", content: "" }),
      });
      const json = (await res.json()) as VaultImportResult & { error?: string };
      if (!res.ok) {
        setStatusMessage(json.error || "Could not load sample data.");
        return;
      }
      setLastImportResult(json);
      await refreshAll();
      setStatusMessage(
        "Sample history loaded — 18 days of sleep & watch data, 6 lab results, 1 proven habit, and 1 active body test."
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleImportSubmit = async () => {
    setBusyKey("import");
    setStatusMessage(null);
    try {
      const res = await fetch("/api/vault/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: importSource,
          format: importFormat,
          content: importContent,
        }),
      });
      const json = (await res.json()) as VaultImportResult & { error?: string };
      if (!res.ok) {
        setStatusMessage(json.error || "Import failed. Double-check your pasted data.");
        return;
      }
      setLastImportResult(json);
      await refreshAll();
      setStatusMessage("Added to your health memory.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddBiomarker = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(bmValue);
    if (!bmName.trim() || !Number.isFinite(val)) return;
    setBusyKey("add-bm");
    try {
      const res = await fetch("/api/vault/biomarkers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          measured_date: bmDate,
          marker_name: bmName.trim(),
          category: "general",
          value: val,
          unit: bmUnit.trim(),
          ref_low: bmLow ? Number(bmLow) : null,
          ref_high: bmHigh ? Number(bmHigh) : null,
          source: "manual",
        }),
      });
      if (res.ok) {
        setBmName("");
        setBmValue("");
        setBmLow("");
        setBmHigh("");
        await refreshAll();
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenLabel.trim()) return;
    setBusyKey("create-token");
    setNewlyCreatedToken(null);
    try {
      const res = await fetch("/api/mcp/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: tokenLabel.trim(),
          allow_journal: allowJournal,
          allow_body_metrics: allowBodyMetrics,
          scopes: ["ledger:read", "trials:read", "summary:read", "brief:read"],
        }),
      });
      const json = (await res.json()) as { rawToken?: string; error?: string };
      if (!res.ok || !json.rawToken) {
        setStatusMessage(json.error || "Could not create sharing key.");
        return;
      }
      setNewlyCreatedToken(json.rawToken);
      await refreshAll();
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevokeToken = async (id: string) => {
    await fetch(`/api/mcp/tokens?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await refreshAll();
  };

  const handleInspectMcpTool = async () => {
    setBusyKey("inspect-mcp");
    try {
      const args: Record<string, unknown> = {};
      if (inspectTool === "get_verified_biology_ledger" || inspectTool === "get_clinical_brief") {
        args.language_code = inspectLang;
      }
      if (inspectTool === "get_vault_summary") {
        args.days = 30;
      }
      const res = await fetch("/api/mcp/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: inspectTool,
          arguments: args,
          allowJournal,
          allowBodyMetrics,
        }),
      });
      const json = await res.json();
      setInspectOutput(JSON.stringify(json, null, 2));
    } finally {
      setBusyKey(null);
    }
  };

  const completedTrials = trials.filter((t) => t.status === "completed");
  const activeTrials = trials.filter((t) => t.status === "active");

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        "grit-biology": {
          url:
            typeof window !== "undefined"
              ? `${window.location.origin}/api/mcp`
              : "https://your-grit-app.vercel.app/api/mcp",
          headers: {
            Authorization: `Bearer ${newlyCreatedToken ?? "grit_mcp_<your_key>"}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="dashboard-route-enter space-y-6">
      <SectionHeading
        title="Your Health Playbook"
        subtitle="Remember everything in one place, run simple 2-week tests on your body, and share safely with your doctor or AI."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTechDetails((v) => !v)}
              className={cn(
                "h-8 px-2.5 inline-flex items-center gap-1.5 rounded-[4px] border font-mono-ui text-[10px] uppercase tracking-[0.06em] transition-colors cursor-pointer",
                showTechDetails
                  ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--text-2)] hover:text-[var(--text-1)]"
              )}
              title="Toggle Bayesian math, credible intervals, and MCP developer details"
            >
              <Code2 className="w-3 h-3" />
              {showTechDetails ? "Math & Dev: ON" : "Math & Dev"}
            </button>
            <Select
              aria-label="Output language"
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value)}
              className="w-36 h-8 text-xs font-mono-ui"
            >
              {SARVAM_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel}
                </option>
              ))}
            </Select>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleLoadSamplePack}
              disabled={busyKey === "sample-pack"}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {busyKey === "sample-pack" ? "Loading…" : "Try Sample Data"}
            </Button>
          </div>
        }
      />

      {/* Sliding Pill Tabs */}
      <div className="relative flex flex-wrap gap-1.5 border-b border-[var(--border)] pb-3">
        <div
          aria-hidden="true"
          className="hidden sm:block absolute top-0 h-9 rounded-[4px] bg-[var(--accent)] transition-all duration-300 ease-[cubic-bezier(0.2,0.85,0.2,1)] pointer-events-none"
          style={{
            transform: `translateX(${pillStyle.left}px)`,
            width: pillStyle.width > 0 ? `${pillStyle.width}px` : undefined,
            opacity: pillStyle.width > 0 ? 1 : 0,
          }}
        />
        {(
          [
            { id: "ledger", label: "What Works for You", icon: CheckCircle2 },
            { id: "trials", label: "2-Week Body Tests", icon: FlaskConical },
            { id: "vault", label: "Your Health Memory", icon: Database },
            { id: "mcp", label: "Share Safely", icon: KeyRound },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[item.id] = el;
              }}
              type="button"
              onClick={() => {
                setTab(item.id);
                playMicroChime("subtle");
              }}
              className={cn(
                "relative z-10 h-9 px-3.5 inline-flex items-center gap-2 rounded-[4px] border font-mono-ui text-xs transition-colors duration-200 cursor-pointer",
                active
                  ? "text-[var(--accent-fg)] border-transparent bg-[var(--accent)] sm:bg-transparent"
                  : "bg-transparent text-[var(--text-2)] border-[var(--border)] hover:text-[var(--text-1)]"
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {statusMessage ? (
        <Surface elevated className="dashboard-route-enter px-4 py-2.5 text-xs text-[var(--text-1)] flex items-center justify-between">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="font-mono-ui text-[10px] text-[var(--text-muted)] hover:text-[var(--text-1)] cursor-pointer"
          >
            Dismiss
          </button>
        </Surface>
      ) : null}

      {/* TAB 1: WHAT WORKS FOR YOU */}
      {tab === "ledger" ? (
        <div className="space-y-4">
          {completedTrials.length === 0 ? (
            <EmptyState
              title="No proven habits yet"
              description="Try a simple 2-week body test — like cutting tea/coffee after 2 PM — or load sample data to see how your personal playbook works."
              action={
                <div className="flex gap-2">
                  <Button variant="primary" size="sm" onClick={handleLoadSamplePack}>
                    <Sparkles className="w-3.5 h-3.5" /> Try Sample Data
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setTab("trials")}>
                    Pick a 2-Week Test
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="grid gap-4">
              {completedTrials.map((trial) => {
                const p = trial.posterior;
                const sign = p.posteriorMean >= 0 ? "+" : "";
                const pct = Math.round(p.probabilityHelps * 100);
                const speakKeyEn = `ledger-en-${trial.id}`;
                const speakKeyNative = `ledger-nat-${trial.id}`;
                return (
                  <Surface key={trial.id} className="dashboard-card-enter p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-xl font-light text-[var(--text-1)]">
                            {trial.title}
                          </h3>
                          <Badge
                            className={cn(
                              p.verdict === "verified_helps" &&
                                "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                            )}
                          >
                            {showTechDetails
                              ? formatVerdictLabel(p.verdict)
                              : humanVerdictLabel(p.verdict)}
                          </Badge>
                          {trial.is_demo ? <Badge>Sample</Badge> : null}
                        </div>
                        <p className="text-xs text-[var(--text-2)] mt-1">{trial.hypothesis}</p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <div className="font-mono-ui text-lg text-[var(--text-1)]">
                          {sign}
                          {p.posteriorMean} {trial.outcome_unit}
                        </div>
                        <div className="font-mono-ui text-[10px] text-[var(--text-muted)]">
                          {showTechDetails
                            ? `P(helps) ${pct}% · n=${p.totalPairedSamples}`
                            : `${pct}% sure it helps · ${p.totalPairedSamples} days`}
                        </div>
                      </div>
                    </div>

                    <div className={cn("grid gap-4 items-center", showTechDetails ? "sm:grid-cols-2" : "sm:grid-cols-1")}>
                      <div>
                        <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] mb-1.5">
                          {showTechDetails
                            ? `90% Bayesian Credible Interval (${p.comparisonMode.replace(/_/g, " ")})`
                            : "How strong the difference looked on your body"}
                        </div>
                        <CredibleIntervalBar
                          low={p.credibleInterval90[0]}
                          high={p.credibleInterval90[1]}
                          mean={p.posteriorMean}
                          higherIsBetter={trial.higher_is_better}
                          showNumbers={showTechDetails}
                        />
                      </div>
                      {showTechDetails ? (
                        <div className="grid grid-cols-3 gap-2 font-mono-ui text-[11px]">
                          <div className="border border-[var(--border)] rounded-[4px] p-2">
                            <div className="text-[10px] text-[var(--text-muted)]">PRIOR</div>
                            <div>
                              {p.priorMean} ± {p.priorSd}
                            </div>
                          </div>
                          <div className="border border-[var(--border)] rounded-[4px] p-2">
                            <div className="text-[10px] text-[var(--text-muted)]">ON / OFF</div>
                            <div>
                              {p.onSamples} / {p.offSamples}
                            </div>
                          </div>
                          <div className="border border-[var(--border)] rounded-[4px] p-2">
                            <div className="text-[10px] text-[var(--text-muted)]">LAG</div>
                            <div>+{trial.lag_days}d</div>
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <div className="space-y-2 border-t border-[var(--border)] pt-3">
                      {trial.verdict_summary_en ? (
                        <p className="text-xs text-[var(--text-1)] leading-relaxed">
                          <span className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)] mr-2">
                            EN
                          </span>
                          {trial.verdict_summary_en}
                        </p>
                      ) : null}
                      {trial.verdict_summary_native &&
                      trial.native_language_code !== "en-IN" ? (
                        <p className="text-xs text-[var(--text-2)] leading-relaxed">
                          <span className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)] mr-2">
                            {trial.native_language_code}
                          </span>
                          {trial.verdict_summary_native}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => translateTrial(trial.id)}
                        disabled={busyKey === `tr-${trial.id}`}
                      >
                        <Globe className="w-3.5 h-3.5" />
                        {busyKey === `tr-${trial.id}`
                          ? "Translating…"
                          : `Translate → ${getSarvamLanguage(languageCode).nativeLabel}`}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          speakText(
                            speakKeyEn,
                            trial.verdict_summary_en || trial.title,
                            "en-IN"
                          )
                        }
                      >
                        {speakingKey === speakKeyEn ? (
                          <Square className="w-3 h-3" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                        Listen (EN)
                      </Button>
                      {trial.verdict_summary_native &&
                      trial.native_language_code !== "en-IN" ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            speakText(
                              speakKeyNative,
                              trial.verdict_summary_native ?? "",
                              trial.native_language_code
                            )
                          }
                        >
                          {speakingKey === speakKeyNative ? (
                            <Square className="w-3 h-3" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          Listen ({getSarvamLanguage(trial.native_language_code).nativeLabel})
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteTrial(trial.id)}
                        className="ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </Surface>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 2: 2-WEEK BODY TESTS */}
      {tab === "trials" ? (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-light text-[var(--text-1)]">
                Your Active Tests
              </h3>
              <p className="text-xs text-[var(--text-2)]">
                {showTechDetails
                  ? "Daily ON/OFF adherence updates a conjugate Normal-Normal Bayesian posterior deterministically in TypeScript."
                  : "Pick one small habit change. Tap 'Did it' or 'Skipped' each day — we filter out rough days and tell you honestly if it worked."}
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={handleProposeTrial}
              disabled={busyKey === "propose"}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {busyKey === "propose" ? "Thinking…" : "Suggest Next Test"}
            </Button>
          </div>

          {proposal ? (
            <Surface elevated className="dashboard-route-enter p-4 space-y-3 border-[var(--border-strong)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge>
                    {showTechDetails && proposal.aiGenerated
                      ? `Proposed by ${proposal.modelUsed}`
                      : "Recommended for you"}
                  </Badge>
                  <h4 className="font-display text-lg font-light text-[var(--text-1)] mt-1.5">
                    {proposal.title}
                  </h4>
                  <p className="text-xs text-[var(--text-2)] mt-1">{proposal.rationale}</p>
                </div>
                <Button size="sm" variant="primary" onClick={() => startProtocolTrial(proposal)}>
                  <Play className="w-3.5 h-3.5" /> Start
                </Button>
              </div>
            </Surface>
          ) : null}

          {activeTrials.length > 0 ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowNoteControls((v) => !v)}
                className="font-mono-ui text-[11px] text-[var(--text-muted)] hover:text-[var(--text-1)] transition-colors cursor-pointer"
              >
                {showNoteControls
                  ? "− hide day & note"
                  : `+ add note${selectedConfounders.length > 0 ? ` (${selectedConfounders.length})` : ""}`}
              </button>
              {showNoteControls ? (
                <Surface className="dashboard-route-enter p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                    <div className="w-44">
                      <FieldLabel htmlFor="checkin-date">Day</FieldLabel>
                      <Input
                        id="checkin-date"
                        type="date"
                        value={checkinDate}
                        onChange={(e) => setCheckinDate(e.target.value)}
                      />
                    </div>
                    <div className="flex-1">
                      <FieldLabel>Anything unusual today? (optional)</FieldLabel>
                      <div className="flex flex-wrap gap-1.5">
                        {COMMON_CONFOUNDER_TAGS.map((tag) => {
                          const on = selectedConfounders.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() =>
                                setSelectedConfounders((prev) =>
                                  on ? prev.filter((t) => t !== tag) : [...prev, tag]
                                )
                              }
                              className={cn(
                                "px-2 py-1 rounded-[3px] border font-mono-ui text-[10px] cursor-pointer transition-colors",
                                on
                                  ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                                  : "border-[var(--border)] text-[var(--text-2)] hover:text-[var(--text-1)]"
                              )}
                            >
                              {showTechDetails ? tag.replace(/_/g, " ") : humanConfounderLabel(tag)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </Surface>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-4">
            {activeTrials.map((trial) => {
              const p = trial.posterior;
              const pct = Math.round(p.probabilityHelps * 100);
              return (
                <Surface key={trial.id} className="dashboard-card-enter p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-display text-xl font-light text-[var(--text-1)]">
                          {trial.title}
                        </h4>
                        <Badge>
                          {showTechDetails
                            ? formatVerdictLabel(p.verdict)
                            : humanVerdictLabel(p.verdict)}
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--text-2)] mt-1">
                        {trial.intervention_label} → watching your {humanMetricLabel(trial.outcome_metric)}
                      </p>
                    </div>
                    <div className="font-mono-ui text-xs text-[var(--text-2)]">
                      {showTechDetails
                        ? `${p.onSamples} ON · ${p.offSamples} OFF · P(helps) ${pct}%`
                        : `${trial.checkins.length} of ${trial.target_days} days logged`}
                    </div>
                  </div>

                  {/* Morphing 14-Day Tactile Dot Matrix */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono-ui text-[10px] text-[var(--text-muted)]">
                      <span>{trial.target_days}-day check-in rhythm</span>
                      <span>solid = did it · hollow = skipped</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from({ length: Math.min(21, trial.target_days) }).map((_, dayIdx) => {
                        const dateKey = addDaysToDateKey(trial.start_date, dayIdx);
                        const checkin = trial.checkins.find((c) => c.checkin_date === dateKey);
                        const hasConfounder = (checkin?.confounders?.length ?? 0) > 0;
                        return (
                          <span
                            key={dateKey}
                            title={
                              checkin
                                ? `${dateKey}: ${checkin.adhered ? "Did it" : "Skipped"}${hasConfounder ? ` (${checkin.confounders.join(", ")})` : ""}`
                                : `${dateKey}: not logged yet`
                            }
                            className={cn(
                              "h-4 w-4 rounded-full border transition-all duration-300 flex items-center justify-center text-[8px] font-mono-ui",
                              checkin
                                ? checkin.adhered
                                  ? "dot-snap-in bg-[var(--text-1)] border-[var(--text-1)] text-[var(--bg)]"
                                  : "dot-snap-in bg-transparent border-[var(--text-1)] text-[var(--text-1)]"
                                : "border-[var(--border)] bg-transparent text-transparent",
                              hasConfounder && "ring-2 ring-[var(--border-strong)] ring-offset-1 ring-offset-[var(--surface-1)]"
                            )}
                          >
                            {checkin && !checkin.adhered ? "–" : ""}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <CredibleIntervalBar
                    low={p.credibleInterval90[0]}
                    high={p.credibleInterval90[1]}
                    mean={p.posteriorMean}
                    higherIsBetter={trial.higher_is_better}
                    showNumbers={showTechDetails}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => logTrialCheckin(trial.id, true)}
                      disabled={busyKey === `checkin-${trial.id}`}
                    >
                      Did it ({checkinDate})
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => logTrialCheckin(trial.id, false)}
                      disabled={busyKey === `checkin-${trial.id}`}
                    >
                      Skipped ({checkinDate})
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => completeTrial(trial.id)}
                      disabled={busyKey === `complete-${trial.id}`}
                      className="sm:ml-auto"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {busyKey === `complete-${trial.id}` ? "Finishing…" : "See Final Result"}
                    </Button>
                  </div>
                </Surface>
              );
            })}
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={() => setShowStarterLibrary((v) => !v)}
              className="font-mono-ui text-xs text-[var(--text-2)] hover:text-[var(--text-1)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className={cn("w-3.5 h-3.5 transition-transform", showStarterLibrary && "rotate-45")} />
              {showStarterLibrary ? "Hide test library" : "Start new test"}
            </button>
            {showStarterLibrary ? (
              <div className="dashboard-route-enter grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {initialData.protocols.map((proto) => (
                  <Surface
                    key={proto.key}
                    className="dashboard-card-enter p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <Badge>{humanMetricLabel(proto.outcomeMetric)}</Badge>
                      <h4 className="font-display text-lg font-light text-[var(--text-1)] mt-2">
                        {proto.title}
                      </h4>
                      <p className="text-xs text-[var(--text-2)] mt-1">
                        {showTechDetails ? proto.evidenceNote : proto.hypothesis}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => startProtocolTrial(proto)}
                      disabled={busyKey === `start-${proto.key}`}
                    >
                      <Plus className="w-3.5 h-3.5" /> Try for 2 Weeks
                    </Button>
                  </Surface>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* TAB 3: YOUR HEALTH MEMORY */}
      {tab === "vault" ? (
        <div className="space-y-6">
          <Surface className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-light text-[var(--text-1)]">
                  Bring History from Any Watch or Lab
                </h3>
                <p className="text-xs text-[var(--text-2)]">
                  Switch watches anytime without starting over. Bring sleep, heart rate, steps, or blood tests from Apple Health, Garmin, Oura, WHOOP, or Health Connect.
                </p>
              </div>
              <a
                href="/api/settings/export"
                download="grit-health-memory.json"
                className="inline-flex items-center gap-2 h-8 px-3 rounded-[4px] border border-[var(--border)] font-mono-ui text-xs text-[var(--text-1)] hover:border-[var(--border-strong)] shrink-0"
              >
                <Download className="w-3.5 h-3.5" /> Download My Copy
              </a>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="import-source">Where is it from?</FieldLabel>
                <Select
                  id="import-source"
                  value={importSource}
                  onChange={(e) => {
                    const next = e.target.value as typeof importSource;
                    setImportSource(next);
                    if (next === "lab_biomarkers") {
                      setImportFormat("json");
                      setImportContent(SAMPLE_BIOMARKER_TEMPLATE);
                    } else if (importFormat === "csv") {
                      setImportContent(SAMPLE_CSV_TEMPLATE);
                    }
                  }}
                >
                  <option value="apple_health">Apple Health</option>
                  <option value="garmin">Garmin</option>
                  <option value="oura">Oura</option>
                  <option value="whoop">WHOOP</option>
                  <option value="health_connect">Health Connect (Android)</option>
                  <option value="grit_open_json">GRIT Backup File</option>
                  <option value="lab_biomarkers">Blood Test / Lab Results</option>
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="import-format">File Type</FieldLabel>
                <Select
                  id="import-format"
                  value={importFormat}
                  onChange={(e) => setImportFormat(e.target.value as "csv" | "json")}
                >
                  <option value="csv">Spreadsheet (CSV)</option>
                  <option value="json">Structured Data (JSON)</option>
                </Select>
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="import-payload">Paste your data</FieldLabel>
              <Textarea
                id="import-payload"
                rows={5}
                value={importContent}
                onChange={(e) => setImportContent(e.target.value)}
                className="font-mono-ui text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={handleImportSubmit}
                disabled={busyKey === "import"}
              >
                <Upload className="w-3.5 h-3.5" />
                {busyKey === "import" ? "Saving…" : "Save to Health Memory"}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleLoadSamplePack}
                disabled={busyKey === "sample-pack"}
              >
                <Sparkles className="w-3.5 h-3.5" /> Try Sample Data
              </Button>
              {lastImportResult ? (
                <span className="font-mono-ui text-[11px] text-[var(--text-2)]">
                  Saved: {lastImportResult.sleepImported} nights ·{" "}
                  {lastImportResult.activitiesImported} workouts ·{" "}
                  {lastImportResult.bodyMetricsImported} vitals ·{" "}
                  {lastImportResult.biomarkersImported} labs
                </span>
              ) : null}
            </div>
          </Surface>

          <Surface className="p-5 space-y-4">
            <h3 className="font-display text-lg font-light text-[var(--text-1)]">
              Saved Lab Results
            </h3>
            <form
              onSubmit={handleAddBiomarker}
              className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end"
            >
              <div className="col-span-2 sm:col-span-2">
                <FieldLabel htmlFor="bm-name">Test Name</FieldLabel>
                <Input
                  id="bm-name"
                  placeholder="e.g. Vitamin D, HbA1c"
                  value={bmName}
                  onChange={(e) => setBmName(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="bm-val">Result</FieldLabel>
                <Input
                  id="bm-val"
                  type="number"
                  step="any"
                  value={bmValue}
                  onChange={(e) => setBmValue(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="bm-unit">Unit</FieldLabel>
                <Input id="bm-unit" value={bmUnit} onChange={(e) => setBmUnit(e.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor="bm-date">Date</FieldLabel>
                <Input
                  id="bm-date"
                  type="date"
                  value={bmDate}
                  onChange={(e) => setBmDate(e.target.value)}
                />
              </div>
              <Button type="submit" variant="secondary" size="md" disabled={busyKey === "add-bm"}>
                <Plus className="w-3.5 h-3.5" /> Save
              </Button>
              <div>
                <FieldLabel htmlFor="bm-low">Low end</FieldLabel>
                <Input
                  id="bm-low"
                  type="number"
                  step="any"
                  value={bmLow}
                  onChange={(e) => setBmLow(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="bm-high">High end</FieldLabel>
                <Input
                  id="bm-high"
                  type="number"
                  step="any"
                  value={bmHigh}
                  onChange={(e) => setBmHigh(e.target.value)}
                />
              </div>
            </form>

            {biomarkers.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No lab results saved yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] font-mono-ui text-[10px] uppercase text-[var(--text-muted)] text-left">
                      <th className="py-2 pr-3">Test</th>
                      <th className="py-2 pr-3">Result</th>
                      <th className="py-2 pr-3">Typical Range</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {biomarkers.map((b) => (
                      <tr key={b.id} className="border-b border-[var(--border)]/60">
                        <td className="py-2 pr-3 text-[var(--text-1)]">{b.marker_name}</td>
                        <td className="py-2 pr-3 font-mono-ui">
                          {b.value} {b.unit}
                        </td>
                        <td className="py-2 pr-3 font-mono-ui text-[var(--text-muted)]">
                          {b.ref_low ?? "—"} – {b.ref_high ?? "—"}
                        </td>
                        <td className="py-2 pr-3">
                          <Badge
                            className={cn(
                              (b.flag === "low" || b.flag === "high") &&
                                "border-[var(--border-strong)] text-[var(--text-1)]"
                            )}
                          >
                            {b.flag ?? "saved"}
                          </Badge>
                        </td>
                        <td className="py-2 pr-3 font-mono-ui text-[var(--text-muted)]">
                          {b.measured_date}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Surface>
        </div>
      ) : null}

      {/* TAB 4: SHARE SAFELY (MCP underneath) */}
      {tab === "mcp" ? (
        <div className="space-y-6">
          <Surface className="p-5 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[var(--text-1)] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-lg font-light text-[var(--text-1)]">
                  Share With Your Doctor or AI — Safely
                </h3>
                <p className="text-xs text-[var(--text-2)] mt-0.5">
                  Create a view-only key so a doctor, coach, or AI assistant can read only the summary you approve. Your private journal stays locked unless you turn it on.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleCreateToken}
              className="space-y-3 border-t border-[var(--border)] pt-4"
            >
              <div className="grid sm:grid-cols-3 gap-3 items-end">
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="mcp-label">Who is this for?</FieldLabel>
                  <Input
                    id="mcp-label"
                    value={tokenLabel}
                    onChange={(e) => setTokenLabel(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={busyKey === "create-token"}
                >
                  <KeyRound className="w-3.5 h-3.5" /> Create View-Only Key
                </Button>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-[var(--text-2)]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowJournal}
                    onChange={(e) => setAllowJournal(e.target.checked)}
                  />
                  Include private journal count (locked by default)
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowBodyMetrics}
                    onChange={(e) => setAllowBodyMetrics(e.target.checked)}
                  />
                  Include weight &amp; body vitals (locked by default)
                </label>
              </div>
            </form>

            {newlyCreatedToken ? (
              <Surface elevated className="p-3 space-y-2 border-[var(--border-strong)]">
                <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                  Copy this private key now — we only show it once
                </div>
                <div className="flex items-center gap-2">
                  <code className="font-mono-ui text-xs text-[var(--text-1)] break-all flex-1">
                    {newlyCreatedToken}
                  </code>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigator.clipboard.writeText(newlyCreatedToken)}
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </Button>
                </div>
              </Surface>
            ) : null}

            {tokens.length > 0 ? (
              <div className="space-y-2">
                {tokens.map((tok) => (
                  <div
                    key={tok.id}
                    className="flex flex-wrap items-center justify-between gap-2 border border-[var(--border)] rounded-[4px] px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-medium text-[var(--text-1)]">{tok.label}</span>
                      {showTechDetails ? (
                        <span className="font-mono-ui text-[11px] text-[var(--text-muted)] ml-2">
                          {tok.token_prefix}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{tok.revoked_at ? "Turned off" : "View only"}</Badge>
                      {!tok.revoked_at ? (
                        <Button size="sm" variant="ghost" onClick={() => handleRevokeToken(tok.id)}>
                          Turn off
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            {showTechDetails ? (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    MCP Client Config (/api/mcp · JSON-RPC 2.0)
                  </span>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(mcpSnippet)}
                    className="font-mono-ui text-[10px] text-[var(--text-2)] hover:text-[var(--text-1)] cursor-pointer"
                  >
                    Copy JSON
                  </button>
                </div>
                <pre className="p-3 bg-[var(--bg)] border border-[var(--border)] rounded-[4px] font-mono-ui text-[11px] text-[var(--text-2)] overflow-x-auto">
                  {mcpSnippet}
                </pre>
              </div>
            ) : null}
          </Surface>

          {/* Live Preview */}
          <Surface className="p-5 space-y-4">
            <div>
              <h3 className="font-display text-lg font-light text-[var(--text-1)]">
                Preview What Gets Shared
              </h3>
              <p className="text-xs text-[var(--text-2)]">
                See the exact summary a doctor or AI assistant receives — in English or your language.
              </p>
            </div>
            <div className="grid sm:grid-cols-3 gap-3 items-end">
              <div>
                <FieldLabel htmlFor="inspect-tool">Summary Type</FieldLabel>
                <Select
                  id="inspect-tool"
                  value={inspectTool}
                  onChange={(e) => setInspectTool(e.target.value as typeof inspectTool)}
                >
                  <option value="get_clinical_brief">
                    {showTechDetails ? "get_clinical_brief" : "Doctor visit summary"}
                  </option>
                  <option value="get_verified_biology_ledger">
                    {showTechDetails ? "get_verified_biology_ledger" : "What works for me"}
                  </option>
                  <option value="get_active_trials">
                    {showTechDetails ? "get_active_trials" : "Current 2-week tests"}
                  </option>
                  <option value="get_vault_summary">
                    {showTechDetails ? "get_vault_summary" : "30-day health snapshot"}
                  </option>
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="inspect-lang">Language</FieldLabel>
                <Select
                  id="inspect-lang"
                  value={inspectLang}
                  onChange={(e) => setInspectLang(e.target.value)}
                >
                  {SARVAM_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label} ({lang.nativeLabel})
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                variant="primary"
                size="md"
                onClick={handleInspectMcpTool}
                disabled={busyKey === "inspect-mcp"}
              >
                <Play className="w-3.5 h-3.5" />
                {busyKey === "inspect-mcp" ? "Preparing…" : "Preview Summary"}
              </Button>
            </div>

            {inspectOutput ? (
              <pre className="p-3 bg-[var(--bg)] border border-[var(--border)] rounded-[4px] font-mono-ui text-[11px] text-[var(--text-1)] overflow-x-auto max-h-96">
                {inspectOutput}
              </pre>
            ) : null}
          </Surface>
        </div>
      ) : null}
    </div>
  );
}

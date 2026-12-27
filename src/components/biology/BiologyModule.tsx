"use client";

import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Database,
  Download,
  FlaskConical,
  Globe,
  KeyRound,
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
import type {
  BiomarkerRecord,
  McpTokenPublic,
  NOf1TrialWithStats,
  VaultImportResult,
} from "@/types/grit";

type BiologyTab = "ledger" | "trials" | "vault" | "mcp";

interface BiologyInitialData {
  trials: NOf1TrialWithStats[];
  protocols: readonly TrialProtocolTemplate[];
  biomarkers: BiomarkerRecord[];
  tokens: McpTokenPublic[];
  sarvamConfigured: boolean;
  todayKey: string;
}

function CredibleIntervalBar({
  low,
  high,
  mean,
  higherIsBetter,
}: {
  low: number;
  high: number;
  mean: number;
  higherIsBetter: boolean;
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
          title="Zero effect line"
        />
        <div
          className={cn(
            "absolute top-0.5 bottom-0.5 rounded-[1px]",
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
        <span>{low}</span>
        <span>0</span>
        <span>{high}</span>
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
  const [tab, setTab] = useState<BiologyTab>("ledger");
  const [trials, setTrials] = useState<NOf1TrialWithStats[]>(initialData.trials);
  const [biomarkers, setBiomarkers] = useState<BiomarkerRecord[]>(initialData.biomarkers);
  const [tokens, setTokens] = useState<McpTokenPublic[]>(initialData.tokens);
  const [languageCode, setLanguageCode] = useState("hi-IN");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Proposal state (Sarvam 105B)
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

  // Trial check-in state
  const [checkinDate, setCheckinDate] = useState(initialData.todayKey);
  const [selectedConfounders, setSelectedConfounders] = useState<string[]>([]);

  // Vault import state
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

  // Manual biomarker form
  const [bmName, setBmName] = useState("");
  const [bmValue, setBmValue] = useState("");
  const [bmUnit, setBmUnit] = useState("mg/dL");
  const [bmLow, setBmLow] = useState("");
  const [bmHigh, setBmHigh] = useState("");
  const [bmDate, setBmDate] = useState(initialData.todayKey);

  // MCP token & live inspector state
  const [tokenLabel, setTokenLabel] = useState("Claude Desktop (Read-Only)");
  const [allowJournal, setAllowJournal] = useState(false);
  const [allowBodyMetrics, setAllowBodyMetrics] = useState(false);
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(null);
  const [inspectTool, setInspectTool] = useState<
    "get_verified_biology_ledger" | "get_active_trials" | "get_vault_summary" | "get_clinical_brief"
  >("get_verified_biology_ledger");
  const [inspectLang, setInspectLang] = useState("en-IN");
  const [inspectOutput, setInspectOutput] = useState<string | null>(null);

  // Bulbul TTS playback
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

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
        setStatusMessage("Speech synthesis unavailable. Check SARVAM_API_KEY.");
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
        setStatusMessage(err.error || "Could not start trial.");
        return;
      }
      setProposal(null);
      await refreshAll();
      setTab("trials");
      setStatusMessage(`Started N-of-1 trial: ${proto.title}`);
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
        setStatusMessage(data.error || "Could not generate trial proposal.");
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
        setStatusMessage("Failed to record check-in.");
        return;
      }
      await refreshAll();
      setStatusMessage(`Logged ${adhered ? "ON" : "OFF"} check-in for ${checkinDate}.`);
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
        setStatusMessage("Could not complete trial.");
        return;
      }
      await refreshAll();
      setTab("ledger");
      setStatusMessage("Trial completed and written to your Verified Personal Biology Ledger.");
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
      setStatusMessage(`Translated verdict into ${getSarvamLanguage(languageCode).label}.`);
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
        setStatusMessage(json.error || "Sample load failed.");
        return;
      }
      setLastImportResult(json);
      await refreshAll();
      setStatusMessage(
        "Loaded sample Open Vault (wearables, 6 lab biomarkers, 1 verified trial & 1 active trial)."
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
        setStatusMessage(json.error || "Import failed. Check your CSV/JSON format.");
        return;
      }
      setLastImportResult(json);
      await refreshAll();
      setStatusMessage("Imported records into your Open Health Vault.");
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
        setStatusMessage(json.error || "Could not create MCP token.");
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
          url: typeof window !== "undefined" ? `${window.location.origin}/api/mcp` : "https://your-grit-app.vercel.app/api/mcp",
          headers: {
            Authorization: `Bearer ${newlyCreatedToken ?? "grit_mcp_<your_token>"}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Personal Biology OS"
        subtitle="Open Health Vault → Deterministic Bayesian N-of-1 Trials → Verified Biology Ledger → Scoped Read-Only MCP"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Output language"
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value)}
              className="w-40 h-8 text-xs font-mono-ui"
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
              {busyKey === "sample-pack" ? "Loading…" : "Load Sample Vault"}
            </Button>
          </div>
        }
      />

      {/* Pipeline Status Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Surface className="p-3.5">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
            01 · Open Vault
          </div>
          <div className="font-display text-2xl font-light text-[var(--text-1)] mt-1">
            {biomarkers.length}
          </div>
          <div className="text-[11px] text-[var(--text-2)]">lab markers tracked</div>
        </Surface>
        <Surface className="p-3.5">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
            02 · Active Trials
          </div>
          <div className="font-display text-2xl font-light text-[var(--text-1)] mt-1">
            {activeTrials.length}
          </div>
          <div className="text-[11px] text-[var(--text-2)]">running Bayesian updates</div>
        </Surface>
        <Surface className="p-3.5">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
            03 · Verified Ledger
          </div>
          <div className="font-display text-2xl font-light text-[var(--text-1)] mt-1">
            {completedTrials.length}
          </div>
          <div className="text-[11px] text-[var(--text-2)]">completed N-of-1 verdicts</div>
        </Surface>
        <Surface className="p-3.5">
          <div className="font-mono-ui text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
            04 · MCP Tokens
          </div>
          <div className="font-display text-2xl font-light text-[var(--text-1)] mt-1">
            {tokens.filter((t) => !t.revoked_at).length}
          </div>
          <div className="text-[11px] text-[var(--text-2)]">
            {initialData.sarvamConfigured ? "Sarvam 4-stack ready" : "Deterministic fallback"}
          </div>
        </Surface>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--border)] pb-3">
        {(
          [
            { id: "ledger", label: "Verified Ledger", icon: CheckCircle2 },
            { id: "trials", label: "N-of-1 Trials", icon: FlaskConical },
            { id: "vault", label: "Open Vault & Labs", icon: Database },
            { id: "mcp", label: "MCP Server", icon: KeyRound },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "h-9 px-3.5 inline-flex items-center gap-2 rounded-[4px] border font-mono-ui text-xs transition-colors cursor-pointer",
                active
                  ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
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
        <Surface elevated className="px-4 py-2.5 text-xs text-[var(--text-1)] flex items-center justify-between">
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

      {/* TAB 1: VERIFIED PERSONAL BIOLOGY LEDGER */}
      {tab === "ledger" ? (
        <div className="space-y-4">
          {completedTrials.length === 0 ? (
            <EmptyState
              title="No verified discoveries yet"
              description="Complete an N-of-1 trial (or load the sample Open Vault) to build your evidence-backed Personal Biology Ledger."
              action={
                <div className="flex gap-2">
                  <Button variant="primary" size="sm" onClick={handleLoadSamplePack}>
                    <Sparkles className="w-3.5 h-3.5" /> Load Sample Vault
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setTab("trials")}>
                    Start a Trial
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
                  <Surface key={trial.id} className="p-5 space-y-4">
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
                            {formatVerdictLabel(p.verdict)}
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
                          P(helps) {pct}% · n = {p.totalPairedSamples}
                        </div>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4 items-center">
                      <div>
                        <div className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] mb-1.5">
                          90% Bayesian Credible Interval ({p.comparisonMode.replace(/_/g, " ")})
                        </div>
                        <CredibleIntervalBar
                          low={p.credibleInterval90[0]}
                          high={p.credibleInterval90[1]}
                          mean={p.posteriorMean}
                          higherIsBetter={trial.higher_is_better}
                        />
                      </div>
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

      {/* TAB 2: N-OF-1 CAUSAL TRIAL ENGINE */}
      {tab === "trials" ? (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-light text-[var(--text-1)]">
                Active N-of-1 Trials
              </h3>
              <p className="text-xs text-[var(--text-2)]">
                Log daily ON/OFF adherence with confounder tags. Posteriors update deterministically in TypeScript.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={handleProposeTrial}
              disabled={busyKey === "propose"}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {busyKey === "propose" ? "Thinking…" : "Propose Next Trial (Sarvam 105B)"}
            </Button>
          </div>

          {proposal ? (
            <Surface elevated className="p-4 space-y-3 border-[var(--border-strong)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge>{proposal.aiGenerated ? `Proposed by ${proposal.modelUsed}` : "Suggested Protocol"}</Badge>
                  </div>
                  <h4 className="font-display text-lg font-light text-[var(--text-1)] mt-1">
                    {proposal.title}
                  </h4>
                  <p className="text-xs text-[var(--text-2)] mt-1">{proposal.rationale}</p>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => startProtocolTrial(proposal)}
                >
                  <Play className="w-3.5 h-3.5" /> Start Trial
                </Button>
              </div>
            </Surface>
          ) : null}

          {/* Check-in Controls */}
          {activeTrials.length > 0 ? (
            <Surface className="p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="w-44">
                  <FieldLabel htmlFor="checkin-date">Check-in Date</FieldLabel>
                  <Input
                    id="checkin-date"
                    type="date"
                    value={checkinDate}
                    onChange={(e) => setCheckinDate(e.target.value)}
                  />
                </div>
                <div className="flex-1">
                  <FieldLabel>Confounder Tags (optional)</FieldLabel>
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
                            "px-2 py-1 rounded-[3px] border font-mono-ui text-[10px] cursor-pointer",
                            on
                              ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                              : "border-[var(--border)] text-[var(--text-2)] hover:text-[var(--text-1)]"
                          )}
                        >
                          {tag.replace(/_/g, " ")}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Surface>
          ) : null}

          <div className="grid gap-4">
            {activeTrials.map((trial) => {
              const p = trial.posterior;
              const pct = Math.round(p.probabilityHelps * 100);
              return (
                <Surface key={trial.id} className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-display text-xl font-light text-[var(--text-1)]">
                          {trial.title}
                        </h4>
                        <Badge>{formatVerdictLabel(p.verdict)}</Badge>
                      </div>
                      <p className="text-xs text-[var(--text-2)] mt-1">
                        {trial.intervention_label} → {trial.outcome_metric.replace(/_/g, " ")} (lag +{trial.lag_days}d)
                      </p>
                    </div>
                    <div className="font-mono-ui text-xs text-[var(--text-2)]">
                      {p.onSamples} ON · {p.offSamples} OFF · P(helps) {pct}%
                    </div>
                  </div>

                  <CredibleIntervalBar
                    low={p.credibleInterval90[0]}
                    high={p.credibleInterval90[1]}
                    mean={p.posteriorMean}
                    higherIsBetter={trial.higher_is_better}
                  />

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => logTrialCheckin(trial.id, true)}
                      disabled={busyKey === `checkin-${trial.id}`}
                    >
                      Log ON ({checkinDate})
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => logTrialCheckin(trial.id, false)}
                      disabled={busyKey === `checkin-${trial.id}`}
                    >
                      Log OFF ({checkinDate})
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => completeTrial(trial.id)}
                      disabled={busyKey === `complete-${trial.id}`}
                      className="sm:ml-auto"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {busyKey === `complete-${trial.id}` ? "Computing…" : "Complete & Verify"}
                    </Button>
                  </div>
                </Surface>
              );
            })}
          </div>

          <div className="space-y-3 pt-2">
            <h3 className="font-display text-lg font-light text-[var(--text-1)]">
              Curated Protocol Library (Bayesian Priors)
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {initialData.protocols.map((proto) => (
                <Surface key={proto.key} className="p-4 flex flex-col justify-between gap-3">
                  <div>
                    <Badge>{proto.outcomeMetric.replace(/_/g, " ")}</Badge>
                    <h4 className="font-display text-lg font-light text-[var(--text-1)] mt-2">
                      {proto.title}
                    </h4>
                    <p className="text-xs text-[var(--text-2)] mt-1">{proto.evidenceNote}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => startProtocolTrial(proto)}
                    disabled={busyKey === `start-${proto.key}`}
                  >
                    <Plus className="w-3.5 h-3.5" /> Start 14-Day Trial
                  </Button>
                </Surface>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 3: OPEN HEALTH VAULT & LAB BIOMARKERS */}
      {tab === "vault" ? (
        <div className="space-y-6">
          <Surface className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-light text-[var(--text-1)]">
                  Hardware-Agnostic Importer
                </h3>
                <p className="text-xs text-[var(--text-2)]">
                  Bring sleep, HRV, RHR, steps, or lab biomarkers from Apple Health, Garmin, Oura, WHOOP, Health Connect, or Open JSON.
                </p>
              </div>
              <a
                href="/api/settings/export"
                download="grit-open-vault.json"
                className="inline-flex items-center gap-2 h-8 px-3 rounded-[4px] border border-[var(--border)] font-mono-ui text-xs text-[var(--text-1)] hover:border-[var(--border-strong)]"
              >
                <Download className="w-3.5 h-3.5" /> Export Vault JSON
              </a>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="import-source">Source</FieldLabel>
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
                  <option value="health_connect">Health Connect</option>
                  <option value="grit_open_json">GRIT Open JSON Bundle</option>
                  <option value="lab_biomarkers">Lab Biomarkers</option>
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="import-format">Format</FieldLabel>
                <Select
                  id="import-format"
                  value={importFormat}
                  onChange={(e) => setImportFormat(e.target.value as "csv" | "json")}
                >
                  <option value="csv">CSV</option>
                  <option value="json">JSON</option>
                </Select>
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="import-payload">Paste CSV / JSON Rows</FieldLabel>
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
                {busyKey === "import" ? "Importing…" : "Import into Vault"}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleLoadSamplePack}
                disabled={busyKey === "sample-pack"}
              >
                <Sparkles className="w-3.5 h-3.5" /> Load 1-Click Sample Pack
              </Button>
              {lastImportResult ? (
                <span className="font-mono-ui text-[11px] text-[var(--text-2)]">
                  Imported: {lastImportResult.sleepImported} sleep ·{" "}
                  {lastImportResult.activitiesImported} activity ·{" "}
                  {lastImportResult.bodyMetricsImported} biometrics ·{" "}
                  {lastImportResult.biomarkersImported} labs
                </span>
              ) : null}
            </div>
          </Surface>

          {/* Lab Biomarkers */}
          <Surface className="p-5 space-y-4">
            <h3 className="font-display text-lg font-light text-[var(--text-1)]">
              Lab Biomarkers
            </h3>
            <form onSubmit={handleAddBiomarker} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
              <div className="col-span-2 sm:col-span-2">
                <FieldLabel htmlFor="bm-name">Marker</FieldLabel>
                <Input
                  id="bm-name"
                  placeholder="e.g. HbA1c, ApoB, Vitamin D"
                  value={bmName}
                  onChange={(e) => setBmName(e.target.value)}
                />
              </div>
              <div>
                <FieldLabel htmlFor="bm-val">Value</FieldLabel>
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
                <Plus className="w-3.5 h-3.5" /> Add
              </Button>
              <div className="col-span-1 sm:col-span-1">
                <FieldLabel htmlFor="bm-low">Ref Low</FieldLabel>
                <Input
                  id="bm-low"
                  type="number"
                  step="any"
                  value={bmLow}
                  onChange={(e) => setBmLow(e.target.value)}
                />
              </div>
              <div className="col-span-1 sm:col-span-1">
                <FieldLabel htmlFor="bm-high">Ref High</FieldLabel>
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
              <p className="text-xs text-[var(--text-muted)]">No lab biomarkers logged yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] font-mono-ui text-[10px] uppercase text-[var(--text-muted)] text-left">
                      <th className="py-2 pr-3">Marker</th>
                      <th className="py-2 pr-3">Value</th>
                      <th className="py-2 pr-3">Ref Range</th>
                      <th className="py-2 pr-3">Flag</th>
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
                            {b.flag ?? "unflagged"}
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

      {/* TAB 4: READ-ONLY SCOPED MCP SERVER */}
      {tab === "mcp" ? (
        <div className="space-y-6">
          <Surface className="p-5 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[var(--text-1)] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-lg font-light text-[var(--text-1)]">
                  Read-Only Scoped MCP Server
                </h3>
                <p className="text-xs text-[var(--text-2)] mt-0.5">
                  Connect Claude, ChatGPT, Gemini, a coach, or a physician to your verified biology via{" "}
                  <code className="font-mono-ui text-[11px] text-[var(--text-1)]">/api/mcp</code>. Tokens are SHA-256 hashed, strictly read-only, and exclude journals/body metrics unless opted in.
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateToken} className="space-y-3 border-t border-[var(--border)] pt-4">
              <div className="grid sm:grid-cols-3 gap-3 items-end">
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="mcp-label">Token Label</FieldLabel>
                  <Input
                    id="mcp-label"
                    value={tokenLabel}
                    onChange={(e) => setTokenLabel(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="primary" size="md" disabled={busyKey === "create-token"}>
                  <KeyRound className="w-3.5 h-3.5" /> Create Token
                </Button>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-[var(--text-2)]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowJournal}
                    onChange={(e) => setAllowJournal(e.target.checked)}
                  />
                  Allow private journal count (default OFF)
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowBodyMetrics}
                    onChange={(e) => setAllowBodyMetrics(e.target.checked)}
                  />
                  Allow body metrics (default OFF)
                </label>
              </div>
            </form>

            {newlyCreatedToken ? (
              <Surface elevated className="p-3 space-y-2 border-[var(--border-strong)]">
                <div className="font-mono-ui text-[10px] uppercase text-[var(--text-muted)]">
                  Copy token now (shown once)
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
                      <span className="font-mono-ui text-[11px] text-[var(--text-muted)] ml-2">
                        {tok.token_prefix}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{tok.revoked_at ? "Revoked" : "Read-Only"}</Badge>
                      {!tok.revoked_at ? (
                        <Button size="sm" variant="ghost" onClick={() => handleRevokeToken(tok.id)}>
                          Revoke
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  MCP Client Configuration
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
          </Surface>

          {/* Live In-App MCP Inspector */}
          <Surface className="p-5 space-y-4">
            <div>
              <h3 className="font-display text-lg font-light text-[var(--text-1)]">
                Live MCP Tool Inspector
              </h3>
              <p className="text-xs text-[var(--text-2)]">
                Preview exactly what an external AI agent or doctor receives — compressed, verified, privacy-scoped, and optionally bilingual via Sarvam Translate.
              </p>
            </div>
            <div className="grid sm:grid-cols-3 gap-3 items-end">
              <div>
                <FieldLabel htmlFor="inspect-tool">MCP Tool</FieldLabel>
                <Select
                  id="inspect-tool"
                  value={inspectTool}
                  onChange={(e) => setInspectTool(e.target.value as typeof inspectTool)}
                >
                  <option value="get_verified_biology_ledger">get_verified_biology_ledger</option>
                  <option value="get_active_trials">get_active_trials</option>
                  <option value="get_vault_summary">get_vault_summary</option>
                  <option value="get_clinical_brief">get_clinical_brief</option>
                </Select>
              </div>
              <div>
                <FieldLabel htmlFor="inspect-lang">Language (Sarvam Translate)</FieldLabel>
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
                {busyKey === "inspect-mcp" ? "Running…" : "Run Tool Call"}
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

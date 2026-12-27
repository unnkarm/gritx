"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Send, Square, Volume2, VolumeX, X, Check, Globe } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils/cn";
import { useGrit } from "@/components/layout/GritContext";
import { AudioReactiveOrb } from "@/components/ui/AudioReactiveOrb";
import { playMicroChime, startAudioAmplitudeMeter } from "@/lib/utils/motion";
import type { VoiceAction } from "@/lib/ai/sarvam";
import { getSarvamLanguage, SARVAM_LANGUAGES } from "@/lib/ai/sarvam-languages";

type AgentState = "idle" | "listening" | "transcribing" | "thinking" | "speaking";

interface VoiceMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  languageCode?: string;
  action?: VoiceAction | null;
  actionSaved?: boolean;
}

interface VoiceStatus {
  configured: boolean;
  llmModel: string;
  sttModel: string;
  ttsModel: string;
}

async function saveVoiceAction(action: VoiceAction): Promise<void> {
  let res: Response;
  if (action.kind === "water") {
    res = await fetch("/api/nutrition/water", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(action.data),
    });
  } else if (action.kind === "sleep") {
    res = await fetch("/api/sleep", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...action.data, source: "ai_nl" }),
    });
  } else if (action.kind === "activity") {
    res = await fetch("/api/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...action.data, source: "ai_nl" }),
    });
  } else if (action.kind === "meal") {
    res = await fetch("/api/nutrition/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...action.data,
        source: "ai_nl",
        is_estimate: true,
        items: action.data.items.map((item) => ({ ...item, is_estimate: true })),
      }),
    });
  } else if (action.kind === "habit") {
    res = await fetch("/api/habits/toggle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        habit_id: action.data.habit_id,
        completed_date: action.data.completed_date,
        status: action.data.status,
      }),
    });
  } else if (action.kind === "trial_checkin") {
    res = await fetch(`/api/trials/${action.data.trial_id}/checkin`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        checkin_date: action.data.checkin_date,
        adhered: action.data.adhered,
        confounders: action.data.confounders ?? [],
        notes: action.data.notes ?? null,
        source: "voice",
      }),
    });
  } else if (action.kind === "start_trial") {
    res = await fetch("/api/trials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(action.data),
    });
  } else if (action.kind === "complete_trial") {
    res = await fetch(`/api/trials/${action.data.trial_id}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
  } else {
    res = await fetch("/api/mind", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: action.kind, data: action.data }),
    });
  }

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || "Failed to save voice log.");
  }
}

export function GritVoiceAgent() {
  const router = useRouter();
  const pathname = usePathname();
  const { preferences, refreshSettings } = useGrit();

  const [open, setOpen] = useState(false);
  const [state, setState] = useState<AgentState>("idle");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [selectedLanguage, setSelectedLanguage] = useState<string>(preferences.assistant_language);
  const [status, setStatus] = useState<VoiceStatus | null>(null);
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [amplitude, setAmplitude] = useState<number>(0);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const stopMeterRef = useRef<(() => void) | null>(null);
  const recordingTimerRef = useRef<number | null>(null);
  const discardOnStopRef = useRef<boolean>(false);

  const stopRecordingTimer = useCallback(() => {
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setRecordingSeconds(0);
  }, []);

  const stopAudioMeter = useCallback(() => {
    if (stopMeterRef.current) {
      stopMeterRef.current();
      stopMeterRef.current = null;
    }
    setAmplitude(0);
  }, []);

  useEffect(() => {
    setSelectedLanguage(preferences.assistant_language);
  }, [preferences.assistant_language]);

  const handleLanguageChange = async (code: string) => {
    const previousLanguage = selectedLanguage;
    setSelectedLanguage(code);
    try {
      const response = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: { assistant_language: code } }),
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(result.error || "Could not update the assistant language.");
      }
      await refreshSettings();
      setError(null);
    } catch (err) {
      setSelectedLanguage(previousLanguage);
      setError(err instanceof Error ? err.message : "Could not update the assistant language.");
    }
  };

  const activeLanguage = getSarvamLanguage(selectedLanguage);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const sessionIdRef = useRef<string>(
    `grit-voice-${Math.random().toString(36).slice(2, 10)}`
  );
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const stopPlayback = useCallback(() => {
    stopAudioMeter();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, [stopAudioMeter]);

  const stopMicStream = useCallback(() => {
    stopAudioMeter();
    stopRecordingTimer();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, [stopAudioMeter, stopRecordingTimer]);

  useEffect(() => {
    return () => {
      discardOnStopRef.current = true;
      const rec = mediaRecorderRef.current;
      if (rec && rec.state === "recording") {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      }
      stopPlayback();
      stopMicStream();
    };
  }, [stopPlayback, stopMicStream]);

  // Ensure closing the dialog never leaves a live microphone open
  useEffect(() => {
    if (!open && mediaRecorderRef.current?.state === "recording") {
      discardOnStopRef.current = true;
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
      stopMicStream();
      setState("idle");
    }
  }, [open, stopMicStream]);

  useEffect(() => {
    if (!open) return;
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, state, open]);

  useEffect(() => {
    const onOpenVoice = (e: Event) => {
      const detail = (e as CustomEvent<{ prompt?: string }>).detail;
      setOpen(true);
      if (detail?.prompt) {
        setInputText(detail.prompt);
      }
    };
    window.addEventListener("grit:open-voice", onOpenVoice);
    return () => window.removeEventListener("grit:open-voice", onOpenVoice);
  }, []);

  useEffect(() => {
    if (!open || status !== null) return;
    fetch("/api/voice/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setStatus(data as VoiceStatus);
      })
      .catch(() => undefined);
  }, [open, status]);

  const speakReply = useCallback(
    async (text: string, languageCode?: string) => {
      if (!autoSpeak || !text.trim()) {
        setState("idle");
        return;
      }
      stopPlayback();
      setState("speaking");
      try {
        const res = await fetch("/api/voice/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, languageCode }),
        });
        if (!res.ok) {
          setState("idle");
          return;
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        stopMeterRef.current = startAudioAmplitudeMeter(audio, setAmplitude);
        audio.onended = () => {
          stopPlayback();
          setState("idle");
        };
        audio.onerror = () => {
          stopPlayback();
          setState("idle");
        };
        await audio.play();
      } catch {
        stopPlayback();
        setState("idle");
      }
    },
    [autoSpeak, stopPlayback]
  );

  const sendMessage = useCallback(
    async (rawText: string, languageCode?: string) => {
      const text = rawText.trim();
      if (!text) {
        setState("idle");
        return;
      }
      setError(null);

      const effectiveLang = languageCode || selectedLanguage || "en-IN";
      const userMsg: VoiceMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text,
        languageCode: effectiveLang,
      };
      const historyPayload = messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.text,
      }));
      setMessages((prev) => [...prev, userMsg]);
      setInputText("");
      setState("thinking");

      try {
        const res = await fetch("/api/voice/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: historyPayload,
            languageCode: effectiveLang,
            sessionId: sessionIdRef.current,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          reply?: string;
          action?: VoiceAction | null;
          languageCode?: string;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Voice assistant request failed.");
        }

        const replyText = data.reply || "I am here whenever you are ready.";
        const replyLang = data.languageCode || effectiveLang;
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: replyText,
            languageCode: replyLang,
            action: data.action ?? null,
          },
        ]);

        await speakReply(replyText, replyLang);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not reach GRIT Voice.");
        setState("idle");
      }
    },
    [messages, selectedLanguage, speakReply]
  );

  const startListening = async () => {
    setError(null);
    stopPlayback();

    if (!preferences.ai_enabled) {
      setError("AI features are turned off in Settings.");
      return;
    }

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Microphone access is unavailable in this browser. You can type below instead.");
      return;
    }

    if (typeof MediaRecorder === "undefined") {
      setError("Voice recording is not supported in this browser. You can type below instead.");
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      mediaStreamRef.current = stream;
      discardOnStopRef.current = false;

      // Play wake chime BEFORE starting MediaRecorder so the chime isn't recorded into the clip
      playMicroChime("wake");
      await new Promise((r) => window.setTimeout(r, 120));

      if (!mediaStreamRef.current) return;
      stopMeterRef.current = startAudioAmplitudeMeter(stream, setAmplitude);

      const candidateMimeTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
        "audio/ogg",
      ];
      const mimeType =
        candidateMimeTypes.find((type) => {
          try {
            return MediaRecorder.isTypeSupported(type);
          } catch {
            return false;
          }
        }) ?? "";

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        const shouldDiscard = discardOnStopRef.current;
        discardOnStopRef.current = false;
        stopMicStream();

        const rawMime = (recorder.mimeType || mimeType || "audio/webm").split(";")[0].trim().toLowerCase();
        const ext = rawMime.includes("mp4") || rawMime.includes("m4a")
          ? "m4a"
          : rawMime.includes("ogg")
            ? "ogg"
            : rawMime.includes("wav")
              ? "wav"
              : "webm";
        const cleanMime = rawMime.startsWith("audio/") ? rawMime : "audio/webm";
        const audioBlob = new Blob(chunksRef.current, { type: cleanMime });
        chunksRef.current = [];
        mediaRecorderRef.current = null;

        if (shouldDiscard) {
          setState("idle");
          return;
        }

        if (audioBlob.size < 400) {
          setError("Recording was too short. Speak for a moment, then tap to stop.");
          setState("idle");
          return;
        }

        setState("transcribing");
        try {
          const form = new FormData();
          form.append("audio", audioBlob, `grit-voice.${ext}`);
          form.append(
            "mode",
            selectedLanguage === "en-IN" || selectedLanguage === "hi-IN"
              ? "codemix"
              : "transcribe"
          );
          form.append("languageCode", selectedLanguage);

          const res = await fetch("/api/voice/transcribe", { method: "POST", body: form });
          const data = (await res.json().catch(() => ({}))) as {
            transcript?: string;
            language_code?: string | null;
            error?: string;
          };
          if (!res.ok) {
            throw new Error(data.error || "Transcription failed.");
          }
          if (!data.transcript?.trim()) {
            setError("No speech detected. Try speaking closer to the mic.");
            setState("idle");
            return;
          }
          await sendMessage(data.transcript, data.language_code ?? selectedLanguage);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not transcribe audio.");
          setState("idle");
        }
      };

      // Use 250ms timeslice so Safari/iOS/short recordings reliably flush chunks
      recorder.start(250);
      setState("listening");
      setRecordingSeconds(0);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          if (next >= 60 && mediaRecorderRef.current?.state === "recording") {
            mediaRecorderRef.current.stop();
          }
          return next;
        });
      }, 1000);
    } catch {
      stopMicStream();
      setError("Microphone permission was denied. Allow mic access or type below.");
      setState("idle");
    }
  };

  const stopListening = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "recording") {
      try {
        recorder.requestData();
      } catch {
        // ignore if unsupported in current state
      }
      recorder.stop();
    } else {
      stopMicStream();
      setState("idle");
    }
  };

  const handleOrbClick = () => {
    if (state === "listening") {
      stopListening();
    } else if (state === "speaking") {
      stopPlayback();
      setState("idle");
    } else if (state === "idle") {
      void startListening();
    }
  };

  const handleConfirmAction = async (msgId: string, action: VoiceAction) => {
    setSavingId(msgId);
    setError(null);
    try {
      await saveVoiceAction(action);
      playMicroChime("confirm");
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, actionSaved: true } : m))
      );
      window.dispatchEvent(new CustomEvent("grit:data-updated"));
      window.dispatchEvent(new CustomEvent("grit:beam-update", { detail: { kind: action.kind } }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save entry.");
    } finally {
      setSavingId(null);
    }
  };

  const formattedDuration = `0:${String(recordingSeconds).padStart(2, "0")}`;
  const stateLabel =
    state === "listening"
      ? `Listening ${formattedDuration} · tap to finish`
      : state === "transcribing"
        ? "Transcribing with Saaras v4…"
        : state === "thinking"
          ? "Thinking with Sarvam 105B…"
          : state === "speaking"
            ? "Speaking… tap to stop"
            : "Tap orb to speak";

  return (
    <>
      {/* Floating Voice Orb Trigger (hidden on Home where the centered orb lives) */}
      {!open && pathname !== "/" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open GRIT Voice Assistant"
          title="GRIT Voice (Sarvam AI)"
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 h-12 w-12 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] border border-[var(--border-strong)] shadow-[0_10px_30px_rgba(0,0,0,0.28)] flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
        >
          <Mic className="w-4 h-4 stroke-[1.9]" />
        </button>
      ) : null}

      {/* Jarvis Voice Drawer */}
      {open ? (
        <div
          role="dialog"
          aria-label="GRIT Voice Assistant"
          className="fixed bottom-16 right-3 left-3 sm:left-auto sm:w-[370px] md:bottom-6 md:right-6 z-50 rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface-1)] shadow-[0_24px_64px_rgba(0,0,0,0.42)] flex flex-col overflow-hidden max-h-[78vh]"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2 bg-[var(--surface-2)]">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[var(--text-1)]" />
                <span className="font-display text-base font-light text-[var(--text-1)]">
                  GRIT Voice
                </span>
              </div>
              <div className="font-mono-ui text-[10px] text-[var(--text-muted)] truncate">
                {status?.llmModel || "sarvam-105b-conversations"}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (autoSpeak) stopPlayback();
                  setAutoSpeak((v) => !v);
                }}
                aria-label={autoSpeak ? "Mute voice replies" : "Enable voice replies"}
                title={autoSpeak ? "Voice replies on" : "Voice replies muted"}
                className="h-7 w-7 rounded-[4px] border border-[var(--border)] flex items-center justify-center text-[var(--text-2)] hover:text-[var(--text-1)] cursor-pointer"
              >
                {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopListening();
                  stopPlayback();
                  setOpen(false);
                }}
                aria-label="Close voice assistant"
                className="h-7 w-7 rounded-[4px] border border-[var(--border)] flex items-center justify-center text-[var(--text-2)] hover:text-[var(--text-1)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Language Bar (10 Indian languages + English India) */}
          <div className="px-4 py-2 border-b border-[var(--border)] bg-[var(--surface-1)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] shrink-0">
              <Globe className="w-3 h-3" />
              <span>Language</span>
            </div>
            <select
              aria-label="Voice assistant language"
              value={selectedLanguage}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="h-7 max-w-[210px] px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border)] text-[11px] text-[var(--text-1)] focus:outline-none focus:border-[var(--text-1)] cursor-pointer"
            >
              {SARVAM_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel} · {lang.label}
                </option>
              ))}
            </select>
          </div>

          {/* Setup Banner if key missing */}
          {status && !status.configured ? (
            <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--text-2)] leading-relaxed">
              Add <code className="font-mono-ui text-[var(--text-1)]">SARVAM_API_KEY</code> to your
              environment variables (and redeploy/restart) to activate voice conversations.
            </div>
          ) : null}

          {/* Central Audio-Reactive Orb */}
          <div className="py-5 px-4 border-b border-[var(--border)] flex flex-col items-center justify-center gap-2.5 bg-[var(--bg)]">
            <AudioReactiveOrb
              state={state}
              amplitude={amplitude}
              size="lg"
              onClick={handleOrbClick}
              disabled={state === "transcribing" || state === "thinking"}
              ariaLabel={state === "listening" ? "Stop listening" : "Start voice command"}
            />
            <div className="font-mono-ui text-[11px] text-[var(--text-2)]">{stateLabel}</div>
          </div>

          {/* Conversation Feed */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-[120px] max-h-[260px]">
            {messages.length === 0 ? (
              <div className="space-y-2.5 py-2">
                <div className="text-[11px] text-[var(--text-muted)] text-center leading-relaxed">
                  Fitness &amp; habit voice coach in{" "}
                  <span className="text-[var(--text-1)]">{activeLanguage.label}</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  {activeLanguage.samplePrompts.map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      disabled={state !== "idle"}
                      onClick={() => void sendMessage(sample, selectedLanguage)}
                      className="text-left px-2.5 py-1.5 rounded-[4px] border border-[var(--border)] bg-[var(--bg)] text-[11px] text-[var(--text-2)] hover:text-[var(--text-1)] hover:border-[var(--border-strong)] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      &ldquo;{sample}&rdquo;
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "space-y-2",
                  msg.role === "user" ? "flex flex-col items-end" : "flex flex-col items-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[88%] rounded-[6px] px-3 py-2 text-xs leading-relaxed border",
                    msg.role === "user"
                      ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)]"
                      : "bg-[var(--surface-2)] text-[var(--text-1)] border-[var(--border)]"
                  )}
                >
                  <div
                    lang={msg.languageCode}
                    dir="auto"
                    className="break-words whitespace-pre-wrap"
                  >
                    {msg.text}
                  </div>
                  {msg.languageCode && msg.languageCode !== "en-IN" ? (
                    <div
                      className={cn(
                        "font-mono-ui text-[9px] mt-1",
                        msg.role === "user" ? "opacity-70" : "text-[var(--text-muted)]"
                      )}
                    >
                      {getSarvamLanguage(msg.languageCode).nativeLabel} · {msg.languageCode}
                    </div>
                  ) : null}
                </div>

                {msg.action ? (
                  <div
                    className={cn(
                      "w-full max-w-[92%] border border-[var(--border-strong)] bg-[var(--bg)] rounded-[4px] p-2.5 space-y-2 transition-all",
                      msg.actionSaved && "action-beam-confirmed border-[var(--border)] bg-[var(--surface-2)]/60"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-ui text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                        Ready to log · {msg.action.kind}
                      </span>
                      {msg.action.kind === "meal" ? (
                        <span className="font-mono-ui text-[9px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                          Estimate · review before saving
                        </span>
                      ) : null}
                      {msg.languageCode ? (
                        <span className="font-mono-ui text-[9px] text-[var(--text-muted)]">
                          {msg.languageCode}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-[var(--text-1)]">{msg.action.summary}</p>
                    {msg.actionSaved ? (
                      <div className="inline-flex items-center gap-1.5 font-mono-ui text-[11px] text-[var(--text-2)]">
                        <Check className="w-3.5 h-3.5" />
                        <span>Saved to GRIT</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={savingId === msg.id}
                        onClick={() => handleConfirmAction(msg.id, msg.action!)}
                        className="h-7 px-3 rounded-[4px] bg-[var(--accent)] text-[var(--accent-fg)] font-mono-ui text-[11px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
                      >
                        {savingId === msg.id ? "Saving…" : "Confirm & Save"}
                      </button>
                    )}
                  </div>
                ) : null}
              </div>
            ))}
            <div ref={scrollEndRef} />
          </div>

          {error ? (
            <div className="px-4 py-2 border-t border-[var(--border)] bg-[var(--surface-2)] text-[11px] text-[var(--text-1)]">
              {error}
            </div>
          ) : null}

          {/* Text Input Fallback */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(inputText, selectedLanguage);
            }}
            className="p-2.5 border-t border-[var(--border)] bg-[var(--surface-1)] flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={state === "thinking" || state === "transcribing"}
              placeholder="Or type to GRIT Voice…"
              className="flex-1 h-8 px-2.5 rounded-[4px] bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--text-1)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--text-1)]"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || state === "thinking" || state === "transcribing"}
              aria-label="Send message"
              className="h-8 w-8 rounded-[4px] bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      ) : null}
    </>
  );
}

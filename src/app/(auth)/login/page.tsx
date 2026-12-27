"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, FieldLabel, Input, Surface } from "@/components/ui/primitives";
import { GritLogoMark } from "@/components/ui/GritLogo";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "signup") {
      setMode("signup");
    }
    if (params.get("error") === "auth_callback_failed") {
      setError("Email confirmation link expired or is invalid. Please sign in or try again.");
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          ...(mode === "signup" && displayName.trim() ? { displayName: displayName.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
        return;
      }
      if (data.requiresEmailConfirmation) {
        setNotice("Account created. Check your email inbox to confirm your address before signing in.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-1)] flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <GritLogoMark className="w-9 h-9" inverted />
            <div className="font-mono-ui text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Health advice, proven on you.
            </div>
          </div>
          <h1 className="font-display text-5xl font-light tracking-tight text-[var(--text-1)]">
            GRIT
          </h1>
          <p className="font-serif-editorial text-sm text-[var(--text-2)] leading-relaxed">
            Know yourself. Track your progress. <em className="italic">Stay consistent.</em>
          </p>
        </div>

        <Surface className="p-6 space-y-5">
          <div className="grid grid-cols-2 border border-[var(--border)] rounded-[4px] p-0.5 bg-[var(--bg)]">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`h-8 font-mono-ui text-xs rounded-[3px] cursor-pointer ${
                mode === "login"
                  ? "bg-[var(--surface-2)] text-[var(--text-1)]"
                  : "text-[var(--text-muted)]"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`h-8 font-mono-ui text-xs rounded-[3px] cursor-pointer ${
                mode === "signup"
                  ? "bg-[var(--surface-2)] text-[var(--text-1)]"
                  : "text-[var(--text-muted)]"
              }`}
            >
              Create space
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" ? (
              <div>
                <FieldLabel htmlFor="displayName">Name</FieldLabel>
                <Input
                  id="displayName"
                  type="text"
                  placeholder="How GRIT addresses you"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            ) : null}

            <div>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <FieldLabel htmlFor="password" hint={mode === "signup" ? "Min 8 chars" : undefined}>
                Password
              </FieldLabel>
              <Input
                id="password"
                type="password"
                required
                minLength={mode === "signup" ? 8 : 6}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error ? (
              <div className="border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-1)]">
                {error}
              </div>
            ) : null}

            {notice ? (
              <div className="border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-2)]">
                {notice}
              </div>
            ) : null}

            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
              {loading
                ? "Working..."
                : mode === "login"
                  ? "Enter GRIT"
                  : "Initialize Private Space"}
            </Button>
          </form>
        </Surface>

        <p className="font-mono-ui text-[11px] text-[var(--text-muted)] leading-relaxed flex items-center justify-between gap-4">
          <span>Private by design. No public profiles, social feeds, or third-party tracking.</span>
          <Link href="/" className="shrink-0 underline underline-offset-4 hover:text-[var(--text-1)]">
            Home
          </Link>
        </p>
      </div>
    </div>
  );
}

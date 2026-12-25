"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { Button, Surface } from "@/components/ui/primitives";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("GRIT runtime error:", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-1)] flex items-center justify-center p-6">
      <Surface className="w-full max-w-md p-6 space-y-4">
        <div className="font-mono-ui text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
          GRIT · Unexpected Error
        </div>
        <h1 className="font-display text-3xl font-light tracking-tight">Something went wrong.</h1>
        <p className="text-xs text-[var(--text-2)] leading-relaxed">
          {error.message || "An unexpected error occurred while loading your workspace."}
        </p>
        {error.digest ? (
          <p className="font-mono-ui text-[10px] text-[var(--text-muted)]">
            Reference: {error.digest}
          </p>
        ) : null}
        <div className="flex items-center gap-2 pt-2">
          <Button type="button" variant="primary" onClick={() => reset()}>
            Try again
          </Button>
          <Link
            href="/"
            className="inline-flex items-center justify-center h-9 px-4 rounded-[4px] border border-[var(--border)] font-mono-ui text-xs text-[var(--text-1)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-2)]"
          >
            Return home
          </Link>
        </div>
      </Surface>
    </div>
  );
}

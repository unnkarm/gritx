import Link from "next/link";
import { Surface } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-1)] flex items-center justify-center p-6">
      <Surface className="w-full max-w-md p-6 space-y-4">
        <div className="font-mono-ui text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
          GRIT · 404
        </div>
        <h1 className="font-display text-3xl font-light tracking-tight">Page not found.</h1>
        <p className="text-xs text-[var(--text-2)] leading-relaxed">
          The requested page does not exist or has been moved.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center h-9 px-4 rounded-[4px] bg-[var(--accent)] text-[var(--accent-fg)] border border-[var(--accent)] font-mono-ui text-xs font-medium hover:opacity-90"
          >
            Return to Overview
          </Link>
        </div>
      </Surface>
    </div>
  );
}

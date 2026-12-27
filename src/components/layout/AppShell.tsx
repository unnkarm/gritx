"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Brain,
  CheckSquare,
  ChevronRight,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Utensils,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useTheme } from "./ThemeProvider";
import { useGrit } from "./GritContext";
import { QuickAddModal } from "@/components/quick-add/QuickAddModal";
import { GritLogoMark } from "@/components/ui/GritLogo";
import { GritVoiceAgent } from "@/components/voice/GritVoiceAgent";
import { PersonalizationSetup } from "./PersonalizationSetup";

export const PRIMARY_NAV = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/biology", label: "Playbook", icon: FlaskConical },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export const SECONDARY_NAV = [
  { href: "/sleep", label: "Sleep", icon: Moon },
  { href: "/nutrition", label: "Nutrition", icon: Utensils },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/mind", label: "Mind", icon: Brain },
  { href: "/recovery", label: "Recovery", icon: HeartPulse },
  { href: "/habits", label: "Habits", icon: CheckSquare },
  { href: "/insights", label: "Insights", icon: Sparkles },
] as const;

export const NAV_ITEMS = [...PRIMARY_NAV, ...SECONDARY_NAV] as const;

const MOBILE_PRIMARY = PRIMARY_NAV;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { profile, preferences, setQuickAddOpen } = useGrit();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const onSecondaryRoute = SECONDARY_NAV.some((item) => pathname.startsWith(item.href));
  const [logsExpanded, setLogsExpanded] = useState(onSecondaryRoute);

  useEffect(() => {
    if (onSecondaryRoute) setLogsExpanded(true);
  }, [onSecondaryRoute]);

  useEffect(() => {
    if (preferences.theme === "dark" || preferences.theme === "light" || preferences.theme === "system") {
      setTheme(preferences.theme);
    }
  }, [preferences.theme, setTheme]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const toggleTheme = async () => {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferences: { theme: next } }),
    }).catch(() => undefined);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-1)] flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-[var(--border)] bg-[var(--surface-1)]">
        <div className="px-5 py-5 border-b border-[var(--border)] flex items-center justify-between">
          <Link href="/" className="group flex items-center gap-2.5">
            <GritLogoMark className="w-8 h-8" inverted={resolvedTheme === "dark"} />
            <div>
              <div className="font-display text-2xl font-light tracking-tight text-[var(--text-1)] leading-none">
                GRIT
              </div>
              <div className="font-mono-ui text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)] mt-1">
                Body &amp; Mind OS
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="p-1.5 border border-[var(--border)] rounded-[4px] text-[var(--text-2)] hover:text-[var(--text-1)] hover:border-[var(--border-strong)] cursor-pointer"
          >
            {resolvedTheme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Primary Navigation">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-[4px] text-sm transition-colors border",
                  active
                    ? "bg-[var(--surface-2)] text-[var(--text-1)] border-[var(--border)] font-medium"
                    : "border-transparent text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-[var(--surface-2)]/60"
                )}
              >
                <Icon className="w-4 h-4 shrink-0 stroke-[1.75]" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {/* Quiet collapsible All logs drawer */}
          <div className="pt-4 mt-4 border-t border-[var(--border)]/60">
            <button
              type="button"
              onClick={() => setLogsExpanded((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1.5 font-mono-ui text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)] hover:text-[var(--text-1)] transition-colors cursor-pointer"
            >
              <span>All logs</span>
              <ChevronRight
                className={cn(
                  "w-3 h-3 transition-transform duration-200",
                  logsExpanded && "rotate-90"
                )}
              />
            </button>
            {logsExpanded ? (
              <div className="mt-1 space-y-0.5 dashboard-route-enter">
                {SECONDARY_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 px-3 py-1.5 rounded-[4px] text-xs transition-colors border",
                        active
                          ? "bg-[var(--surface-2)] text-[var(--text-1)] border-[var(--border)] font-medium"
                          : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-1)] hover:bg-[var(--surface-2)]/50"
                      )}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0 stroke-[1.6]" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        </nav>

        <div className="p-4 border-t border-[var(--border)] space-y-2">
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <div className="text-xs font-medium text-[var(--text-1)] truncate">
                {profile.display_name}
              </div>
              <div className="font-mono-ui text-[10px] text-[var(--text-muted)] truncate">
                {preferences.timezone}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 border border-[var(--border)] rounded-[4px] text-[var(--text-2)] hover:text-[var(--text-1)] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-30 bg-[var(--surface-1)] border-b border-[var(--border)] px-4 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <GritLogoMark className="w-6 h-6" inverted={resolvedTheme === "dark"} />
          <span className="font-display text-xl font-light text-[var(--text-1)]">GRIT</span>
          <span className="font-mono-ui text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
            OS
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true, "meal")}
            className="h-8 px-2.5 flex items-center gap-1 rounded-[4px] bg-[var(--accent)] text-[var(--accent-fg)] font-mono-ui text-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="h-8 w-8 flex items-center justify-center border border-[var(--border)] rounded-[4px] text-[var(--text-2)]"
          >
            {resolvedTheme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="h-8 w-8 flex items-center justify-center border border-[var(--border)] rounded-[4px] text-[var(--text-1)]"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="md:hidden fixed inset-x-0 top-14 bottom-14 z-40 bg-[var(--bg)] border-b border-[var(--border)] p-4 overflow-y-auto">
          <div className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-3 rounded-[4px] border text-sm",
                    active
                      ? "bg-[var(--surface-2)] text-[var(--text-1)] border-[var(--border)]"
                      : "border-transparent text-[var(--text-2)]"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
          <div className="mt-6 pt-4 border-t border-[var(--border)] flex items-center justify-between">
            <span className="text-xs text-[var(--text-2)]">{profile.display_name}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="font-mono-ui text-xs px-3 py-1.5 border border-[var(--border)] rounded-[4px]"
            >
              Sign out
            </button>
          </div>
        </div>
      ) : null}

      {/* Main Content */}
      <main className="flex-1 md:pl-60 pb-20 md:pb-12">
        <div className="dashboard-route-enter max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[var(--surface-1)] border-t border-[var(--border)] grid grid-cols-4"
        aria-label="Mobile Navigation"
      >
        {MOBILE_PRIMARY.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono-ui",
                active ? "text-[var(--text-1)]" : "text-[var(--text-muted)]"
              )}
            >
              <Icon className="w-4 h-4 stroke-[1.75]" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-mono-ui text-[var(--text-muted)]"
        >
          <Menu className="w-4 h-4 stroke-[1.75]" />
          <span>Logs</span>
        </button>
      </nav>

      <QuickAddModal />
      <GritVoiceAgent />
      <PersonalizationSetup />
    </div>
  );
}

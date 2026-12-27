"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import type { DailyGoals, Profile, UserPreferences } from "@/types/grit";

interface GritContextValue {
  user: { id: string; email: string };
  profile: Profile;
  preferences: UserPreferences;
  goals: DailyGoals;
  refreshSettings: () => Promise<void>;
  setQuickAddOpen: (open: boolean, initialTab?: string) => void;
  quickAddOpen: boolean;
  quickAddTab: string;
}

const GritContext = createContext<GritContextValue | null>(null);

export function GritProvider({
  initialUser,
  initialProfile,
  initialPreferences,
  initialGoals,
  children,
}: {
  initialUser: { id: string; email: string };
  initialProfile: Profile;
  initialPreferences: UserPreferences;
  initialGoals: DailyGoals;
  children: React.ReactNode;
}) {
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [preferences, setPreferences] = useState<UserPreferences>(initialPreferences);
  const [goals, setGoals] = useState<DailyGoals>(initialGoals);
  const [quickAddOpen, setQuickAddOpenState] = useState(false);
  const [quickAddTab, setQuickAddTab] = useState("meal");

  const refreshSettings = useCallback(async () => {
    const res = await fetch("/api/settings");
    if (!res.ok) {
      throw new Error("Failed to refresh GRIT settings.");
    }
    const data = await res.json();
    setProfile(data.profile);
    setPreferences(data.preferences);
    setGoals(data.goals);
  }, []);

  const setQuickAddOpen = useCallback((open: boolean, initialTab?: string) => {
    if (initialTab) setQuickAddTab(initialTab);
    setQuickAddOpenState(open);
  }, []);

  return (
    <GritContext.Provider
      value={{
        user: initialUser,
        profile,
        preferences,
        goals,
        refreshSettings,
        setQuickAddOpen,
        quickAddOpen,
        quickAddTab,
      }}
    >
      {children}
    </GritContext.Provider>
  );
}

export function useGrit() {
  const ctx = useContext(GritContext);
  if (!ctx) throw new Error("useGrit must be used inside GritProvider");
  return ctx;
}

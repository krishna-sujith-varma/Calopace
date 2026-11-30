import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import type { ScreenResult } from '@calopace/engine';

export interface UserProfile {
  id: string;
  date_of_birth: string;
  sex: 'male' | 'female';
  height_cm: number;
  weight_kg: number;
  target_weight_kg?: number | null;
  goal: 'fat_loss' | 'maintenance' | 'muscle_gain';
  activity_level: 'sedentary' | 'light' | 'moderate' | 'very_active' | 'athlete';
  training_days_per_week: number;
  sensitive_mode: boolean;
  is_onboarded: boolean;
}

interface AuthState {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  isOnboarded: boolean;
  sensitiveMode: boolean;
  safetyStatus: ScreenResult['status'];
  allowsCalorieTargets: boolean;
  allowsWeightTargets: boolean;
  streakDays: number;
  isProDebug: boolean;
  setSession: (session: Session | null) => void;
  setProfile: (profile: UserProfile | null) => void;
  setSafetyScreening: (result: ScreenResult) => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  setSensitiveMode: (enabled: boolean) => void;
  setStreakDays: (days: number) => void;
  setProDebug: (enabled: boolean) => void;
  signOut: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  profile: null,
  isOnboarded: false,
  sensitiveMode: false,
  safetyStatus: 'cleared',
  allowsCalorieTargets: true,
  allowsWeightTargets: true,
  streakDays: 14,
  isProDebug: false,

  setSession: (session) =>
    set({
      session,
      user: session?.user ?? null,
    }),

  setProfile: (profile) =>
    set({
      profile,
      isOnboarded: profile?.is_onboarded ?? false,
      sensitiveMode: profile?.sensitive_mode ?? false,
    }),

  setSafetyScreening: (result) =>
    set((state) => ({
      safetyStatus: result.status,
      allowsCalorieTargets: result.allowsCalorieTargets,
      allowsWeightTargets: result.allowsWeightTargets,
      sensitiveMode: result.sensitiveModeForced ? true : state.sensitiveMode,
    })),

  updateProfile: (updates) =>
    set((state) => {
      const updated = state.profile ? { ...state.profile, ...updates } : null;
      return {
        profile: updated,
        isOnboarded: updated?.is_onboarded ?? state.isOnboarded,
        sensitiveMode: updated?.sensitive_mode ?? state.sensitiveMode,
      };
    }),

  setSensitiveMode: (enabled) =>
    set((state) => ({
      sensitiveMode: enabled,
      profile: state.profile ? { ...state.profile, sensitive_mode: enabled } : null,
    })),

  setStreakDays: (days) => set({ streakDays: days }),

  setProDebug: (enabled) => set({ isProDebug: __DEV__ ? enabled : false }),

  signOut: () =>
    set({
      session: null,
      user: null,
      profile: null,
      isOnboarded: false,
      sensitiveMode: false,
      safetyStatus: 'cleared',
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
      isProDebug: false,
    }),
}));

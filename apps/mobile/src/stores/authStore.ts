import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import type { ScreenResult, Sex, TrainingLevel, WorkoutSplitId } from '@calopace/engine';
import type { AllergenType, DietType, WeighInFrequency, WeightUnit } from '@calopace/shared';

export type ConsentType = 'health_data' | 'ai_processing' | 'analytics';
export type ConsentState = Record<ConsentType, boolean>;
export type InjuryRegion = 'back' | 'shoulder' | 'knee' | 'wrist' | 'ankle';

export const EMPTY_CONSENTS: ConsentState = {
  health_data: false,
  ai_processing: false,
  analytics: false,
};

export interface UserProfile {
  id: string;
  display_name?: string | null;
  date_of_birth: string;
  sex: Sex;
  height_cm: number;
  weight_kg: number;
  target_weight_kg?: number | null;
  goal: 'fat_loss' | 'maintenance' | 'muscle_gain';
  activity_level: 'sedentary' | 'light' | 'moderate' | 'very_active' | 'athlete';
  training_days_per_week: number;
  training_experience?: TrainingLevel;
  session_minutes?: number;
  equipment?: string[];
  selected_split?: WorkoutSplitId;
  country_code?: string | null;
  diet_type?: DietType | null;
  halal_preference?: boolean;
  kosher_preference?: boolean;
  cuisines?: string[];
  allergens?: AllergenType[];
  weight_unit?: WeightUnit;
  weigh_in_frequency?: WeighInFrequency;
  weigh_in_day?: number;
  weigh_in_time?: string;
  reminder_enabled?: boolean;
  sensitive_mode: boolean;
  eating_disorder_history: boolean;
  pregnancy_or_nursing: boolean;
  medical_conditions: string[];
  injuries: InjuryRegion[];
  is_onboarded: boolean;
}

interface AuthState {
  authInitialized: boolean;
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  consents: ConsentState;
  isOnboarded: boolean;
  sensitiveMode: boolean;
  safetyStatus: ScreenResult['status'];
  safetyFlags: string[];
  safetyReason: string | null;
  allowsCalorieTargets: boolean;
  allowsWeightTargets: boolean;
  streakDays: number;
  isProDebug: boolean;
  setAuthInitialized: (initialized: boolean) => void;
  setSession: (session: Session | null) => void;
  setProfile: (profile: UserProfile | null) => void;
  setConsents: (updates: Partial<ConsentState>) => void;
  setSafetyScreening: (result: ScreenResult) => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  setSensitiveMode: (enabled: boolean) => void;
  setStreakDays: (days: number) => void;
  setProDebug: (enabled: boolean) => void;
  signOut: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  authInitialized: false,
  session: null,
  user: null,
  profile: null,
  consents: { ...EMPTY_CONSENTS },
  isOnboarded: false,
  sensitiveMode: false,
  safetyStatus: 'cleared',
  safetyFlags: [],
  safetyReason: null,
  allowsCalorieTargets: true,
  allowsWeightTargets: true,
  streakDays: 0,
  isProDebug: false,

  setAuthInitialized: (initialized) => set({ authInitialized: initialized }),

  setSession: (session) =>
    set({
      session,
      user: session?.user ?? null,
    }),

  setProfile: (profile) =>
    set((state) => {
      const forcedSensitive = Boolean(profile?.eating_disorder_history);
      const effectiveSensitive = Boolean(profile?.sensitive_mode || forcedSensitive);
      return {
        profile: profile ? { ...profile, sensitive_mode: effectiveSensitive } : null,
        isOnboarded: profile?.is_onboarded ?? false,
        sensitiveMode: profile ? effectiveSensitive : state.sensitiveMode,
      };
    }),

  setConsents: (updates) =>
    set((state) => ({
      consents: {
        ...state.consents,
        ...updates,
      },
    })),

  setSafetyScreening: (result) =>
    set((state) => ({
      safetyStatus: result.status,
      safetyFlags: result.flags,
      safetyReason: result.reason ?? null,
      allowsCalorieTargets: result.allowsCalorieTargets,
      allowsWeightTargets: result.allowsWeightTargets,
      sensitiveMode: result.sensitiveModeForced ? true : state.sensitiveMode,
    })),

  updateProfile: (updates) =>
    set((state) => {
      const updated = state.profile ? { ...state.profile, ...updates } : null;
      const forcedSensitive = Boolean(updated?.eating_disorder_history);
      const effectiveSensitive = Boolean(updated?.sensitive_mode || forcedSensitive);
      return {
        profile: updated ? { ...updated, sensitive_mode: effectiveSensitive } : null,
        isOnboarded: updated?.is_onboarded ?? state.isOnboarded,
        sensitiveMode: updated ? effectiveSensitive : state.sensitiveMode,
      };
    }),

  setSensitiveMode: (enabled) =>
    set((state) => {
      const lockedOn = Boolean(state.profile?.eating_disorder_history);
      const finalEnabled = lockedOn ? true : enabled;
      return {
        sensitiveMode: finalEnabled,
        profile: state.profile ? { ...state.profile, sensitive_mode: finalEnabled } : null,
      };
    }),

  setStreakDays: (days) => set({ streakDays: days }),

  setProDebug: (enabled) => set({ isProDebug: __DEV__ ? enabled : false }),

  signOut: () =>
    set({
      authInitialized: true,
      session: null,
      user: null,
      profile: null,
      consents: { ...EMPTY_CONSENTS },
      isOnboarded: false,
      sensitiveMode: false,
      safetyStatus: 'cleared',
      safetyFlags: [],
      safetyReason: null,
      allowsCalorieTargets: true,
      allowsWeightTargets: true,
      streakDays: 0,
      isProDebug: false,
    }),
}));

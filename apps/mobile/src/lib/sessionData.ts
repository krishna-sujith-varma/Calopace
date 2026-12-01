import type { Session } from '@supabase/supabase-js';
import {
  calculateTargets,
  MIN_WATER_ML,
  MAX_WATER_ML,
  STEP_GOALS,
  WATER_ML_PER_KG,
  screen,
  type ActivityLevel,
  type Goal,
  type Sex,
} from '@calopace/engine';
import { supabase } from './supabase';
import { getHelplinesForCountry } from './helplines';
import {
  EMPTY_CONSENTS,
  useAuthStore,
  type ConsentState,
  type ConsentType,
  type UserProfile,
} from '../stores/authStore';
import { useTodayStore } from '../stores/todayStore';
import { useCoachStore, useProgressStore, useWorkoutStore } from '../stores/userActivityStores';

export const CONSENT_VERSION = '1.0';

interface ProfileRow {
  id: string;
  date_of_birth: string;
  sex: Sex;
  height_cm: number;
  weight_kg: number;
  target_weight_kg: number | null;
  goal: Goal;
  activity_level: ActivityLevel;
  training_days_per_week: number;
  sensitive_mode: boolean;
  is_onboarded: boolean;
}

interface ConsentRow {
  consent_type: ConsentType;
  granted: boolean;
  withdrawn_at: string | null;
}

interface UserTargetsRow {
  calories: number;
  protein_grams: number;
  carbs_grams: number;
  fat_grams: number;
  water_ml: number;
  step_goal: number;
}

export function calculateAgeYearsFromDob(dob: string): number {
  const parts = dob.split('-').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return 0;
  const [year, month, day] = parts as [number, number, number];
  const today = new Date();
  let age = today.getFullYear() - year;
  const monthDiff = today.getMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return Math.max(0, age);
}

export function resetAllUserStores(): void {
  useTodayStore.getState().resetStore();
  useWorkoutStore.getState().resetStore();
  useProgressStore.getState().resetStore();
  useCoachStore.getState().resetStore();
  useAuthStore.getState().signOut();
}

export async function signOutAndClearSession(): Promise<void> {
  try {
    await supabase.auth.signOut();
  } finally {
    resetAllUserStores();
  }
}

export async function hydrateUserSession(session: Session | null): Promise<void> {
  const authStore = useAuthStore.getState();

  if (!session?.user) {
    resetAllUserStores();
    return;
  }

  const previousUserId = authStore.user?.id;
  if (previousUserId !== session.user.id) {
    resetAllUserStores();
  }

  useAuthStore.getState().setSession(session);
  useAuthStore.getState().setAuthInitialized(true);

  const userId = session.user.id;

  const [profileRes, consentsRes, targetsRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('consents').select('consent_type, granted, withdrawn_at').eq('user_id', userId),
    supabase
      .from('user_targets')
      .select('calories, protein_grams, carbs_grams, fat_grams, water_ml, step_goal')
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const nextConsents: ConsentState = { ...EMPTY_CONSENTS };
  const consentRows = (consentsRes.data ?? []) as ConsentRow[];
  for (const row of consentRows) {
    if (row.consent_type in nextConsents) {
      nextConsents[row.consent_type] = Boolean(row.granted) && row.withdrawn_at === null;
    }
  }
  useAuthStore.getState().setConsents(nextConsents);

  const profileRow = (profileRes.data ?? null) as ProfileRow | null;
  if (!profileRow) {
    useAuthStore.getState().setProfile(null);
    return;
  }

  const profile: UserProfile = {
    id: profileRow.id,
    date_of_birth: profileRow.date_of_birth,
    sex: profileRow.sex,
    height_cm: Number(profileRow.height_cm),
    weight_kg: Number(profileRow.weight_kg),
    target_weight_kg:
      profileRow.target_weight_kg !== null ? Number(profileRow.target_weight_kg) : null,
    goal: profileRow.goal,
    activity_level: profileRow.activity_level,
    training_days_per_week: Number(profileRow.training_days_per_week),
    sensitive_mode: Boolean(profileRow.sensitive_mode),
    is_onboarded: Boolean(profileRow.is_onboarded),
  };

  const ageYears = calculateAgeYearsFromDob(profile.date_of_birth);
  const screening = screen(
    {
      ageYears,
      sex: profile.sex,
      heightCm: profile.height_cm,
      weightKg: profile.weight_kg,
      targetWeightKg: profile.target_weight_kg ?? undefined,
      goal: profile.goal,
      activityLevel: profile.activity_level,
      trainingDaysPerWeek: profile.training_days_per_week,
      countryCode: 'IN',
      flags: {
        eatingDisorderHistory: profile.sensitive_mode,
        pregnancyOrNursing: false,
      },
    },
    getHelplinesForCountry('IN'),
  );

  useAuthStore.getState().setSafetyScreening(screening);
  useAuthStore.getState().setProfile(profile);

  const targetRow = (targetsRes.data ?? null) as UserTargetsRow | null;
  const hideCalorieTargets =
    profile.sensitive_mode || !screening.allowsCalorieTargets || (targetRow?.calories ?? 0) <= 0;

  if (targetRow) {
    useTodayStore.getState().setTargets({
      calories: hideCalorieTargets ? null : Number(targetRow.calories),
      protein: hideCalorieTargets ? null : Number(targetRow.protein_grams),
      carbs: hideCalorieTargets ? null : Number(targetRow.carbs_grams),
      fat: hideCalorieTargets ? null : Number(targetRow.fat_grams),
      water: Number(targetRow.water_ml),
      steps: Number(targetRow.step_goal),
    });
  } else if (profile.is_onboarded) {
    const safeWater = Math.max(
      MIN_WATER_ML,
      Math.min(MAX_WATER_ML, Math.round(profile.weight_kg * WATER_ML_PER_KG)),
    );
    const safeSteps = STEP_GOALS[profile.activity_level] ?? 8000;
    if (!hideCalorieTargets) {
      const computed = calculateTargets({
        ageYears,
        sex: profile.sex,
        heightCm: profile.height_cm,
        weightKg: profile.weight_kg,
        targetWeightKg: profile.target_weight_kg ?? profile.weight_kg,
        goal: profile.goal,
        activityLevel: profile.activity_level,
        trainingDaysPerWeek: profile.training_days_per_week,
        flags: { eatingDisorderHistory: profile.sensitive_mode, pregnancyOrNursing: false },
      });
      useTodayStore.getState().setTargets({
        calories: computed.dailyCalories,
        protein: computed.proteinGrams,
        carbs: computed.carbsGrams,
        fat: computed.fatGrams,
        water: computed.waterMl,
        steps: computed.dailySteps,
      });
    } else {
      useTodayStore.getState().setTargets({
        calories: null,
        protein: null,
        carbs: null,
        fat: null,
        water: safeWater,
        steps: safeSteps,
      });
    }
  }
}

export interface OnboardingPersistencePayload {
  userId: string;
  profile: UserProfile;
  consents: ConsentState;
  targets: {
    calories: number | null;
    protein: number | null;
    carbs: number | null;
    fat: number | null;
    water: number;
    steps: number;
  };
}

export async function persistOnboardingToSupabase(
  payload: OnboardingPersistencePayload,
): Promise<void> {
  const nowIso = new Date().toISOString();

  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      id: payload.userId,
      date_of_birth: payload.profile.date_of_birth,
      sex: payload.profile.sex,
      height_cm: payload.profile.height_cm,
      weight_kg: payload.profile.weight_kg,
      target_weight_kg: payload.profile.target_weight_kg ?? null,
      goal: payload.profile.goal,
      activity_level: payload.profile.activity_level,
      training_days_per_week: payload.profile.training_days_per_week,
      sensitive_mode: payload.profile.sensitive_mode,
      is_onboarded: true,
    },
    { onConflict: 'id' },
  );
  if (profileError) {
    throw new Error(`Failed to save profile: ${profileError.message}`);
  }

  const consentRows = (['health_data', 'ai_processing', 'analytics'] as ConsentType[]).map(
    (consentType) => {
      const granted = Boolean(payload.consents[consentType]);
      return {
        user_id: payload.userId,
        consent_type: consentType,
        version: CONSENT_VERSION,
        granted,
        granted_at: nowIso,
        withdrawn_at: granted ? null : nowIso,
      };
    },
  );

  const { error: consentsError } = await supabase
    .from('consents')
    .upsert(consentRows, { onConflict: 'user_id,consent_type' });
  if (consentsError) {
    throw new Error(`Failed to save consents: ${consentsError.message}`);
  }

  const { error: deactivateError } = await supabase
    .from('user_targets')
    .update({ is_active: false })
    .eq('user_id', payload.userId)
    .eq('is_active', true);
  if (deactivateError) {
    throw new Error(`Failed to update previous targets: ${deactivateError.message}`);
  }

  const { error: targetsError } = await supabase.from('user_targets').insert({
    user_id: payload.userId,
    calories: Math.max(0, Math.round(payload.targets.calories ?? 0)),
    protein_grams: Math.max(0, Math.round(payload.targets.protein ?? 0)),
    carbs_grams: Math.max(0, Math.round(payload.targets.carbs ?? 0)),
    fat_grams: Math.max(0, Math.round(payload.targets.fat ?? 0)),
    water_ml: Math.round(payload.targets.water),
    step_goal: Math.round(payload.targets.steps),
    is_active: true,
  });
  if (targetsError) {
    throw new Error(`Failed to save targets: ${targetsError.message}`);
  }
}

export async function updateUserConsentInSupabase(
  userId: string,
  consentType: ConsentType,
  granted: boolean,
): Promise<void> {
  const nowIso = new Date().toISOString();
  const { error } = await supabase.from('consents').upsert(
    {
      user_id: userId,
      consent_type: consentType,
      version: CONSENT_VERSION,
      granted,
      granted_at: nowIso,
      withdrawn_at: granted ? null : nowIso,
    },
    { onConflict: 'user_id,consent_type' },
  );

  if (error) {
    throw new Error(`Failed to update ${consentType} consent: ${error.message}`);
  }

  useAuthStore.getState().setConsents({ [consentType]: granted });
}

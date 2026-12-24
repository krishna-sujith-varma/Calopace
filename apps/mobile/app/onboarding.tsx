import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import onboardingHeroImg from '../assets/stitch/onboarding_hero.png';
import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  HeartPulse,
  LogOut,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  EXPERIENCE_DESCRIPTIONS,
  MAX_WATER_ML,
  MIN_WATER_ML,
  STEP_GOALS,
  WATER_ML_PER_KG,
  buildWorkouts,
  calculateBmi,
  calculateTargets,
  deriveCountryCodeFromLocale,
  recommendSplit,
  screen,
  type ActivityLevel,
  type Goal,
  type PlanTargets,
  type Sex,
  type TrainingLevel,
  type WorkoutSplitId,
} from '@calopace/engine';
import type { WeighInFrequency } from '@calopace/shared';
import {
  cancelWeighInNotifications,
  requestWeighInNotificationPermission,
  scheduleWeighInReminderIfPermitted,
} from '../src/lib/weighInReminders';
import { useTheme } from '../src/theme';
import { GlassCard, GlassSurface } from '../src/components/glass';
import { Screen } from '../src/components/ui/Screen';
import { ENGINE_EXERCISE_LIBRARY } from '../src/lib/catalog';
import { getHelplinesForCountry } from '../src/lib/helplines';
import { saveDisplayNameOffline } from '../src/lib/syncEngine';
import {
  persistOnboardingToSupabase,
  hydrateUserSession,
  signOutAndClearSession,
} from '../src/lib/sessionData';
import { supabase } from '../src/lib/supabase';
import { useAuthStore, type InjuryRegion } from '../src/stores/authStore';
import { useTodayStore } from '../src/stores/todayStore';

type OnboardingStep =
  | 'welcome'
  | 'dob'
  | 'goal'
  | 'weighin'
  | 'experience'
  | 'days'
  | 'session'
  | 'equipment'
  | 'split'
  | 'account'
  | 'metrics'
  | 'plan';

const STEP_ORDER: OnboardingStep[] = [
  'welcome',
  'dob',
  'goal',
  'weighin',
  'experience',
  'days',
  'session',
  'equipment',
  'split',
  'account',
  'metrics',
  'plan',
];

const WEEKDAY_OPTIONS: Array<{ day: number; label: string }> = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
  { day: 0, label: 'Sun' },
];

const MONTHLY_DATE_OPTIONS = [1, 5, 10, 15, 20, 25, 28] as const;

const WEIGH_IN_TIME_OPTIONS: Array<{ time: string; label: string }> = [
  { time: '07:30', label: '07:30 AM' },
  { time: '08:30', label: '08:30 AM' },
  { time: '19:00', label: '07:00 PM' },
];

const EQUIPMENT_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'barbell', label: 'Barbell' },
  { id: 'dumbbell', label: 'Dumbbells' },
  { id: 'cable', label: 'Cables' },
  { id: 'machine', label: 'Machines' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'body only', label: 'Bodyweight' },
];

type EmailAuthMode = 'signup' | 'signin';

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography, reduceMotion } = useTheme();
  const { session, user, setProfile, setSensitiveMode, setSafetyScreening, setConsents } =
    useAuthStore();
  const { setTargets } = useTodayStore();

  const [step, setStep] = useState<OnboardingStep>('welcome');

  // Pre-account onboarding choices (kept strictly in React memory until account + consent exist)
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [birthDay, setBirthDay] = useState('14');
  const [birthMonth, setBirthMonth] = useState('08');
  const [birthYear, setBirthYear] = useState('1997');
  const [goal, setGoal] = useState<Goal>('fat_loss');
  const [weighInFrequency, setWeighInFrequency] = useState<WeighInFrequency>('weekly');
  const [weighInDay, setWeighInDay] = useState<number>(1); // Monday (weekday 1) or 1st of month
  const [weighInTime, setWeighInTime] = useState<string>('07:30');
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(false);
  const [reminderNote, setReminderNote] = useState<string | null>(null);
  const [experience, setExperience] = useState<TrainingLevel>('beginner');
  const [trainingDays, setTrainingDays] = useState(4);
  const [sessionMinutes, setSessionMinutes] = useState(60);
  const [equipment, setEquipment] = useState<string[]>(['dumbbell', 'barbell', 'body only']);
  const [selectedSplit, setSelectedSplit] = useState<WorkoutSplitId>('upper_lower');
  const [splitManuallyChosen, setSplitManuallyChosen] = useState(false);

  // Account & Consent step
  const [consentHealth, setConsentHealth] = useState(true);
  const [consentAI, setConsentAI] = useState(true);
  const [consentAnalytics, setConsentAnalytics] = useState(false);
  const [authMode, setAuthMode] = useState<EmailAuthMode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);

  // Post-consent Health Metrics & Clinical Safety Screening
  const [sex, setSex] = useState<Sex>('male');
  const [heightCm, setHeightCm] = useState('176');
  const [weightKg, setWeightKg] = useState('82');
  const [targetWeightKg, setTargetWeightKg] = useState('75');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [eatingDisorderHistory, setEatingDisorderHistory] = useState(false);
  const [pregnancyOrNursing, setPregnancyOrNursing] = useState(false);
  const [medicalConditions, setMedicalConditions] = useState<string[]>([]);
  const [injuries, setInjuries] = useState<InjuryRegion[]>([]);

  const [savingPlan, setSavingPlan] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const calculatedAge = useMemo(() => {
    const year = parseInt(birthYear, 10);
    const month = parseInt(birthMonth, 10);
    const day = parseInt(birthDay, 10);
    if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return 0;
    const today = new Date();
    let age = today.getFullYear() - year;
    const m = today.getMonth() + 1 - month;
    if (m < 0 || (m === 0 && today.getDate() < day)) {
      age -= 1;
    }
    return Math.max(0, age);
  }, [birthDay, birthMonth, birthYear]);

  const isUnder18 = calculatedAge < 18;
  const numericHeight = parseFloat(heightCm) || 170;
  const numericWeight = parseFloat(weightKg) || 70;
  const bmi = useMemo(
    () => calculateBmi(numericWeight, numericHeight),
    [numericWeight, numericHeight],
  );
  const detectedCountryCode = useMemo(() => deriveCountryCodeFromLocale(), []);
  const helplines = useMemo(
    () => getHelplinesForCountry(detectedCountryCode ?? 'default'),
    [detectedCountryCode],
  );

  const splitRecommendation = useMemo(
    () => recommendSplit(trainingDays, sessionMinutes, experience, goal),
    [trainingDays, sessionMinutes, experience, goal],
  );

  const activeSplitId: WorkoutSplitId = splitManuallyChosen
    ? selectedSplit
    : splitRecommendation.recommended;

  const previewWorkouts = useMemo(
    () =>
      buildWorkouts(
        {
          ageYears: Math.max(18, calculatedAge || 25),
          sex,
          heightCm: numericHeight,
          weightKg: numericWeight,
          goal,
          activityLevel,
          trainingDaysPerWeek: trainingDays,
          level: experience,
          equipment,
          sessionMinutes,
          selectedSplit: activeSplitId,
          injuries,
          flags: { eatingDisorderHistory, pregnancyOrNursing, medicalConditions },
        },
        ENGINE_EXERCISE_LIBRARY,
      ),
    [
      calculatedAge,
      sex,
      numericHeight,
      numericWeight,
      goal,
      activityLevel,
      trainingDays,
      experience,
      equipment,
      sessionMinutes,
      activeSplitId,
      injuries,
      eatingDisorderHistory,
      pregnancyOrNursing,
      medicalConditions,
    ],
  );

  const screeningResult = useMemo(() => {
    return screen(
      {
        ageYears: calculatedAge,
        sex,
        heightCm: numericHeight,
        weightKg: numericWeight,
        targetWeightKg: parseFloat(targetWeightKg) || undefined,
        goal,
        activityLevel,
        trainingDaysPerWeek: trainingDays,
        countryCode: detectedCountryCode ?? undefined,
        injuries,
        flags: { eatingDisorderHistory, pregnancyOrNursing, medicalConditions },
      },
      helplines,
    );
  }, [
    calculatedAge,
    sex,
    numericHeight,
    numericWeight,
    targetWeightKg,
    goal,
    activityLevel,
    trainingDays,
    injuries,
    eatingDisorderHistory,
    pregnancyOrNursing,
    medicalConditions,
    helplines,
  ]);

  const planTargets: PlanTargets | null = useMemo(() => {
    if (!screeningResult.allowsCalorieTargets) return null;
    try {
      return calculateTargets({
        ageYears: calculatedAge,
        sex,
        heightCm: numericHeight,
        weightKg: numericWeight,
        targetWeightKg: parseFloat(targetWeightKg) || numericWeight,
        goal,
        activityLevel,
        trainingDaysPerWeek: trainingDays,
        injuries,
        flags: { eatingDisorderHistory, pregnancyOrNursing, medicalConditions },
      });
    } catch {
      return null;
    }
  }, [
    screeningResult.allowsCalorieTargets,
    calculatedAge,
    sex,
    numericHeight,
    numericWeight,
    targetWeightKg,
    goal,
    activityLevel,
    trainingDays,
    injuries,
    eatingDisorderHistory,
    pregnancyOrNursing,
    medicalConditions,
  ]);

  const safeWaterMl = useMemo(() => {
    const raw = Math.round(numericWeight * WATER_ML_PER_KG);
    return Math.max(MIN_WATER_ML, Math.min(MAX_WATER_ML, raw));
  }, [numericWeight]);

  const safeDailySteps = STEP_GOALS[activityLevel] ?? 8000;
  const stepIndex = STEP_ORDER.indexOf(step);

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle) => {
    if (!reduceMotion) {
      void Haptics.impactAsync(style);
    }
  };

  const goToStep = (next: OnboardingStep) => {
    triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
    setStep(next);
  };

  const handleBack = () => {
    if (stepIndex <= 0) return;
    goToStep(STEP_ORDER[stepIndex - 1]!);
  };

  const handleAuthenticateAndProceed = async () => {
    setAuthError(null);
    setAuthInfo(null);

    if (isUnder18) {
      setAuthError('Adults 18+ only. Calopace stores no data for under-18 users.');
      return;
    }
    if (!consentHealth) {
      const msg =
        'Health data storage consent is required before entering body metrics or safety screening.';
      setAuthError(msg);
      Alert.alert('Consent Required', msg);
      return;
    }

    if (!session) {
      const trimmedEmail = email.trim().toLowerCase();
      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        setAuthError('Please enter a valid email address.');
        return;
      }
      if (password.length < (authMode === 'signup' ? 8 : 6)) {
        setAuthError(
          authMode === 'signup'
            ? 'Password must be at least 8 characters to create an account.'
            : 'Please enter your password.',
        );
        return;
      }

      setAuthLoading(true);
      try {
        if (authMode === 'signup') {
          const { data, error } = await supabase.auth.signUp({
            email: trimmedEmail,
            password,
          });
          if (error) {
            setAuthError(error.message);
            return;
          }
          if (!data.session) {
            setAuthInfo(
              'Account created! Check your email to confirm (or disable Confirm Email on DEV Supabase), then switch to Sign In.',
            );
            setAuthMode('signin');
            return;
          }
          await hydrateUserSession(data.session);
        } else {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          });
          if (error) {
            setAuthError(error.message);
            return;
          }
          if (!data.session) {
            setAuthError('Sign in succeeded but no active session was returned.');
            return;
          }
          await hydrateUserSession(data.session);
          if (useAuthStore.getState().isOnboarded) {
            triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
            router.replace('/(tabs)/today');
            return;
          }
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
        return;
      } finally {
        setAuthLoading(false);
      }
    }

    goToStep('metrics');
  };

  const handleCompleteOnboarding = async () => {
    if (isUnder18 || !consentHealth) return;
    const activeUser = user ?? useAuthStore.getState().user;
    if (!activeUser) {
      setSaveError('Please create an account or sign in before saving your plan.');
      setStep('account');
      return;
    }

    const isSensitive = eatingDisorderHistory || screeningResult.sensitiveModeForced;
    const allowWeightTools =
      screeningResult.status !== 'blocked' &&
      screeningResult.allowsWeightTargets &&
      !isSensitive &&
      !eatingDisorderHistory;
    const effectiveReminderEnabled = allowWeightTools ? reminderEnabled : false;
    const nextProfile = {
      id: activeUser.id,
      date_of_birth: `${birthYear}-${birthMonth.padStart(2, '0')}-${birthDay.padStart(2, '0')}`,
      sex,
      height_cm: numericHeight,
      weight_kg: numericWeight,
      target_weight_kg: screeningResult.allowsWeightTargets
        ? parseFloat(targetWeightKg) || null
        : null,
      goal,
      activity_level: activityLevel,
      training_days_per_week: trainingDays,
      training_experience: experience,
      session_minutes: sessionMinutes,
      equipment,
      selected_split: activeSplitId,
      country_code: detectedCountryCode,
      weigh_in_frequency: weighInFrequency,
      weigh_in_day: weighInDay,
      weigh_in_time: weighInTime,
      reminder_enabled: effectiveReminderEnabled,
      sensitive_mode: isSensitive,
      eating_disorder_history: eatingDisorderHistory,
      pregnancy_or_nursing: pregnancyOrNursing,
      medical_conditions: medicalConditions,
      injuries,
      is_onboarded: true,
    };

    const nextTargets =
      planTargets && screeningResult.allowsCalorieTargets
        ? {
            calories: planTargets.dailyCalories,
            protein: planTargets.proteinGrams,
            carbs: planTargets.carbsGrams,
            fat: planTargets.fatGrams,
            water: planTargets.waterMl,
            steps: planTargets.dailySteps,
          }
        : {
            calories: null,
            protein: null,
            carbs: null,
            fat: null,
            water: safeWaterMl,
            steps: safeDailySteps,
          };

    const nextConsents = {
      health_data: consentHealth,
      ai_processing: consentAI,
      analytics: consentAnalytics,
    };

    setSaveError(null);
    setSavingPlan(true);
    try {
      const cleanedDisplayName = displayNameInput.trim();
      if (cleanedDisplayName && user?.id) {
        await saveDisplayNameOffline(user.id, cleanedDisplayName);
      }
      await persistOnboardingToSupabase({
        userId: activeUser.id,
        profile: nextProfile,
        consents: nextConsents,
        screening: screeningResult,
        targets: nextTargets,
      });

      setSafetyScreening(screeningResult);
      setSensitiveMode(isSensitive);
      setConsents(nextConsents);
      setProfile(nextProfile);
      setTargets(nextTargets);

      if (effectiveReminderEnabled) {
        await scheduleWeighInReminderIfPermitted({
          frequency: weighInFrequency,
          weighInDay,
          weighInTime,
          reminderEnabled: true,
          allowsWeightTargets: screeningResult.allowsWeightTargets,
          sensitiveMode: isSensitive,
          eatingDisorderHistory,
        });
      } else {
        await cancelWeighInNotifications();
      }

      if (!reduceMotion) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      router.replace('/(tabs)/today');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save profile to Supabase.';
      setSaveError(msg);
      Alert.alert('Save Error', msg);
    } finally {
      setSavingPlan(false);
    }
  };

  const renderContinueCta = (label: string, onPress: () => void, disabled = false) => (
    <TouchableOpacity
      style={[
        styles.whitePillCta,
        {
          backgroundColor: colors.ctaSurface,
          borderRadius: radius.pill,
          shadowColor: colors.sapphireElectric,
        },
        disabled && styles.disabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={[typography.labelLg, { color: colors.ctaText, fontWeight: '800' }]}>
        {label}
      </Text>
      <View style={[styles.arrowCircle, { backgroundColor: colors.ctaIconBg }]}>
        <ArrowRight color={colors.ctaIconFg} size={18} />
      </View>
    </TouchableOpacity>
  );

  return (
    <Screen>
      {/* Top Banner + Step Progress */}
      <View style={styles.heroBanner}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {stepIndex > 0 && (
            <TouchableOpacity
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel="Previous step"
              style={[
                styles.backCircle,
                { backgroundColor: colors.surfaceHigh, borderColor: colors.glassBorder },
              ]}
            >
              <ArrowLeft color={colors.textPrimary} size={16} />
            </TouchableOpacity>
          )}
          <Text
            style={[
              typography.titleLg,
              { color: colors.primary, letterSpacing: 1.4, fontWeight: '800' },
            ]}
          >
            CALOPACE
          </Text>
        </View>
        <View
          style={[
            styles.platformBadge,
            {
              backgroundColor: colors.overlayPill,
              borderColor: colors.glassBorderHighlight,
              borderRadius: radius.pill,
            },
          ]}
        >
          <Text style={[typography.labelSm, { color: colors.primary }]}>
            Step {stepIndex + 1} / {STEP_ORDER.length}
          </Text>
        </View>
      </View>

      <View
        style={[
          styles.progressTrack,
          { backgroundColor: colors.surfaceHigh, borderRadius: radius.pill },
        ]}
      >
        <View
          style={[
            styles.progressFill,
            {
              width: `${Math.round(((stepIndex + 1) / STEP_ORDER.length) * 100)}%`,
              backgroundColor: colors.primary,
              borderRadius: radius.pill,
            },
          ]}
        />
      </View>

      {/* STEP 1: WELCOME (Try Before Sign-Up — Stitch onboarding_auth_plan hero) */}
      {step === 'welcome' && (
        <View style={{ gap: spacing.md }}>
          <View
            style={{
              height: 188,
              borderRadius: radius.xl,
              overflow: 'hidden',
              position: 'relative',
              borderWidth: 1,
              borderColor: colors.glassBorder,
            }}
          >
            <Image source={onboardingHeroImg} resizeMode="cover" style={StyleSheet.absoluteFill} />
            <LinearGradient
              colors={['rgba(6,8,14,0.2)', 'rgba(3,25,91,0.4)', colors.bgStart]}
              style={StyleSheet.absoluteFill}
            />
            <View style={{ position: 'absolute', bottom: 14, left: 16, right: 16 }}>
              <Text style={[typography.headlineMd, { color: colors.sapphireIce }]}>
                Welcome to Calopace
              </Text>
              <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                Adaptive nutrition & strength coaching
              </Text>
            </View>
          </View>
          <GlassCard
            tier="blur"
            title="Welcome to Calopace"
            icon={<Sparkles color={colors.primary} size={18} />}
            badge="Free Preview"
          >
            <Text style={[typography.bodyMd, { color: colors.textSecondary, marginBottom: 10 }]}>
              Try designing your personalized weekly workout split first — zero account required
              until you are ready to save it.
            </Text>
            <Text style={[typography.bodySm, { color: colors.textMuted }]}>
              No health or body metrics are saved before you create an account and grant consent.
            </Text>
            <View style={{ marginTop: 12, gap: 6 }}>
              <Text style={[typography.labelMd, { color: colors.textPrimary, fontWeight: '700' }]}>
                What should we call you? (optional)
              </Text>
              <TextInput
                value={displayNameInput}
                onChangeText={setDisplayNameInput}
                placeholder="Your first name"
                placeholderTextColor={colors.outline}
                accessibilityLabel="Display name"
                style={[
                  styles.authInput,
                  typography.bodyMd,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.surfaceHigh,
                    borderColor: colors.glassBorder,
                    borderRadius: radius.md,
                  },
                ]}
              />
            </View>
          </GlassCard>

          {renderContinueCta('TRY IT NOW', () => goToStep('dob'))}

          {!session && (
            <TouchableOpacity
              onPress={() => {
                setAuthMode('signin');
                goToStep('account');
              }}
              style={styles.textLinkBtn}
            >
              <Text style={[typography.labelMd, { color: colors.primary }]}>
                Already have an account? Sign In
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* STEP 2: DATE OF BIRTH (18+ Gate First) */}
      {step === 'dob' && (
        <View style={{ gap: spacing.md }}>
          <GlassCard tier="blur" title="Date of birth (18+ gate)" badge="Age Check">
            <Text style={[typography.bodyMd, { color: colors.textSecondary, marginBottom: 10 }]}>
              Asked first so we never store information or generate calorie targets for users under
              18.
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {[
                { label: 'Day', value: birthDay, set: setBirthDay, max: 2 },
                { label: 'Month', value: birthMonth, set: setBirthMonth, max: 2 },
                { label: 'Year', value: birthYear, set: setBirthYear, max: 4 },
              ].map((field) => (
                <View key={field.label} style={styles.dobCol}>
                  <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                    {field.label}
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      typography.titleMd,
                      {
                        backgroundColor: colors.surfaceHigh,
                        borderColor: colors.glassBorderHighlight,
                        borderRadius: radius.pill,
                        color: colors.textPrimary,
                      },
                    ]}
                    value={field.value}
                    onChangeText={field.set}
                    keyboardType="number-pad"
                    maxLength={field.max}
                  />
                </View>
              ))}
            </View>

            {isUnder18 ? (
              <View
                style={[
                  styles.banner,
                  {
                    backgroundColor: colors.errorSubtleBg,
                    borderColor: colors.error,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <ShieldAlert color={colors.error} size={18} />
                <Text style={[typography.bodySm, { color: colors.error, flex: 1 }]}>
                  You must be at least 18 years old. Calopace stores nothing and restricts access
                  for under-18 users.
                </Text>
              </View>
            ) : (
              <View
                style={[
                  styles.banner,
                  {
                    backgroundColor: colors.overlayPill,
                    borderColor: colors.glassBorderHighlight,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <ShieldCheck color={colors.primary} size={16} />
                <Text style={[typography.bodySm, { color: colors.primary, fontWeight: '600' }]}>
                  Age verified: {calculatedAge} years old
                </Text>
              </View>
            )}
          </GlassCard>

          {renderContinueCta('CONTINUE', () => goToStep('goal'), isUnder18)}
        </View>
      )}

      {/* STEP 3: GOAL */}
      {step === 'goal' && (
        <View style={{ gap: spacing.md }}>
          <GlassCard tier="blur" title="What is your primary goal?">
            <View style={{ gap: 10 }}>
              {(
                [
                  {
                    id: 'fat_loss' as Goal,
                    title: 'Fat Loss',
                    desc: 'Steady calorie deficit with high protein to preserve strength.',
                  },
                  {
                    id: 'maintenance' as Goal,
                    title: 'Maintain Weight & Recomp',
                    desc: 'Fuel training consistently while holding current body weight.',
                  },
                  {
                    id: 'muscle_gain' as Goal,
                    title: 'Build Muscle',
                    desc: 'Gentle surplus paired with structured progressive overload.',
                  },
                ] as const
              ).map((item) => {
                const active = goal === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => setGoal(item.id)}
                    style={[
                      styles.choiceCard,
                      {
                        borderRadius: radius.lg,
                        backgroundColor: active ? colors.overlayPill : colors.surfaceHigh,
                        borderColor: active ? colors.glassBorderHighlight : colors.glassBorder,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                        {item.title}
                      </Text>
                      <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                        {item.desc}
                      </Text>
                    </View>
                    {active && <Check color={colors.primary} size={18} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </GlassCard>

          {renderContinueCta('CONTINUE', () => goToStep('weighin'))}
        </View>
      )}

      {/* STEP 4: WEIGH-IN CADENCE */}
      {step === 'weighin' && (
        <View style={{ gap: spacing.md }}>
          <GlassCard tier="blur" title="How often will you weigh yourself?">
            <View style={{ gap: 10 }}>
              {(
                [
                  {
                    id: 'daily' as WeighInFrequency,
                    title: 'Daily',
                    desc: 'Morning check-ins smooth out water swings fastest.',
                  },
                  {
                    id: 'weekly' as WeighInFrequency,
                    title: 'Weekly',
                    desc: 'Pick one weekday for a steady check-in routine.',
                  },
                  {
                    id: 'monthly' as WeighInFrequency,
                    title: 'Monthly',
                    desc: 'Pick a day of the month for low-frequency check-ins.',
                  },
                  {
                    id: 'when_remember' as WeighInFrequency,
                    title: 'When I remember',
                    desc: 'No reminders — log whenever it suits you.',
                  },
                ] as const
              ).map((item) => {
                const active = weighInFrequency === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => {
                      setWeighInFrequency(item.id);
                      if (item.id === 'weekly' && (weighInDay < 0 || weighInDay > 6)) {
                        setWeighInDay(1);
                      } else if (item.id === 'monthly' && (weighInDay < 1 || weighInDay > 28)) {
                        setWeighInDay(1);
                      }
                      if (item.id === 'when_remember') {
                        setReminderEnabled(false);
                      }
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Weigh-in frequency ${item.title}`}
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.choiceCard,
                      {
                        borderRadius: radius.lg,
                        backgroundColor: active ? colors.overlayPill : colors.surfaceHigh,
                        borderColor: active ? colors.glassBorderHighlight : colors.glassBorder,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                        {item.title}
                      </Text>
                      <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                        {item.desc}
                      </Text>
                    </View>
                    {active && <Check color={colors.primary} size={18} />}
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[typography.bodySm, { color: colors.textSecondary, marginTop: 12 }]}>
              Daily gives the best trend; Weekly works well; Monthly is too slow for automatic
              calorie changes so we only suggest changes.
            </Text>

            {weighInFrequency === 'weekly' && (
              <View style={styles.chipSection}>
                <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                  Preferred weekday
                </Text>
                <View style={styles.chipWrap}>
                  {WEEKDAY_OPTIONS.map((opt) => {
                    const active = weighInDay === opt.day;
                    return (
                      <TouchableOpacity
                        key={opt.day}
                        onPress={() => setWeighInDay(opt.day)}
                        accessibilityRole="button"
                        accessibilityLabel={`Weigh-in weekday ${opt.label}`}
                        accessibilityState={{ selected: active }}
                        style={[
                          styles.chip,
                          {
                            borderRadius: radius.pill,
                            backgroundColor: active ? colors.chipActiveBg : colors.chipInactiveBg,
                            borderColor: active
                              ? colors.chipActiveBorder
                              : colors.chipInactiveBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.labelSm,
                            { color: active ? colors.textPrimary : colors.textSecondary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {weighInFrequency === 'monthly' && (
              <View style={styles.chipSection}>
                <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                  Day of month
                </Text>
                <View style={styles.chipWrap}>
                  {MONTHLY_DATE_OPTIONS.map((dayNum) => {
                    const active = weighInDay === dayNum;
                    return (
                      <TouchableOpacity
                        key={dayNum}
                        onPress={() => setWeighInDay(dayNum)}
                        accessibilityRole="button"
                        accessibilityLabel={`Weigh-in day ${dayNum}`}
                        accessibilityState={{ selected: active }}
                        style={[
                          styles.chip,
                          {
                            borderRadius: radius.pill,
                            backgroundColor: active ? colors.chipActiveBg : colors.chipInactiveBg,
                            borderColor: active
                              ? colors.chipActiveBorder
                              : colors.chipInactiveBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.labelSm,
                            { color: active ? colors.textPrimary : colors.textSecondary },
                          ]}
                        >
                          {dayNum}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {weighInFrequency !== 'when_remember' && (
              <View style={{ marginTop: 12, gap: 8 }}>
                <View style={styles.consentRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.labelMd, { color: colors.textPrimary }]}>
                      Local reminder
                    </Text>
                    <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                      Respects quiet hours (10:00 PM – 7:00 AM). Never nagging.
                    </Text>
                  </View>
                  <Switch
                    value={reminderEnabled}
                    accessibilityLabel="Enable weigh-in reminder"
                    onValueChange={(nextVal) => {
                      if (!nextVal) {
                        setReminderEnabled(false);
                        setReminderNote(null);
                        return;
                      }
                      void requestWeighInNotificationPermission({
                        allowsWeightTargets: true,
                        sensitiveMode: false,
                        eatingDisorderHistory: false,
                      }).then((granted) => {
                        if (granted) {
                          setReminderEnabled(true);
                          setReminderNote(null);
                        } else {
                          setReminderEnabled(false);
                          setReminderNote(
                            'Notification permission was not granted; the Today card will still remind you quietly.',
                          );
                        }
                      });
                    }}
                    trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
                    thumbColor={reminderEnabled ? colors.onPrimaryContainer : colors.outline}
                  />
                </View>

                {reminderEnabled && (
                  <View style={styles.chipWrap}>
                    {WEIGH_IN_TIME_OPTIONS.map((t) => {
                      const active = weighInTime === t.time;
                      return (
                        <TouchableOpacity
                          key={t.time}
                          onPress={() => setWeighInTime(t.time)}
                          accessibilityRole="button"
                          accessibilityLabel={`Reminder time ${t.label}`}
                          accessibilityState={{ selected: active }}
                          style={[
                            styles.chip,
                            {
                              borderRadius: radius.pill,
                              backgroundColor: active ? colors.chipActiveBg : colors.chipInactiveBg,
                              borderColor: active
                                ? colors.chipActiveBorder
                                : colors.chipInactiveBorder,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              typography.labelSm,
                              { color: active ? colors.textPrimary : colors.textSecondary },
                            ]}
                          >
                            {t.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}

                {reminderNote ? (
                  <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                    {reminderNote}
                  </Text>
                ) : null}
              </View>
            )}
          </GlassCard>

          {renderContinueCta('CONTINUE', () => goToStep('experience'))}
        </View>
      )}

      {/* STEP 5: WORKOUT EXPERIENCE */}
      {step === 'experience' && (
        <View style={{ gap: spacing.md }}>
          <GlassCard tier="blur" title="Workout experience">
            <Text style={[typography.bodySm, { color: colors.textSecondary, marginBottom: 10 }]}>
              Helps set weekly muscle volume and recommend the best training split for you.
            </Text>
            <View style={{ gap: 10 }}>
              {(['beginner', 'intermediate', 'advanced'] as TrainingLevel[]).map((lvl) => {
                const active = experience === lvl;
                return (
                  <TouchableOpacity
                    key={lvl}
                    onPress={() => {
                      setExperience(lvl);
                      setSplitManuallyChosen(false);
                    }}
                    style={[
                      styles.choiceCard,
                      {
                        borderRadius: radius.lg,
                        backgroundColor: active ? colors.overlayPill : colors.surfaceHigh,
                        borderColor: active ? colors.glassBorderHighlight : colors.glassBorder,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                        {lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                      </Text>
                      <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                        {EXPERIENCE_DESCRIPTIONS[lvl]}
                      </Text>
                    </View>
                    {active && <Check color={colors.primary} size={18} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </GlassCard>

          {renderContinueCta('CONTINUE', () => goToStep('days'))}
        </View>
      )}

      {/* STEP 5: TRAINING DAYS PER WEEK */}
      {step === 'days' && (
        <View style={{ gap: spacing.md }}>
          <GlassCard tier="blur" title="Training days per week">
            <Text style={[typography.bodySm, { color: colors.textSecondary, marginBottom: 12 }]}>
              Pick the schedule you can stick to most weeks — consistency beats ambition.
            </Text>
            <View style={styles.chipWrap}>
              {[2, 3, 4, 5, 6].map((days) => {
                const active = trainingDays === days;
                return (
                  <TouchableOpacity
                    key={days}
                    onPress={() => {
                      setTrainingDays(days);
                      setSplitManuallyChosen(false);
                    }}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radius.pill,
                        backgroundColor: active ? colors.chipActiveBg : colors.chipInactiveBg,
                        borderColor: active ? colors.chipActiveBorder : colors.chipInactiveBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.titleMd,
                        { color: active ? colors.textPrimary : colors.textSecondary },
                      ]}
                    >
                      {days} days/wk
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </GlassCard>

          {renderContinueCta('CONTINUE', () => goToStep('session'))}
        </View>
      )}

      {/* STEP 6: SESSION LENGTH */}
      {step === 'session' && (
        <View style={{ gap: spacing.md }}>
          <GlassCard tier="blur" title="How long is each session?">
            <Text style={[typography.bodySm, { color: colors.textSecondary, marginBottom: 12 }]}>
              Short sessions under 40 minutes focus on high-efficiency compound movements.
            </Text>
            <View style={styles.chipWrap}>
              {[
                { mins: 30, label: '30 min' },
                { mins: 45, label: '45 min' },
                { mins: 60, label: '60 min' },
                { mins: 75, label: '75 min' },
                { mins: 90, label: '90+ min' },
              ].map((opt) => {
                const active = sessionMinutes === opt.mins;
                return (
                  <TouchableOpacity
                    key={opt.mins}
                    onPress={() => {
                      setSessionMinutes(opt.mins);
                      setSplitManuallyChosen(false);
                    }}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radius.pill,
                        backgroundColor: active ? colors.chipActiveBg : colors.chipInactiveBg,
                        borderColor: active ? colors.chipActiveBorder : colors.chipInactiveBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.labelLg,
                        { color: active ? colors.textPrimary : colors.textSecondary },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </GlassCard>

          {renderContinueCta('CONTINUE', () => goToStep('equipment'))}
        </View>
      )}

      {/* STEP 7: EQUIPMENT */}
      {step === 'equipment' && (
        <View style={{ gap: spacing.md }}>
          <GlassCard tier="blur" title="Available equipment">
            <Text style={[typography.bodySm, { color: colors.textSecondary, marginBottom: 10 }]}>
              Only exercises matching your selected gear (plus bodyweight) will be scheduled.
            </Text>
            <View style={styles.chipWrap}>
              {EQUIPMENT_OPTIONS.map((item) => {
                const active = equipment.includes(item.id);
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => {
                      setEquipment((prev) =>
                        prev.includes(item.id)
                          ? prev.filter((x) => x !== item.id)
                          : [...prev, item.id],
                      );
                    }}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radius.pill,
                        backgroundColor: active ? colors.chipActiveBg : colors.chipInactiveBg,
                        borderColor: active ? colors.chipActiveBorder : colors.chipInactiveBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.labelLg,
                        { color: active ? colors.textPrimary : colors.textSecondary },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </GlassCard>

          {renderContinueCta('PREVIEW SUGGESTED PLAN', () => goToStep('split'))}
        </View>
      )}

      {/* STEP 8: YOUR SUGGESTED PLAN SPLIT PREVIEW */}
      {step === 'split' && (
        <View style={{ gap: spacing.md }}>
          <GlassCard
            tier="blur"
            title="Your Suggested Plan"
            icon={<Dumbbell color={colors.primary} size={18} />}
            badge={`${trainingDays}d • ${sessionMinutes}m`}
          >
            <Text style={[typography.bodyMd, { color: colors.textSecondary, marginBottom: 10 }]}>
              {splitRecommendation.reason}
            </Text>

            <View style={{ gap: 10 }}>
              {splitRecommendation.options.map((opt) => {
                const isRec = opt.id === splitRecommendation.recommended;
                const active = opt.id === activeSplitId;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    onPress={() => {
                      setSelectedSplit(opt.id);
                      setSplitManuallyChosen(true);
                    }}
                    style={[
                      styles.choiceCard,
                      {
                        borderRadius: radius.lg,
                        backgroundColor: active ? colors.overlayPill : colors.surfaceHigh,
                        borderColor: active ? colors.glassBorderHighlight : colors.glassBorder,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                          {opt.label}
                        </Text>
                        {isRec && (
                          <View
                            style={[
                              styles.platformBadge,
                              {
                                backgroundColor: colors.primaryContainer,
                                borderColor: colors.glassBorderHighlight,
                                borderRadius: radius.pill,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                typography.labelSm,
                                { color: colors.onPrimaryContainer, fontWeight: '700' },
                              ]}
                            >
                              Recommended
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                        Why: {opt.reason}
                      </Text>
                      <Text style={[typography.labelSm, { color: colors.warning }]}>
                        Trade-off: {opt.tradeOff}
                      </Text>
                    </View>
                    {active && <Check color={colors.primary} size={18} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </GlassCard>

          <GlassCard tier="translucent" title="Weekly Preview (In-Memory)">
            <View style={{ gap: 8 }}>
              {previewWorkouts.map((day) => (
                <GlassSurface key={day.name} tier="translucent" radius={radius.md}>
                  <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
                    {day.name}
                  </Text>
                  <Text style={[typography.labelSm, { color: colors.textSecondary, marginTop: 2 }]}>
                    {day.exercises.length > 0
                      ? day.exercises.map((e) => e.name).join(' • ')
                      : 'Bodyweight / mobility movements'}
                  </Text>
                </GlassSurface>
              ))}
            </View>
          </GlassCard>

          {renderContinueCta('CREATE ACCOUNT TO SAVE IT', () => goToStep('account'))}
        </View>
      )}

      {/* STEP 9: CREATE ACCOUNT TO SAVE IT + CONSENTS */}
      {step === 'account' && (
        <View style={{ gap: spacing.md }}>
          <GlassCard
            tier="blur"
            title="Create your account to save it"
            icon={<Mail color={colors.primary} size={18} />}
          >
            <Text style={[typography.bodySm, { color: colors.textSecondary, marginBottom: 10 }]}>
              Your workout preferences stay on-device only until your account and health data
              consent exist.
            </Text>

            {session?.user ? (
              <View style={{ gap: spacing.sm }}>
                <View
                  style={[
                    styles.banner,
                    {
                      backgroundColor: colors.overlayPill,
                      borderColor: colors.glassBorderHighlight,
                      borderRadius: radius.pill,
                      marginTop: 0,
                    },
                  ]}
                >
                  <ShieldCheck color={colors.primary} size={16} />
                  <Text style={[typography.bodySm, { color: colors.textPrimary, flex: 1 }]}>
                    Signed in as {session.user.email ?? 'Authenticated User'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.authButton,
                    {
                      backgroundColor: colors.surfaceHigh,
                      borderColor: colors.glassBorder,
                      borderRadius: radius.pill,
                    },
                  ]}
                  onPress={() => void signOutAndClearSession()}
                >
                  <LogOut color={colors.textSecondary} size={16} />
                  <Text style={[typography.labelMd, { color: colors.textSecondary }]}>
                    Switch Account / Sign Out
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ gap: spacing.sm }}>
                <View
                  style={[
                    styles.segmentRow,
                    { backgroundColor: colors.surfaceLow, borderRadius: radius.pill },
                  ]}
                >
                  {(
                    [
                      { id: 'signup' as const, label: 'Create Account' },
                      { id: 'signin' as const, label: 'Sign In' },
                    ] as const
                  ).map((mode) => {
                    const active = authMode === mode.id;
                    return (
                      <TouchableOpacity
                        key={mode.id}
                        style={[
                          styles.segmentBtn,
                          { borderRadius: radius.pill },
                          active && {
                            backgroundColor: colors.overlayPill,
                            borderWidth: 1,
                            borderColor: colors.glassBorderHighlight,
                          },
                        ]}
                        onPress={() => {
                          setAuthMode(mode.id);
                          setAuthError(null);
                          setAuthInfo(null);
                        }}
                      >
                        <Text
                          style={[
                            typography.labelSm,
                            { color: active ? colors.textPrimary : colors.textSecondary },
                          ]}
                        >
                          {mode.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.fieldCol}>
                  <Text style={[typography.labelSm, { color: colors.textSecondary }]}>Email</Text>
                  <TextInput
                    style={[
                      styles.authInput,
                      typography.bodyMd,
                      {
                        backgroundColor: colors.surfaceHigh,
                        borderColor: colors.glassBorderHighlight,
                        borderRadius: radius.pill,
                        color: colors.textPrimary,
                      },
                    ]}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    accessibilityLabel="Email"
                  />
                </View>

                <View style={styles.fieldCol}>
                  <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                    Password
                  </Text>
                  <TextInput
                    style={[
                      styles.authInput,
                      typography.bodyMd,
                      {
                        backgroundColor: colors.surfaceHigh,
                        borderColor: colors.glassBorderHighlight,
                        borderRadius: radius.pill,
                        color: colors.textPrimary,
                      },
                    ]}
                    value={password}
                    onChangeText={setPassword}
                    placeholder={
                      authMode === 'signup' ? 'Minimum 8 characters' : 'Enter your password'
                    }
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry
                    autoCapitalize="none"
                    accessibilityLabel="Password"
                  />
                </View>

                {authError && (
                  <View
                    style={[
                      styles.banner,
                      {
                        backgroundColor: colors.errorSubtleBg,
                        borderColor: colors.error,
                        borderRadius: radius.md,
                        marginTop: 2,
                      },
                    ]}
                  >
                    <ShieldAlert color={colors.error} size={16} />
                    <Text style={[typography.bodySm, { color: colors.error, flex: 1 }]}>
                      {authError}
                    </Text>
                  </View>
                )}

                {authInfo && (
                  <View
                    style={[
                      styles.banner,
                      {
                        backgroundColor: colors.overlayPill,
                        borderColor: colors.glassBorderHighlight,
                        borderRadius: radius.md,
                        marginTop: 2,
                      },
                    ]}
                  >
                    <ShieldCheck color={colors.primary} size={16} />
                    <Text style={[typography.bodySm, { color: colors.textPrimary, flex: 1 }]}>
                      {authInfo}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </GlassCard>

          <GlassCard tier="blur" title="Privacy & Consents">
            {[
              {
                title: 'Health data (Required)',
                desc: 'Needed before collecting body metrics, screening flags, and logs.',
                val: consentHealth,
                set: setConsentHealth,
              },
              {
                title: 'AI processing (Anonymous)',
                desc: 'Numbers only; meal photos never stored.',
                val: consentAI,
                set: setConsentAI,
              },
              {
                title: 'Crash analytics (Optional)',
                desc: 'Zero health values included.',
                val: consentAnalytics,
                set: setConsentAnalytics,
              },
            ].map((row) => (
              <View key={row.title} style={styles.consentRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
                    {row.title}
                  </Text>
                  <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                    {row.desc}
                  </Text>
                </View>
                <Switch
                  value={row.val}
                  onValueChange={row.set}
                  accessibilityLabel={row.title}
                  trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
                  thumbColor={row.val ? colors.onPrimaryContainer : colors.outline}
                />
              </View>
            ))}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 }}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Forgot password"
                onPress={() => router.push('/forgot-password')}
              >
                <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '600' }]}>
                  Forgot password?
                </Text>
              </TouchableOpacity>
              {(
                [
                  { id: 'privacy', label: 'Privacy Policy' },
                  { id: 'terms', label: 'Terms' },
                  { id: 'health', label: 'Health Disclaimer' },
                  { id: 'attributions', label: 'Data Sources' },
                ] as const
              ).map((doc) => (
                <TouchableOpacity
                  key={doc.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Read ${doc.label}`}
                  onPress={() => router.push(`/legal/${doc.id}` as never)}
                >
                  <Text style={[typography.labelSm, { color: colors.outline }]}>{doc.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </GlassCard>

          <TouchableOpacity
            style={[
              styles.whitePillCta,
              {
                backgroundColor: colors.ctaSurface,
                borderRadius: radius.pill,
                shadowColor: colors.sapphireElectric,
              },
              (isUnder18 || !consentHealth || authLoading) && styles.disabled,
            ]}
            onPress={() => void handleAuthenticateAndProceed()}
            disabled={isUnder18 || !consentHealth || authLoading}
            activeOpacity={0.85}
          >
            <Text style={[typography.labelLg, { color: colors.ctaText, fontWeight: '800' }]}>
              {authLoading ? 'SIGNING IN...' : 'SIGN IN & CONTINUE'}
            </Text>
            <View style={[styles.arrowCircle, { backgroundColor: colors.ctaIconBg }]}>
              {authLoading ? (
                <ActivityIndicator size="small" color={colors.ctaIconFg} />
              ) : (
                <ArrowRight color={colors.ctaIconFg} size={18} />
              )}
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* STEP 10: BODY METRICS & CLINICAL SAFETY SCREENING (Only AFTER account + health_data consent) */}
      {step === 'metrics' && (
        <View style={{ gap: spacing.md }}>
          {!session?.user || !consentHealth ? (
            <GlassCard tier="blur" title="Account & Consent Required">
              <Text style={[typography.bodyMd, { color: colors.textSecondary, marginBottom: 10 }]}>
                Health metrics and clinical safety screening can only be entered after signing in
                and granting Health Data consent.
              </Text>
              {renderContinueCta('BACK TO ACCOUNT & CONSENT', () => setStep('account'))}
            </GlassCard>
          ) : (
            <>
              <GlassCard tier="blur" title="Body Metrics & Activity" badge={`BMI: ${bmi}`}>
                <View style={styles.segmentGroup}>
                  <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                    Biological Sex (BMR)
                  </Text>
                  <View
                    style={[
                      styles.segmentRow,
                      { backgroundColor: colors.surfaceLow, borderRadius: radius.pill },
                    ]}
                  >
                    {(['male', 'female', 'other'] as Sex[]).map((s) => (
                      <TouchableOpacity
                        key={s}
                        style={[
                          styles.segmentBtn,
                          { borderRadius: radius.pill },
                          sex === s && {
                            backgroundColor: colors.overlayPill,
                            borderWidth: 1,
                            borderColor: colors.glassBorderHighlight,
                          },
                        ]}
                        onPress={() => setSex(s)}
                      >
                        <Text
                          style={[
                            typography.labelSm,
                            { color: sex === s ? colors.textPrimary : colors.textSecondary },
                          ]}
                        >
                          {s === 'male' ? 'Male' : s === 'female' ? 'Female' : 'Other'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: 8 }}>
                  {[
                    { label: 'Height (cm)', value: heightCm, set: setHeightCm, max: 3 },
                    { label: 'Current (kg)', value: weightKg, set: setWeightKg, max: 4 },
                    { label: 'Target (kg)', value: targetWeightKg, set: setTargetWeightKg, max: 4 },
                  ].map((f) => (
                    <View key={f.label} style={styles.dobCol}>
                      <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                        {f.label}
                      </Text>
                      <TextInput
                        style={[
                          styles.textInput,
                          typography.titleMd,
                          {
                            backgroundColor: colors.surfaceHigh,
                            borderColor: colors.glassBorderHighlight,
                            borderRadius: radius.pill,
                            color: colors.textPrimary,
                          },
                        ]}
                        value={f.value}
                        onChangeText={f.set}
                        keyboardType="numeric"
                        maxLength={f.max}
                      />
                    </View>
                  ))}
                </View>

                <View style={styles.segmentGroup}>
                  <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                    Daily Activity Level
                  </Text>
                  <View
                    style={[
                      styles.segmentRow,
                      { backgroundColor: colors.surfaceLow, borderRadius: radius.pill },
                    ]}
                  >
                    {(['sedentary', 'light', 'moderate', 'very_active'] as ActivityLevel[]).map(
                      (act) => (
                        <TouchableOpacity
                          key={act}
                          style={[
                            styles.segmentBtn,
                            { borderRadius: radius.pill },
                            activityLevel === act && {
                              backgroundColor: colors.overlayPill,
                              borderWidth: 1,
                              borderColor: colors.glassBorderHighlight,
                            },
                          ]}
                          onPress={() => setActivityLevel(act)}
                        >
                          <Text
                            style={[
                              typography.labelSm,
                              {
                                color:
                                  activityLevel === act ? colors.textPrimary : colors.textSecondary,
                              },
                            ]}
                          >
                            {act === 'sedentary'
                              ? 'Sedentary'
                              : act === 'light'
                                ? 'Light'
                                : act === 'moderate'
                                  ? 'Moderate'
                                  : 'Active'}
                          </Text>
                        </TouchableOpacity>
                      ),
                    )}
                  </View>
                </View>
              </GlassCard>

              <GlassCard
                tier="blur"
                title="Clinical Safety Screening"
                icon={<HeartPulse color={colors.primary} size={18} />}
              >
                <View style={styles.consentRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
                      History of Eating Disorder
                    </Text>
                    <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                      Forces Sensitive Mode and withholds all calorie and weight targets.
                    </Text>
                  </View>
                  <Switch
                    value={eatingDisorderHistory}
                    onValueChange={setEatingDisorderHistory}
                    accessibilityLabel="History of Eating Disorder"
                    trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
                    thumbColor={eatingDisorderHistory ? colors.onPrimaryContainer : colors.outline}
                  />
                </View>

                {sex !== 'male' && (
                  <View style={styles.consentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
                        Currently Pregnant or Nursing
                      </Text>
                      <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                        Withholds calorie & weight-loss deficit targets.
                      </Text>
                    </View>
                    <Switch
                      value={pregnancyOrNursing}
                      onValueChange={setPregnancyOrNursing}
                      accessibilityLabel="Currently Pregnant or Nursing"
                      trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
                      thumbColor={pregnancyOrNursing ? colors.onPrimaryContainer : colors.outline}
                    />
                  </View>
                )}

                <View style={styles.consentRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
                      Chronic Medical Conditions
                    </Text>
                    <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                      E.g., diabetes, cardiac, thyroid, or renal conditions (adds doctor caution).
                    </Text>
                  </View>
                  <Switch
                    value={medicalConditions.length > 0}
                    onValueChange={(enabled) => setMedicalConditions(enabled ? ['reported'] : [])}
                    accessibilityLabel="Chronic Medical Conditions"
                    trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
                    thumbColor={
                      medicalConditions.length > 0 ? colors.onPrimaryContainer : colors.outline
                    }
                  />
                </View>

                <View style={styles.chipSection}>
                  <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                    Current Injuries (Optional — auto-filters unsafe exercises)
                  </Text>
                  <View style={styles.chipWrap}>
                    {(['back', 'shoulder', 'knee', 'wrist', 'ankle'] as InjuryRegion[]).map(
                      (inj) => {
                        const active = injuries.includes(inj);
                        return (
                          <TouchableOpacity
                            key={inj}
                            style={[
                              styles.chip,
                              {
                                borderRadius: radius.pill,
                                backgroundColor: active
                                  ? colors.chipActiveBg
                                  : colors.chipInactiveBg,
                                borderColor: active
                                  ? colors.chipActiveBorder
                                  : colors.chipInactiveBorder,
                              },
                            ]}
                            onPress={() =>
                              setInjuries((prev) =>
                                prev.includes(inj)
                                  ? prev.filter((item) => item !== inj)
                                  : [...prev, inj],
                              )
                            }
                            accessibilityRole="button"
                            accessibilityLabel={`Injury ${inj}`}
                          >
                            <Text
                              style={[
                                typography.labelSm,
                                {
                                  color: active ? colors.textPrimary : colors.textSecondary,
                                  fontWeight: active ? '700' : '500',
                                },
                              ]}
                            >
                              {inj.charAt(0).toUpperCase() + inj.slice(1)}
                            </Text>
                          </TouchableOpacity>
                        );
                      },
                    )}
                  </View>
                </View>

                {screeningResult.status === 'caution' && screeningResult.reason && (
                  <View
                    style={[
                      styles.banner,
                      {
                        backgroundColor: colors.overlayPill,
                        borderColor: colors.glassBorderHighlight,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    <AlertTriangle color={colors.warning} size={18} />
                    <Text style={[typography.bodySm, { color: colors.textPrimary, flex: 1 }]}>
                      {screeningResult.reason}
                    </Text>
                  </View>
                )}

                {screeningResult.status === 'blocked' && (
                  <View
                    style={[
                      styles.banner,
                      {
                        backgroundColor: colors.overlayPill,
                        borderColor: colors.primary,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    <AlertTriangle color={colors.primary} size={18} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
                        Supportive Guidance
                      </Text>
                      <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                        {screeningResult.reason}
                      </Text>
                      {screeningResult.helplineResources &&
                      screeningResult.helplineResources.length > 0 ? (
                        screeningResult.helplineResources.map((h, i) => (
                          <Text key={i} style={[typography.labelSm, { color: colors.primary }]}>
                            {h.name}
                            {h.phone ? `: ${h.phone}` : ''}
                          </Text>
                        ))
                      ) : (
                        <Text style={[typography.labelSm, { color: colors.textMuted }]}>
                          Please consult a qualified healthcare professional or your local support
                          service.
                        </Text>
                      )}
                    </View>
                  </View>
                )}
              </GlassCard>

              {renderContinueCta('REVIEW MY PLAN', () => goToStep('plan'))}
            </>
          )}
        </View>
      )}

      {/* STEP 11: FINAL PERSONALIZED PLAN & SAVE */}
      {step === 'plan' && (
        <View style={{ gap: spacing.md }}>
          <GlassCard
            tier="blur"
            title={
              screeningResult.allowsCalorieTargets
                ? 'Your Instant Plan'
                : 'Safe Activity & Hydration Plan'
            }
            icon={<Sparkles color={colors.primary} size={18} />}
            badge="Ready to Save"
          >
            {!screeningResult.allowsCalorieTargets || !planTargets ? (
              <View style={{ gap: spacing.sm }}>
                <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
                  {screeningResult.reason}
                </Text>
                <Text style={[typography.labelMd, { color: colors.textMuted }]}>
                  No calorie, macro, or weight targets are generated for your profile. Hydration and
                  movement tracking remain available:
                </Text>
                <View style={styles.planGrid}>
                  <GlassSurface tier="translucent" radius={radius.md} style={styles.planMetricBox}>
                    <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                      Water Goal
                    </Text>
                    <Text style={[typography.headlineMd, { color: colors.water }]}>
                      {safeWaterMl.toLocaleString()} ml
                    </Text>
                  </GlassSurface>
                  <GlassSurface tier="translucent" radius={radius.md} style={styles.planMetricBox}>
                    <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                      Step Goal
                    </Text>
                    <Text style={[typography.headlineMd, { color: colors.primary }]}>
                      {safeDailySteps.toLocaleString()}
                    </Text>
                  </GlassSurface>
                </View>
              </View>
            ) : (
              <View style={styles.planGrid}>
                <GlassSurface tier="translucent" radius={radius.md} style={styles.planMetricBox}>
                  <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                    Daily Calories
                  </Text>
                  <Text style={[typography.headlineMd, { color: colors.calories }]}>
                    {planTargets.dailyCalories.toLocaleString()} kcal
                  </Text>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>
                    {planTargets.isFloorEnforced
                      ? 'Floor Enforced'
                      : `TDEE: ${planTargets.tdee} kcal`}
                  </Text>
                </GlassSurface>

                <GlassSurface tier="translucent" radius={radius.md} style={styles.planMetricBox}>
                  <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                    Macros (P/C/F)
                  </Text>
                  <Text style={[typography.headlineMd, { color: colors.textPrimary }]}>
                    {planTargets.proteinGrams}/{planTargets.carbsGrams}/{planTargets.fatGrams}g
                  </Text>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>
                    Deterministic split
                  </Text>
                </GlassSurface>

                <GlassSurface tier="translucent" radius={radius.md} style={styles.planMetricBox}>
                  <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                    Water Goal
                  </Text>
                  <Text style={[typography.headlineMd, { color: colors.water }]}>
                    {planTargets.waterMl.toLocaleString()} ml
                  </Text>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>~35 ml / kg</Text>
                </GlassSurface>

                <GlassSurface tier="translucent" radius={radius.md} style={styles.planMetricBox}>
                  <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                    Training Split
                  </Text>
                  <Text style={[typography.titleMd, { color: colors.primary }]}>
                    {splitRecommendation.options.find((o) => o.id === activeSplitId)?.label}
                  </Text>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>
                    {trainingDays}d × {sessionMinutes}m • {experience}
                  </Text>
                </GlassSurface>
              </View>
            )}
          </GlassCard>

          {saveError && (
            <View
              style={[
                styles.banner,
                {
                  backgroundColor: colors.errorSubtleBg,
                  borderColor: colors.error,
                  borderRadius: radius.md,
                  marginTop: 0,
                },
              ]}
            >
              <ShieldAlert color={colors.error} size={16} />
              <Text style={[typography.bodySm, { color: colors.error, flex: 1 }]}>{saveError}</Text>
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.whitePillCta,
              {
                backgroundColor: colors.ctaSurface,
                borderRadius: radius.pill,
                shadowColor: colors.sapphireElectric,
              },
              savingPlan && styles.disabled,
            ]}
            onPress={() => void handleCompleteOnboarding()}
            disabled={savingPlan}
            activeOpacity={0.85}
          >
            <Text style={[typography.labelLg, { color: colors.ctaText, fontWeight: '800' }]}>
              {savingPlan ? 'SAVING PLAN...' : 'START MY PLAN'}
            </Text>
            <View style={[styles.arrowCircle, { backgroundColor: colors.ctaIconBg }]}>
              {savingPlan ? (
                <ActivityIndicator size="small" color={colors.ctaIconFg} />
              ) : (
                <ArrowRight color={colors.ctaIconFg} size={18} />
              )}
            </View>
          </TouchableOpacity>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  backCircle: {
    width: 32,
    height: 32,
    borderRadius: 9999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  platformBadge: { paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  progressTrack: { width: '100%', height: 6, overflow: 'hidden', marginBottom: 4 },
  progressFill: { height: '100%' },
  textLinkBtn: { alignItems: 'center', paddingVertical: 10 },
  choiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    padding: 14,
  },
  dobCol: { flex: 1, gap: 4 },
  fieldCol: { gap: 4 },
  textInput: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 10,
    textAlign: 'center',
  },
  authInput: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    padding: 10,
    marginTop: 8,
  },
  authButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    gap: 16,
  },
  whitePillCta: {
    height: 54,
    paddingLeft: 24,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 6,
  },
  disabled: { opacity: 0.45 },
  arrowCircle: {
    width: 38,
    height: 38,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentGroup: { gap: 6, marginTop: 8 },
  segmentRow: { flexDirection: 'row', padding: 4, gap: 4 },
  segmentBtn: { flex: 1, paddingVertical: 8, alignItems: 'center' },
  planGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  planMetricBox: { width: '48%', gap: 4 },
  chipSection: { gap: 6, marginTop: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
});

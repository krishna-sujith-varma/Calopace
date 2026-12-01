import React, { useState, useMemo } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  HeartPulse,
  Mail,
  AlertTriangle,
  ArrowRight,
  LogOut,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  calculateBmi,
  calculateTargets,
  screen,
  STEP_GOALS,
  WATER_ML_PER_KG,
  MIN_WATER_ML,
  MAX_WATER_ML,
  type Sex,
  type Goal,
  type ActivityLevel,
  type PlanTargets,
} from '@calopace/engine';
import { useTheme } from '../src/theme';
import { GlassCard, GlassSurface } from '../src/components/glass';
import { Screen } from '../src/components/ui/Screen';
import { useAuthStore } from '../src/stores/authStore';
import { useTodayStore } from '../src/stores/todayStore';
import { getHelplinesForCountry } from '../src/lib/helplines';
import { supabase } from '../src/lib/supabase';
import {
  hydrateUserSession,
  persistOnboardingToSupabase,
  signOutAndClearSession,
} from '../src/lib/sessionData';

type OnboardingStage = 1 | 2 | 3;
type EmailAuthMode = 'signup' | 'signin';

export default function OnboardingScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography, reduceMotion } = useTheme();
  const { session, user, setProfile, setSensitiveMode, setSafetyScreening, setConsents } =
    useAuthStore();
  const { setTargets } = useTodayStore();

  const [stage, setStage] = useState<OnboardingStage>(1);

  // Stage 1: Auth & Age Gate
  const [birthDay, setBirthDay] = useState('14');
  const [birthMonth, setBirthMonth] = useState('08');
  const [birthYear, setBirthYear] = useState('1997');
  const [consentHealth, setConsentHealth] = useState(true);
  const [consentAI, setConsentAI] = useState(true);
  const [consentAnalytics, setConsentAnalytics] = useState(false);

  const [authMode, setAuthMode] = useState<EmailAuthMode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Stage 2: Body & Clinical Safety Screening
  const [sex, setSex] = useState<Sex>('male');
  const [heightCm, setHeightCm] = useState('176');
  const [weightKg, setWeightKg] = useState('82');
  const [targetWeightKg, setTargetWeightKg] = useState('75');
  const [goal, setGoal] = useState<Goal>('fat_loss');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [trainingDays, setTrainingDays] = useState(4);

  // Safety Flags
  const [eatingDisorderHistory, setEatingDisorderHistory] = useState(false);
  const [pregnancyOrNursing, setPregnancyOrNursing] = useState(false);

  // Stage 3: Progressive Preferences
  const [dietaryPreference, setDietaryPreference] = useState('Vegetarian');
  const [cuisine, setCuisine] = useState('North Indian');
  const [equipment, setEquipment] = useState('Dumbbells + Bench');

  const calculatedAge = useMemo(() => {
    const year = parseInt(birthYear, 10);
    const month = parseInt(birthMonth, 10);
    const day = parseInt(birthDay, 10);
    if (isNaN(year) || isNaN(month) || isNaN(day)) return 0;
    const today = new Date();
    let age = today.getFullYear() - year;
    const m = today.getMonth() + 1 - month;
    if (m < 0 || (m === 0 && today.getDate() < day)) {
      age--;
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

  const helplines = useMemo(() => getHelplinesForCountry('IN'), []);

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
        countryCode: 'IN',
        flags: { eatingDisorderHistory, pregnancyOrNursing },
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
    eatingDisorderHistory,
    pregnancyOrNursing,
    helplines,
  ]);

  // Strictly calls @calopace/engine calculateTargets ONLY when screeningResult.allowsCalorieTargets === true
  const planTargets: PlanTargets | null = useMemo(() => {
    if (!screeningResult.allowsCalorieTargets) {
      return null;
    }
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
        flags: { eatingDisorderHistory, pregnancyOrNursing },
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
    eatingDisorderHistory,
    pregnancyOrNursing,
  ]);

  const safeWaterMl = useMemo(() => {
    const raw = Math.round(numericWeight * WATER_ML_PER_KG);
    return Math.max(MIN_WATER_ML, Math.min(MAX_WATER_ML, raw));
  }, [numericWeight]);

  const safeDailySteps = STEP_GOALS[activityLevel] ?? 8000;

  const triggerHaptic = (style: Haptics.ImpactFeedbackStyle) => {
    if (!reduceMotion) {
      void Haptics.impactAsync(style);
    }
  };

  const handleProceedToStage2 = async () => {
    setAuthError(null);
    setAuthInfo(null);

    if (isUnder18) {
      const msg =
        'Calopace is designed for adults aged 18 and older. No data is stored and calorie targets are restricted.';
      setAuthError(msg);
      Alert.alert('18+ Required', msg);
      return;
    }
    if (!consentHealth) {
      const msg =
        'Health data storage consent is required to personalize your fitness and activity tracking.';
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

    triggerHaptic(Haptics.ImpactFeedbackStyle.Light);
    setStage(2);
  };

  const handleProceedToStage3 = () => {
    if (isUnder18) {
      Alert.alert('18+ Required', screeningResult.reason ?? 'Adults 18+ only.');
      return;
    }
    triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setStage(3);
  };

  const handleCompleteOnboarding = async () => {
    if (isUnder18) return;
    const activeUser = user ?? useAuthStore.getState().user;
    if (!activeUser) {
      setSaveError('Please sign in with your email before saving your plan.');
      setStage(1);
      return;
    }

    const isSensitive = eatingDisorderHistory || screeningResult.sensitiveModeForced;
    const nextProfile = {
      id: activeUser.id,
      date_of_birth: `${birthYear}-${birthMonth.padStart(2, '0')}-${birthDay.padStart(2, '0')}`,
      sex,
      height_cm: numericHeight,
      weight_kg: numericWeight,
      // Never store or expose weight targets when blocked
      target_weight_kg: screeningResult.allowsWeightTargets
        ? parseFloat(targetWeightKg) || null
        : null,
      goal,
      activity_level: activityLevel,
      training_days_per_week: trainingDays,
      sensitive_mode: isSensitive,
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
            // Blocked users get ZERO calorie, macro, or weight targets — hydration & steps only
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
      await persistOnboardingToSupabase({
        userId: activeUser.id,
        profile: nextProfile,
        consents: nextConsents,
        targets: nextTargets,
      });

      setSafetyScreening(screeningResult);
      setSensitiveMode(isSensitive);
      setConsents(nextConsents);
      setProfile(nextProfile);
      setTargets(nextTargets);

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

  return (
    <Screen>
      {/* Top Wordmark Banner */}
      <View style={styles.heroBanner}>
        <Text
          style={[
            typography.titleLg,
            { color: colors.primary, letterSpacing: 1.4, fontWeight: '800' },
          ]}
        >
          CALOPACE
        </Text>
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
          <Text style={[typography.labelSm, { color: colors.primary }]}>iOS & Android</Text>
        </View>
      </View>

      <View style={styles.header}>
        <Text style={[typography.headlineLg, { color: colors.textPrimary }]}>Get Started</Text>
        <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
          18+ clinical age gate, adaptive nutrition & strength coaching
        </Text>

        {/* Stage Switcher */}
        <View
          style={[
            styles.stageTabs,
            {
              backgroundColor: colors.glassBlur,
              borderColor: colors.glassBorder,
              borderRadius: radius.pill,
            },
          ]}
        >
          {[
            { id: 1 as const, label: '1. Sign In & Age' },
            { id: 2 as const, label: '2. Screening' },
            { id: 3 as const, label: '3. Plan & Prefs' },
          ].map((tab) => {
            const active = stage === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.stageTab,
                  { borderRadius: radius.pill },
                  active && {
                    backgroundColor: colors.glassCapsule,
                    borderWidth: 1,
                    borderColor: colors.glassBorderHighlight,
                  },
                ]}
                onPress={() => {
                  if (tab.id === 1) setStage(1);
                  if (tab.id === 2 && Boolean(session) && !isUnder18 && consentHealth) setStage(2);
                  if (tab.id === 3 && stage === 3) setStage(3);
                }}
                activeOpacity={0.8}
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
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* STAGE 1 */}
      {stage === 1 && (
        <View style={{ gap: spacing.md }}>
          <GlassCard tier="blur" title="Date of birth (18+ required)" badge="Step 1">
            <Text style={[typography.bodyMd, { color: colors.textSecondary, marginBottom: 8 }]}>
              Asked first so we never store data or show calorie targets for under-18 users.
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

          <GlassCard
            tier="blur"
            title="Account (Email & Password)"
            icon={<Mail color={colors.primary} size={18} />}
          >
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
                  onPress={() => {
                    void signOutAndClearSession();
                  }}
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
                desc: 'Store metrics, meals & workouts with RLS isolation.',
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
                  trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
                  thumbColor={row.val ? colors.onPrimaryContainer : colors.outline}
                />
              </View>
            ))}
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
            onPress={() => {
              void handleProceedToStage2();
            }}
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

      {/* STAGE 2 */}
      {stage === 2 && (
        <View style={{ gap: spacing.md }}>
          <GlassCard tier="blur" title="Stage A • Body & Goal" badge={`BMI: ${bmi}`}>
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
                Primary Goal
              </Text>
              <View
                style={[
                  styles.segmentRow,
                  { backgroundColor: colors.surfaceLow, borderRadius: radius.pill },
                ]}
              >
                {(['fat_loss', 'maintenance', 'muscle_gain'] as Goal[]).map((g) => (
                  <TouchableOpacity
                    key={g}
                    style={[
                      styles.segmentBtn,
                      { borderRadius: radius.pill },
                      goal === g && {
                        backgroundColor: colors.overlayPill,
                        borderWidth: 1,
                        borderColor: colors.glassBorderHighlight,
                      },
                    ]}
                    onPress={() => setGoal(g)}
                  >
                    <Text
                      style={[
                        typography.labelSm,
                        { color: goal === g ? colors.textPrimary : colors.textSecondary },
                      ]}
                    >
                      {g === 'fat_loss' ? 'Fat Loss' : g === 'maintenance' ? 'Maintain' : 'Muscle'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.segmentGroup}>
              <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                Activity Level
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

            <View style={styles.segmentGroup}>
              <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                Training Days / Week
              </Text>
              <View
                style={[
                  styles.segmentRow,
                  { backgroundColor: colors.surfaceLow, borderRadius: radius.pill },
                ]}
              >
                {[3, 4, 5, 6].map((days) => (
                  <TouchableOpacity
                    key={days}
                    style={[
                      styles.segmentBtn,
                      { borderRadius: radius.pill },
                      trainingDays === days && {
                        backgroundColor: colors.overlayPill,
                        borderWidth: 1,
                        borderColor: colors.glassBorderHighlight,
                      },
                    ]}
                    onPress={() => setTrainingDays(days)}
                  >
                    <Text
                      style={[
                        typography.labelSm,
                        {
                          color: trainingDays === days ? colors.textPrimary : colors.textSecondary,
                        },
                      ]}
                    >
                      {days}d
                    </Text>
                  </TouchableOpacity>
                ))}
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
                trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
                thumbColor={eatingDisorderHistory ? colors.onPrimaryContainer : colors.outline}
              />
            </View>

            {sex === 'female' && (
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
                  trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
                  thumbColor={pregnancyOrNursing ? colors.onPrimaryContainer : colors.outline}
                />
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

          <TouchableOpacity
            style={[
              styles.whitePillCta,
              {
                backgroundColor: colors.ctaSurface,
                borderRadius: radius.pill,
                shadowColor: colors.sapphireElectric,
              },
            ]}
            onPress={handleProceedToStage3}
            activeOpacity={0.85}
          >
            <Text style={[typography.labelLg, { color: colors.ctaText, fontWeight: '800' }]}>
              REVIEW MY PLAN
            </Text>
            <View style={[styles.arrowCircle, { backgroundColor: colors.ctaIconBg }]}>
              <ArrowRight color={colors.ctaIconFg} size={18} />
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* STAGE 3 */}
      {stage === 3 && (
        <View style={{ gap: spacing.md }}>
          <GlassCard
            tier="blur"
            title={
              screeningResult.allowsCalorieTargets
                ? 'Your Instant Plan'
                : 'Safe Activity & Hydration Plan'
            }
            icon={<Sparkles color={colors.primary} size={18} />}
            badge="Engine v1"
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
                    Step Goal
                  </Text>
                  <Text style={[typography.headlineMd, { color: colors.primary }]}>
                    {planTargets.dailySteps.toLocaleString()}
                  </Text>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>
                    Daily baseline
                  </Text>
                </GlassSurface>
              </View>
            )}
          </GlassCard>

          <GlassCard tier="blur" title="Personalize Your Plan" badge="Stage B">
            {[
              {
                title: 'Diet Preference',
                options: ['Vegetarian', 'Eggetarian', 'Non-Veg', 'Vegan'],
                val: dietaryPreference,
                set: setDietaryPreference,
              },
              {
                title: 'Primary Cuisine',
                options: ['North Indian', 'South Indian', 'Mediterranean', 'Global'],
                val: cuisine,
                set: setCuisine,
              },
              {
                title: 'Training Equipment',
                options: ['Full Gym', 'Dumbbells + Bench', 'Bodyweight'],
                val: equipment,
                set: setEquipment,
              },
            ].map((group) => (
              <View key={group.title} style={styles.chipSection}>
                <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                  {group.title}
                </Text>
                <View style={styles.chipWrap}>
                  {group.options.map((item) => {
                    const active = group.val === item;
                    return (
                      <TouchableOpacity
                        key={item}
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
                        onPress={() => group.set(item)}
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
                          {item}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}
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
            onPress={() => {
              void handleCompleteOnboarding();
            }}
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
  platformBadge: { paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  header: { gap: 6 },
  stageTabs: { flexDirection: 'row', padding: 4, gap: 4, borderWidth: 1, marginTop: 6 },
  stageTab: { flex: 1, paddingVertical: 9, alignItems: 'center', justifyContent: 'center' },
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

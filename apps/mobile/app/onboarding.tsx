import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  HeartPulse,
  UserCheck,
  Mail,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  calculateBmr,
  calculateTdee,
  calculateBmi,
  calculateTargets,
  screen,
  type Sex,
  type Goal,
  type ActivityLevel,
  type PlanTargets,
} from '@calopace/engine';
import { colors, radius, spacing, typography } from '../src/theme/tokens';
import { GlassCard, GlassSurface } from '../src/components/glass';
import { SapphireBackdrop } from '../src/components/ui/SapphireBackdrop';
import { useAuthStore } from '../src/stores/authStore';
import { useTodayStore } from '../src/stores/todayStore';

type OnboardingStage = 1 | 2 | 3;

export default function OnboardingScreen() {
  const router = useRouter();
  const { setProfile, setSensitiveMode } = useAuthStore();
  const { setTargets } = useTodayStore();

  const [stage, setStage] = useState<OnboardingStage>(1);

  // Stage 1: Auth & Age Gate
  const [birthDay, setBirthDay] = useState('14');
  const [birthMonth, setBirthMonth] = useState('08');
  const [birthYear, setBirthYear] = useState('1997');
  const [consentHealth, setConsentHealth] = useState(true);
  const [consentAI, setConsentAI] = useState(true);
  const [consentAnalytics, setConsentAnalytics] = useState(false);
  const [authMethod, setAuthMethod] = useState<'demo' | 'apple' | 'google' | 'email'>('demo');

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

  const isUnder18 = calculatedAge > 0 && calculatedAge < 18;
  const numericHeight = parseFloat(heightCm) || 170;
  const numericWeight = parseFloat(weightKg) || 70;
  const bmi = useMemo(
    () => calculateBmi(numericWeight, numericHeight),
    [numericWeight, numericHeight],
  );

  const screeningResult = useMemo(() => {
    return screen({
      ageYears: calculatedAge || 25,
      sex,
      heightCm: numericHeight,
      weightKg: numericWeight,
      targetWeightKg: parseFloat(targetWeightKg) || numericWeight,
      goal,
      activityLevel,
      trainingDaysPerWeek: trainingDays,
      flags: { eatingDisorderHistory, pregnancyOrNursing },
    });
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
  ]);

  const planTargets: PlanTargets = useMemo(() => {
    try {
      return calculateTargets({
        ageYears: calculatedAge || 25,
        sex,
        heightCm: numericHeight,
        weightKg: numericWeight,
        targetWeightKg: parseFloat(targetWeightKg) || numericWeight,
        goal: screeningResult.allowsCalorieTargets ? goal : 'maintenance',
        activityLevel,
        trainingDaysPerWeek: trainingDays,
        flags: { eatingDisorderHistory, pregnancyOrNursing },
      });
    } catch {
      const bmr = calculateBmr(numericWeight, numericHeight, calculatedAge || 25, sex);
      const tdee = calculateTdee(bmr, activityLevel);
      return {
        dailyCalories: Math.max(sex === 'male' ? 1500 : 1200, tdee - 400),
        proteinGrams: Math.round(numericWeight * 1.8),
        carbsGrams: 210,
        fatGrams: 65,
        waterMl: 2500,
        dailySteps: 10000,
        trainingDaysPerWeek: trainingDays,
        bmr,
        tdee,
        calorieDelta: -400,
        isFloorEnforced: false,
      };
    }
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
    screeningResult,
  ]);

  const handleProceedToStage2 = () => {
    if (isUnder18) {
      Alert.alert(
        '18+ Required',
        'Calopace is clinically designed for adults aged 18 and older. Calorie targets are restricted for under-18 users.',
      );
      return;
    }
    if (!consentHealth) {
      Alert.alert(
        'Consent Required',
        'Health data storage consent is required to create your personalized fitness and nutrition plan.',
      );
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setStage(2);
  };

  const handleProceedToStage3 = () => {
    if (screeningResult.status === 'blocked' && !screeningResult.sensitiveModeForced) {
      Alert.alert('Clinical Guardrail', screeningResult.reason ?? 'Safety block triggered.');
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setStage(3);
  };

  const handleCompleteOnboarding = () => {
    const isSensitive = eatingDisorderHistory || screeningResult.sensitiveModeForced;

    setProfile({
      id: 'demo-user-1',
      date_of_birth: `${birthYear}-${birthMonth.padStart(2, '0')}-${birthDay.padStart(2, '0')}`,
      sex,
      height_cm: numericHeight,
      weight_kg: numericWeight,
      target_weight_kg: parseFloat(targetWeightKg) || numericWeight,
      goal,
      activity_level: activityLevel,
      training_days_per_week: trainingDays,
      sensitive_mode: isSensitive,
      is_onboarded: true,
    });
    setSensitiveMode(isSensitive);
    setTargets({
      calories: planTargets.dailyCalories,
      protein: planTargets.proteinGrams,
      carbs: planTargets.carbsGrams,
      fat: planTargets.fatGrams,
      water: planTargets.waterMl,
      steps: planTargets.dailySteps,
    });

    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace('/(tabs)/today');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <SapphireBackdrop />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* FitPulse-Style Sapphire Brand Banner (Stitch Screen 03) */}
        <View style={styles.heroBanner}>
          <Text style={styles.brandWordmark}>CALOPACE</Text>
          <View style={styles.platformBadge}>
            <Text style={styles.platformBadgeText}>iOS & Android</Text>
          </View>
        </View>

        <View style={styles.header}>
          <Text style={styles.title}>Welcome Back!</Text>
          <Text style={styles.subtitle}>
            18+ clinical age gate, adaptive Indian nutrition & strength coaching
          </Text>

          {/* Segmented Glass Pill Switcher */}
          <View style={styles.stageTabs}>
            <TouchableOpacity
              style={[styles.stageTab, stage === 1 && styles.activeStageTab]}
              onPress={() => setStage(1)}
              activeOpacity={0.8}
            >
              <Text style={[styles.stageTabText, stage === 1 && styles.activeStageTabText]}>
                1. Sign In & Age
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.stageTab, stage === 2 && styles.activeStageTab]}
              onPress={() => {
                if (stage > 1 || (!isUnder18 && consentHealth)) setStage(2);
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.stageTabText, stage === 2 && styles.activeStageTabText]}>
                2. Screening
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.stageTab, stage === 3 && styles.activeStageTab]}
              onPress={() => {
                if (stage === 3) setStage(3);
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.stageTabText, stage === 3 && styles.activeStageTabText]}>
                3. Plan & Prefs
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* STAGE 1: AUTH & 18+ GATE */}
        {stage === 1 && (
          <View style={styles.panelContainer}>
            <GlassCard tier="blur" title="Date of birth (18+ required)" badge="Step 1">
              <Text style={styles.cardDesc}>
                Asked first so we never store data or show calorie targets for under-18 users.
              </Text>

              <View style={styles.dobRow}>
                <View style={styles.dobCol}>
                  <Text style={styles.inputLabel}>Day</Text>
                  <TextInput
                    style={styles.textInput}
                    value={birthDay}
                    onChangeText={setBirthDay}
                    keyboardType="number-pad"
                    maxLength={2}
                  />
                </View>
                <View style={styles.dobCol}>
                  <Text style={styles.inputLabel}>Month</Text>
                  <TextInput
                    style={styles.textInput}
                    value={birthMonth}
                    onChangeText={setBirthMonth}
                    keyboardType="number-pad"
                    maxLength={2}
                  />
                </View>
                <View style={styles.dobCol}>
                  <Text style={styles.inputLabel}>Year</Text>
                  <TextInput
                    style={styles.textInput}
                    value={birthYear}
                    onChangeText={setBirthYear}
                    keyboardType="number-pad"
                    maxLength={4}
                  />
                </View>
              </View>

              {isUnder18 ? (
                <View style={styles.dangerBanner}>
                  <ShieldAlert color="#FF6B6B" size={18} />
                  <Text style={styles.dangerText}>
                    You must be at least 18 years old. Calopace strictly enforces adult clinical
                    guidelines.
                  </Text>
                </View>
              ) : (
                calculatedAge >= 18 && (
                  <View style={styles.verifiedBanner}>
                    <ShieldCheck color={colors.dark.sapphireIce} size={16} />
                    <Text style={styles.verifiedText}>Age verified: {calculatedAge} years old</Text>
                  </View>
                )
              )}
            </GlassCard>

            <GlassCard tier="blur" title="Sign in or Demo Access">
              <View style={styles.authList}>
                <TouchableOpacity
                  style={[styles.authButton, authMethod === 'demo' && styles.authButtonSelected]}
                  onPress={() => setAuthMethod('demo')}
                >
                  <UserCheck color={colors.dark.sapphireIce} size={18} />
                  <Text style={styles.authButtonText}>Demo Guest Access (Instant)</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.authButton, authMethod === 'apple' && styles.authButtonSelected]}
                  onPress={() => setAuthMethod('apple')}
                >
                  <ShieldCheck color="#FFFFFF" size={18} />
                  <Text style={styles.authButtonText}>Continue with Apple (iOS)</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.authButton, authMethod === 'google' && styles.authButtonSelected]}
                  onPress={() => setAuthMethod('google')}
                >
                  <Sparkles color={colors.dark.sapphireAzure} size={18} />
                  <Text style={styles.authButtonText}>Continue with Google</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.authButton, authMethod === 'email' && styles.authButtonSelected]}
                  onPress={() => setAuthMethod('email')}
                >
                  <Mail color={colors.dark.textSecondary} size={18} />
                  <Text style={styles.authButtonText}>arjun@calopace.in (Email)</Text>
                </TouchableOpacity>
              </View>
            </GlassCard>

            <GlassCard tier="blur" title="Privacy & Consents">
              <View style={styles.consentRow}>
                <View style={styles.consentTextGroup}>
                  <Text style={styles.consentTitle}>Health data (Required)</Text>
                  <Text style={styles.consentDesc}>
                    Store metrics, meals & workouts with RLS isolation.
                  </Text>
                </View>
                <Switch
                  value={consentHealth}
                  onValueChange={setConsentHealth}
                  trackColor={{
                    false: colors.dark.surfaceHigh,
                    true: colors.dark.sapphireElectric,
                  }}
                  thumbColor={consentHealth ? colors.dark.sapphireIce : '#FFFFFF'}
                />
              </View>
              <View style={styles.consentRow}>
                <View style={styles.consentTextGroup}>
                  <Text style={styles.consentTitle}>AI processing (Anonymous)</Text>
                  <Text style={styles.consentDesc}>Numbers only; meal photos never stored.</Text>
                </View>
                <Switch
                  value={consentAI}
                  onValueChange={setConsentAI}
                  trackColor={{
                    false: colors.dark.surfaceHigh,
                    true: colors.dark.sapphireElectric,
                  }}
                  thumbColor={consentAI ? colors.dark.sapphireIce : '#FFFFFF'}
                />
              </View>
              <View style={styles.consentRow}>
                <View style={styles.consentTextGroup}>
                  <Text style={styles.consentTitle}>Crash analytics (Optional)</Text>
                  <Text style={styles.consentDesc}>Zero health values included.</Text>
                </View>
                <Switch
                  value={consentAnalytics}
                  onValueChange={setConsentAnalytics}
                  trackColor={{
                    false: colors.dark.surfaceHigh,
                    true: colors.dark.sapphireElectric,
                  }}
                  thumbColor={consentAnalytics ? colors.dark.sapphireIce : '#FFFFFF'}
                />
              </View>
            </GlassCard>

            {/* FitPulse Luminous White Pill CTA */}
            <TouchableOpacity
              style={[
                styles.whitePillCta,
                (isUnder18 || !consentHealth) && styles.whitePillCtaDisabled,
              ]}
              onPress={handleProceedToStage2}
              disabled={isUnder18 || !consentHealth}
              activeOpacity={0.85}
            >
              <Text style={styles.whitePillCtaText}>SIGN IN & CONTINUE</Text>
              <View style={styles.whitePillArrowCircle}>
                <ArrowRight color={colors.dark.sapphireIce} size={18} />
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* STAGE 2: ESSENTIALS & CLINICAL SCREENING */}
        {stage === 2 && (
          <View style={styles.panelContainer}>
            <GlassCard tier="blur" title="Stage A • Body & Goal" badge={`BMI: ${bmi}`}>
              <View style={styles.segmentGroup}>
                <Text style={styles.inputLabel}>Biological Sex (BMR)</Text>
                <View style={styles.segmentRow}>
                  {(['male', 'female'] as Sex[]).map((s) => (
                    <TouchableOpacity
                      key={s}
                      style={[styles.segmentBtn, sex === s && styles.segmentBtnActive]}
                      onPress={() => setSex(s)}
                    >
                      <Text
                        style={[styles.segmentBtnText, sex === s && styles.segmentBtnTextActive]}
                      >
                        {s === 'male' ? 'Male' : 'Female'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.dobRow}>
                <View style={styles.dobCol}>
                  <Text style={styles.inputLabel}>Height (cm)</Text>
                  <TextInput
                    style={styles.textInput}
                    value={heightCm}
                    onChangeText={setHeightCm}
                    keyboardType="numeric"
                    maxLength={3}
                  />
                </View>
                <View style={styles.dobCol}>
                  <Text style={styles.inputLabel}>Current (kg)</Text>
                  <TextInput
                    style={styles.textInput}
                    value={weightKg}
                    onChangeText={setWeightKg}
                    keyboardType="numeric"
                    maxLength={4}
                  />
                </View>
                <View style={styles.dobCol}>
                  <Text style={styles.inputLabel}>Target (kg)</Text>
                  <TextInput
                    style={styles.textInput}
                    value={targetWeightKg}
                    onChangeText={setTargetWeightKg}
                    keyboardType="numeric"
                    maxLength={4}
                  />
                </View>
              </View>

              <View style={styles.segmentGroup}>
                <Text style={styles.inputLabel}>Primary Goal</Text>
                <View style={styles.segmentRow}>
                  {(['fat_loss', 'maintenance', 'muscle_gain'] as Goal[]).map((g) => (
                    <TouchableOpacity
                      key={g}
                      style={[styles.segmentBtn, goal === g && styles.segmentBtnActive]}
                      onPress={() => setGoal(g)}
                    >
                      <Text
                        style={[styles.segmentBtnText, goal === g && styles.segmentBtnTextActive]}
                      >
                        {g === 'fat_loss'
                          ? 'Fat Loss'
                          : g === 'maintenance'
                            ? 'Maintain'
                            : 'Muscle'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.segmentGroup}>
                <Text style={styles.inputLabel}>Activity Level</Text>
                <View style={styles.segmentRow}>
                  {(['sedentary', 'light', 'moderate', 'very_active'] as ActivityLevel[]).map(
                    (act) => (
                      <TouchableOpacity
                        key={act}
                        style={[
                          styles.segmentBtn,
                          activityLevel === act && styles.segmentBtnActive,
                        ]}
                        onPress={() => setActivityLevel(act)}
                      >
                        <Text
                          style={[
                            styles.segmentBtnText,
                            activityLevel === act && styles.segmentBtnTextActive,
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
                <Text style={styles.inputLabel}>Training Days / Week</Text>
                <View style={styles.segmentRow}>
                  {[3, 4, 5, 6].map((days) => (
                    <TouchableOpacity
                      key={days}
                      style={[styles.segmentBtn, trainingDays === days && styles.segmentBtnActive]}
                      onPress={() => setTrainingDays(days)}
                    >
                      <Text
                        style={[
                          styles.segmentBtnText,
                          trainingDays === days && styles.segmentBtnTextActive,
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
              icon={<HeartPulse color={colors.dark.sapphireIce} size={18} />}
            >
              <View style={styles.consentRow}>
                <View style={styles.consentTextGroup}>
                  <Text style={styles.consentTitle}>History of Eating Disorder</Text>
                  <Text style={styles.consentDesc}>
                    Forces Sensitive Mode: hides calorie numbers & focuses on habits.
                  </Text>
                </View>
                <Switch
                  value={eatingDisorderHistory}
                  onValueChange={setEatingDisorderHistory}
                  trackColor={{
                    false: colors.dark.surfaceHigh,
                    true: colors.dark.sapphireElectric,
                  }}
                  thumbColor={eatingDisorderHistory ? colors.dark.sapphireIce : '#FFFFFF'}
                />
              </View>

              {eatingDisorderHistory && (
                <View style={styles.sensitiveWarningBanner}>
                  <ShieldAlert color={colors.dark.sapphireIce} size={18} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sensitiveWarningTitle}>Sensitive Mode Enabled</Text>
                    <Text style={styles.sensitiveWarningText}>
                      Calorie and macro numbers will be concealed. Tele-MANAS: 14416 | Beat: 0808
                      801 0677
                    </Text>
                  </View>
                </View>
              )}

              {sex === 'female' && (
                <View style={styles.consentRow}>
                  <View style={styles.consentTextGroup}>
                    <Text style={styles.consentTitle}>Currently Pregnant or Nursing</Text>
                    <Text style={styles.consentDesc}>Blocks calorie deficit targets.</Text>
                  </View>
                  <Switch
                    value={pregnancyOrNursing}
                    onValueChange={setPregnancyOrNursing}
                    trackColor={{
                      false: colors.dark.surfaceHigh,
                      true: colors.dark.sapphireElectric,
                    }}
                    thumbColor={pregnancyOrNursing ? colors.dark.sapphireIce : '#FFFFFF'}
                  />
                </View>
              )}

              {bmi < 18.5 && (
                <View style={styles.dangerBanner}>
                  <AlertTriangle color={colors.dark.sapphireIce} size={18} />
                  <Text style={styles.dangerText}>
                    BMI {bmi} (underweight). Caloric deficit is blocked; maintenance enforced.
                  </Text>
                </View>
              )}
            </GlassCard>

            <TouchableOpacity
              style={styles.whitePillCta}
              onPress={handleProceedToStage3}
              activeOpacity={0.85}
            >
              <Text style={styles.whitePillCtaText}>CALCULATE DETERMINISTIC PLAN</Text>
              <View style={styles.whitePillArrowCircle}>
                <ArrowRight color={colors.dark.sapphireIce} size={18} />
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* STAGE 3: INSTANT PLAN PREVIEW & PREFS */}
        {stage === 3 && (
          <View style={styles.panelContainer}>
            <GlassCard
              tier="blur"
              title="Your Instant Plan"
              icon={<Sparkles color={colors.dark.sapphireIce} size={18} />}
              badge="Engine v1"
            >
              <View style={styles.planGrid}>
                <GlassSurface tier="translucent" radius={radius.md} style={styles.planMetricBox}>
                  <Text style={styles.metricLabel}>Daily Calories</Text>
                  <Text style={[styles.metricValue, { color: colors.dark.sapphireIce }]}>
                    {eatingDisorderHistory
                      ? 'Concealed'
                      : `${planTargets.dailyCalories.toLocaleString()} kcal`}
                  </Text>
                  <Text style={styles.metricSub}>
                    {planTargets.isFloorEnforced
                      ? 'Floor Enforced'
                      : `TDEE: ${planTargets.tdee} kcal`}
                  </Text>
                </GlassSurface>

                <GlassSurface tier="translucent" radius={radius.md} style={styles.planMetricBox}>
                  <Text style={styles.metricLabel}>Macros (P/C/F)</Text>
                  <Text style={styles.metricValue}>
                    {eatingDisorderHistory
                      ? 'Habit Mode'
                      : `${planTargets.proteinGrams}/${planTargets.carbsGrams}/${planTargets.fatGrams}g`}
                  </Text>
                  <Text style={styles.metricSub}>Deterministic split</Text>
                </GlassSurface>

                <GlassSurface tier="translucent" radius={radius.md} style={styles.planMetricBox}>
                  <Text style={styles.metricLabel}>Water Goal</Text>
                  <Text style={[styles.metricValue, { color: colors.dark.sapphireIce }]}>
                    {planTargets.waterMl.toLocaleString()} ml
                  </Text>
                  <Text style={styles.metricSub}>~35 ml / kg</Text>
                </GlassSurface>

                <GlassSurface tier="translucent" radius={radius.md} style={styles.planMetricBox}>
                  <Text style={styles.metricLabel}>Step Goal</Text>
                  <Text style={[styles.metricValue, { color: colors.dark.sapphireAzure }]}>
                    {planTargets.dailySteps.toLocaleString()}
                  </Text>
                  <Text style={styles.metricSub}>Daily baseline</Text>
                </GlassSurface>
              </View>
            </GlassCard>

            <GlassCard tier="blur" title="Personalize Your Plan" badge="Stage B">
              <View style={styles.chipSection}>
                <Text style={styles.chipSectionTitle}>Diet Preference</Text>
                <View style={styles.chipWrap}>
                  {['Vegetarian', 'Eggetarian', 'Non-Veg', 'Vegan'].map((item) => (
                    <TouchableOpacity
                      key={item}
                      style={[styles.chip, dietaryPreference === item && styles.chipActive]}
                      onPress={() => setDietaryPreference(item)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          dietaryPreference === item && styles.chipTextActive,
                        ]}
                      >
                        {item}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.chipSection}>
                <Text style={styles.chipSectionTitle}>Primary Cuisine</Text>
                <View style={styles.chipWrap}>
                  {['North Indian', 'South Indian', 'Mediterranean', 'Global'].map((item) => (
                    <TouchableOpacity
                      key={item}
                      style={[styles.chip, cuisine === item && styles.chipActive]}
                      onPress={() => setCuisine(item)}
                    >
                      <Text style={[styles.chipText, cuisine === item && styles.chipTextActive]}>
                        {item}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.chipSection}>
                <Text style={styles.chipSectionTitle}>Training Equipment</Text>
                <View style={styles.chipWrap}>
                  {['Full Gym', 'Dumbbells + Bench', 'Bodyweight'].map((item) => (
                    <TouchableOpacity
                      key={item}
                      style={[styles.chip, equipment === item && styles.chipActive]}
                      onPress={() => setEquipment(item)}
                    >
                      <Text style={[styles.chipText, equipment === item && styles.chipTextActive]}>
                        {item}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </GlassCard>

            <TouchableOpacity
              style={styles.whitePillCta}
              onPress={handleCompleteOnboarding}
              activeOpacity={0.85}
            >
              <Text style={styles.whitePillCtaText}>START MY PLAN</Text>
              <View style={styles.whitePillArrowCircle}>
                <ArrowRight color={colors.dark.sapphireIce} size={18} />
              </View>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.dark.bgStart },
  scrollContent: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  brandWordmark: {
    ...typography.titleLg,
    color: colors.dark.sapphireIce,
    letterSpacing: 1.4,
    fontWeight: '800',
  },
  platformBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(3, 25, 91, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
  },
  platformBadgeText: { ...typography.labelSm, color: colors.dark.sapphireIce },
  header: { gap: 6 },
  title: { ...typography.headlineLg, color: colors.dark.textPrimary },
  subtitle: { ...typography.bodyMd, color: colors.dark.textSecondary },
  stageTabs: {
    flexDirection: 'row',
    backgroundColor: 'rgba(6, 8, 14, 0.65)',
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    marginTop: 6,
  },
  stageTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeStageTab: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.35)',
  },
  stageTabText: { ...typography.labelSm, color: colors.dark.textSecondary },
  activeStageTabText: { color: '#FFFFFF', fontWeight: '700' },
  panelContainer: { gap: spacing.md },
  cardDesc: { ...typography.bodyMd, color: colors.dark.textSecondary, marginBottom: 8 },
  dobRow: { flexDirection: 'row', gap: spacing.sm },
  dobCol: { flex: 1, gap: 4 },
  inputLabel: { ...typography.labelSm, color: colors.dark.textSecondary },
  textInput: {
    backgroundColor: colors.dark.surfaceHigh,
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.25)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
    color: colors.dark.textPrimary,
    ...typography.titleMd,
    textAlign: 'center',
  },
  dangerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(147, 0, 10, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(255, 180, 171, 0.35)',
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.xs,
  },
  dangerText: { ...typography.bodySm, color: '#FFB4AB', flex: 1 },
  verifiedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(25, 81, 252, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    marginTop: spacing.xs,
  },
  verifiedText: { ...typography.bodySm, color: colors.dark.sapphireIce, fontWeight: '600' },
  authList: { gap: spacing.sm },
  authButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dark.surfaceHigh,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  authButtonSelected: {
    borderColor: colors.dark.sapphireIce,
    backgroundColor: 'rgba(25, 81, 252, 0.24)',
  },
  authButtonText: { ...typography.labelLg, color: colors.dark.textPrimary },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    gap: spacing.md,
  },
  consentTextGroup: { flex: 1 },
  consentTitle: { ...typography.labelLg, color: colors.dark.textPrimary },
  consentDesc: { ...typography.bodySm, color: colors.dark.textSecondary },
  whitePillCta: {
    height: 54,
    borderRadius: radius.pill,
    backgroundColor: '#FFFFFF',
    paddingLeft: 24,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: colors.dark.sapphireElectric,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 6,
  },
  whitePillCtaDisabled: { opacity: 0.45 },
  whitePillCtaText: {
    ...typography.labelLg,
    color: colors.dark.bgStart,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  whitePillArrowCircle: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.sapphireDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentGroup: { gap: 6, marginTop: spacing.xs },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: colors.dark.surfaceLow,
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: 'rgba(25, 81, 252, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
  },
  segmentBtnText: { ...typography.labelSm, color: colors.dark.textSecondary },
  segmentBtnTextActive: { color: '#FFFFFF', fontWeight: '700' },
  sensitiveWarningBanner: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: 'rgba(25, 81, 252, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.xs,
  },
  sensitiveWarningTitle: { ...typography.labelLg, color: colors.dark.sapphireIce },
  sensitiveWarningText: { ...typography.bodySm, color: colors.dark.textPrimary, marginTop: 2 },
  planGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  planMetricBox: { width: '48%', gap: 4 },
  metricLabel: { ...typography.labelSm, color: colors.dark.textSecondary },
  metricValue: { ...typography.headlineMd, color: colors.dark.textPrimary },
  metricSub: { ...typography.labelSm, color: colors.dark.outline },
  chipSection: { gap: 6, marginTop: spacing.xs },
  chipSectionTitle: { ...typography.labelSm, color: colors.dark.textSecondary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: colors.dark.surfaceHigh,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  chipActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderColor: colors.dark.sapphireIce,
  },
  chipText: { ...typography.labelSm, color: colors.dark.textSecondary },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
});

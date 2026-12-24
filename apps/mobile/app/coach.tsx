import React, { type ComponentRef, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Moon,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Check,
  Pencil,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../src/theme';
import { GlassCard, GlassSurface } from '../src/components/glass';
import { SapphireBackdrop } from '../src/components/ui';
import { useTodayStore } from '../src/stores/todayStore';
import { useAuthStore } from '../src/stores/authStore';
import { useCoachStore, type CoachMessage } from '../src/stores/userActivityStores';
import {
  commitEasyLogProposal,
  requestCoachTurn,
  updateDraftFoodItemGrams,
  type PendingProposalCard,
} from '../src/lib/easyLog';
import { logFoodOffline } from '../src/lib/syncEngine';
import { supabase } from '../src/lib/supabase';
import { getWorkerBaseUrl } from '../src/lib/workerClient';
import {
  formatTargetChangeExplanation,
  formatWhatShouldIEatReply,
  getContextualQuickPrompts,
  pickMealsWithinRemainingMacros,
} from '../src/lib/coachHelpers';

export default function CoachScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography, reduceMotion, isDark, setThemeMode } = useTheme();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const workerConfigured = Boolean(getWorkerBaseUrl());
  const [coachMode, setCoachMode] = useState<'all' | 'meals' | 'training'>('all');
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [draftGramsByItem, setDraftGramsByItem] = useState<Record<string, string>>({});
  const [draftWorkoutWeight, setDraftWorkoutWeight] = useState<Record<string, string>>({});

  const { caloriesLogged, calorieTarget, proteinLogged, proteinTarget, addFoodLog } =
    useTodayStore();
  const { sensitiveMode, allowsCalorieTargets, consents, profile, safetyStatus, user } =
    useAuthStore();
  const goal = profile?.goal ?? 'maintenance';
  const { messages, addedSuggestionIds, appendMessages, markSuggestionAdded, updateProposalCard } =
    useCoachStore();

  const isBlocked = safetyStatus === 'blocked' || !allowsCalorieTargets;
  const hideCalorieMetrics = sensitiveMode || isBlocked || calorieTarget === null;

  const remainingKcal = calorieTarget !== null ? Math.max(0, calorieTarget - caloriesLogged) : null;
  const remainingProt =
    proteinTarget !== null ? Math.max(0, Math.round(proteinTarget - proteinLogged)) : null;

  const initialGreeting: CoachMessage = useMemo(
    () => ({
      id: 'init-greeting',
      role: 'coach',
      text: hideCalorieMetrics
        ? 'AI Easy Log is ready. Tell me what you ate or trained (for example "2 rotis and a katori dal" or "bench 60 kg 3 sets of 8") and review the confirmation card before saving.'
        : 'AI Easy Log & Coach ready. Tell me what you ate or trained (e.g. "2 rotis and a katori dal") — I will match the food/exercise, compute exact nutrition, and wait for your Confirm tap before saving.',
    }),
    [hideCalorieMetrics],
  );

  const visibleMessages = messages.length > 0 ? messages : [initialGreeting];

  const handleSendPrompt = async (promptOverride?: string) => {
    const clean = (promptOverride ?? inputText).trim();
    if (!clean || !consents.ai_processing || sending) return;
    if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const userMsg: CoachMessage = { id: `user-${Date.now()}`, role: 'user', text: clean };
    if (!promptOverride) setInputText('');

    // App-driven deterministic suggestions for "What should I eat?" (AI never invents macros)
    if (/what\s+should\s+i\s+eat/i.test(clean)) {
      const suggestions = pickMealsWithinRemainingMacros({
        remainingCalories: remainingKcal,
        remainingProteinGrams: remainingProt,
        hideCalories: hideCalorieMetrics,
        allergens: profile?.allergens,
      });
      appendMessages([
        userMsg,
        {
          id: `coach-${Date.now()}`,
          role: 'coach',
          text: formatWhatShouldIEatReply({
            suggestions,
            hideCalories: hideCalorieMetrics,
            remainingCalories: remainingKcal,
            remainingProteinGrams: remainingProt,
          }),
        },
      ]);
      return;
    }

    // Engine-backed explanation for "Why did my target change?"
    if (/why\s+did\s+my\s+target\s+change/i.test(clean)) {
      const checkins = useTodayStore.getState().dailyCheckins;
      const latestWithReason = checkins.find(
        (c) => Boolean(c.calorie_adjustment_reason) || Boolean(c.training_adjustment_reason),
      );
      const reason =
        latestWithReason?.calorie_adjustment_reason ??
        latestWithReason?.training_adjustment_reason ??
        null;
      appendMessages([
        userMsg,
        {
          id: `coach-${Date.now()}`,
          role: 'coach',
          text: formatTargetChangeExplanation({
            engineReason: reason,
            hideCalories: hideCalorieMetrics,
          }),
        },
      ]);
      return;
    }

    setSending(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token ?? null;
      const apiBaseUrl = getWorkerBaseUrl();

      const result = await requestCoachTurn({
        message: clean,
        goal,
        sensitiveMode,
        blocked: isBlocked,
        aiProcessingConsent: consents.ai_processing,
        accessToken,
        apiBaseUrl,
      });

      const coachMsg: CoachMessage = {
        id: `coach-${Date.now()}`,
        role: 'coach',
        text: result.reply,
        proposalCards: result.cards,
      };
      appendMessages([userMsg, coachMsg]);
    } finally {
      setSending(false);
    }
  };

  const resolvedFoodItems = (card: PendingProposalCard) =>
    card.type === 'log_food' ? card.items.filter((i) => i.status === 'resolved') : [];
  const handleConfirmProposal = async (msgId: string, card: PendingProposalCard) => {
    if (!user?.id || !consents.health_data || card.committed) return;
    if (card.type === 'log_food' && resolvedFoodItems(card).length === 0) return;
    if (!reduceMotion) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await commitEasyLogProposal(user.id, card);
    updateProposalCard(msgId, card.id, (prev) => ({ ...prev, committed: true }));
    if (editingCardId === card.id) setEditingCardId(null);
  };

  const handleAddSuggestion = (msg: CoachMessage) => {
    if (!msg.suggestion || addedSuggestionIds[msg.id] || !consents.health_data) return;
    if (!reduceMotion) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const sug = msg.suggestion;
    if (user?.id) {
      void logFoodOffline({
        userId: user.id,
        name: sug.name,
        servingUnit: sug.serving,
        servingGrams: 150,
        mealSlot: 'Snack',
        calories: sug.calories,
        protein: sug.protein,
        carbs: sug.carbs,
        fat: sug.fat,
        fiber: 0,
        method: 'AI Coach',
      });
    } else {
      addFoodLog({
        name: sug.name,
        serving: sug.serving,
        mealSlot: 'Snack',
        calories: sug.calories,
        protein: sug.protein,
        carbs: sug.carbs,
        fat: sug.fat,
        method: 'AI Coach',
      });
    }
    markSuggestionAdded(msg.id);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgStart }}>
      <SapphireBackdrop />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[styles.container, { paddingHorizontal: spacing.md, paddingTop: insets.top + 8 }]}
        >
          {/* Top Bar (Stitch 07_ai_coach.html frosted contextual header) */}
          <View
            style={[
              styles.topBar,
              {
                borderBottomColor: colors.divider,
                borderBottomWidth: 1,
                paddingBottom: 10,
                marginBottom: 8,
              },
            ]}
          >
            <TouchableOpacity
              onPress={() => router.back()}
              style={[
                styles.backBtn,
                {
                  backgroundColor: colors.glassTranslucent,
                  borderColor: colors.glassBorderHighlight,
                  borderRadius: radius.pill,
                },
              ]}
              accessibilityLabel="Back"
            >
              <ArrowLeft color={colors.sapphireIce} size={20} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={[typography.titleLg, { color: colors.textPrimary }]}>Ask AI Coach</Text>
            </View>
            <View
              accessibilityElementsHidden
              style={[
                styles.shieldBadge,
                {
                  backgroundColor: colors.overlayPill,
                  borderColor: colors.glassBorderHighlight,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <ShieldCheck color={colors.sapphireIce} size={16} />
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Toggle light or dark theme"
              onPress={() => setThemeMode(isDark ? 'light' : 'dark')}
              style={[
                styles.shieldBadge,
                {
                  backgroundColor: colors.glassTranslucent,
                  borderColor: colors.glassBorderHighlight,
                  borderRadius: radius.pill,
                },
              ]}
            >
              {isDark ? (
                <Sun color={colors.sapphireIce} size={16} />
              ) : (
                <Moon color={colors.primary} size={16} />
              )}
            </TouchableOpacity>
          </View>

          {!consents.ai_processing ? (
            <GlassCard tier="translucent" title="AI Processing Withdrawn" badge="Consent Required">
              <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
                AI Processing consent is withdrawn. Turn it back on under Me → Privacy Consents
                whenever you want to chat or use Coach.
              </Text>
            </GlassCard>
          ) : null}

          {!workerConfigured ? (
            <GlassSurface
              tier="translucent"
              radius={radius.lg}
              contentStyle={{ paddingVertical: 8, paddingHorizontal: 12 }}
              style={{ marginBottom: 8 }}
            >
              <Text
                style={[typography.labelSm, { color: colors.textSecondary, textAlign: 'center' }]}
              >
                Offline mode: replies come from the on-device assistant, not the live AI coach.
              </Text>
            </GlassSurface>
          ) : null}

          {/* Messages */}
          <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            contentContainerStyle={{ gap: spacing.md, paddingBottom: 20 }}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: !reduceMotion })}
          >
            {/* Live AI Coach Context Hero Card (single flat surface, no nested glass or glow) */}
            <GlassSurface tier="translucent" radius={radius.xl} contentStyle={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: colors.overlayPill,
                    borderWidth: 1,
                    borderColor: colors.glassBorderHighlight,
                  }}
                >
                  <Sparkles color={colors.sapphireIce} size={20} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                    {new Date().getHours() < 12
                      ? 'Morning Nutrition & Plan'
                      : new Date().getHours() < 17
                        ? 'Afternoon Protein Sync'
                        : 'Evening Nutrition & Lift Sync'}
                  </Text>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>
                    Anonymous context • Zero PII shared
                  </Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    paddingVertical: 8,
                    paddingHorizontal: 4,
                    borderRadius: radius.md,
                    backgroundColor: colors.surfaceContainer,
                    borderWidth: 1,
                    borderColor: colors.glassBorder,
                  }}
                >
                  <Text
                    style={[
                      typography.labelMd,
                      styles.tabular,
                      { color: colors.sapphireIce, fontWeight: '700' },
                    ]}
                  >
                    {!hideCalorieMetrics && remainingKcal !== null
                      ? `${remainingKcal} kcal`
                      : 'Balanced'}
                  </Text>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>Remaining</Text>
                </View>
                <View
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    paddingVertical: 8,
                    paddingHorizontal: 4,
                    borderRadius: radius.md,
                    backgroundColor: colors.surfaceContainer,
                    borderWidth: 1,
                    borderColor: colors.glassBorder,
                  }}
                >
                  <Text
                    style={[
                      typography.labelMd,
                      styles.tabular,
                      { color: colors.macroProtein, fontWeight: '700' },
                    ]}
                  >
                    {!hideCalorieMetrics && remainingProt !== null ? `${remainingProt}g` : 'Steady'}
                  </Text>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>Protein Gap</Text>
                </View>
                <View
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    paddingVertical: 8,
                    paddingHorizontal: 4,
                    borderRadius: radius.md,
                    backgroundColor: colors.surfaceContainer,
                    borderWidth: 1,
                    borderColor: colors.glassBorder,
                  }}
                >
                  <Text
                    style={[typography.labelMd, { color: colors.textPrimary, fontWeight: '700' }]}
                  >
                    {goal === 'fat_loss'
                      ? 'Fat Loss'
                      : goal === 'muscle_gain'
                        ? 'Gain'
                        : 'Maintain'}
                  </Text>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>Focus</Text>
                </View>
              </View>
            </GlassSurface>

            {/* Interactive Coach Mode Segmented Pill (All | Meals | Training) */}
            <GlassSurface
              tier="translucent"
              radius={radius.pill}
              contentStyle={{ flexDirection: 'row', padding: 4, gap: 4 }}
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'meals', label: 'Meals' },
                  { id: 'training', label: 'Training' },
                ] as const
              ).map((mode) => {
                const active = coachMode === mode.id;
                return (
                  <TouchableOpacity
                    key={mode.id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => setCoachMode(mode.id)}
                    style={{
                      flex: 1,
                      minHeight: 38,
                      borderRadius: radius.pill,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: active ? colors.overlayPill : 'transparent',
                      borderWidth: active ? 1 : 0,
                      borderColor: active ? colors.glassBorderHighlight : 'transparent',
                    }}
                  >
                    <Text
                      style={[
                        typography.labelMd,
                        {
                          color: active ? colors.textPrimary : colors.textSecondary,
                          fontWeight: active ? '700' : '500',
                        },
                      ]}
                    >
                      {mode.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </GlassSurface>
            {visibleMessages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <View key={msg.id} style={isUser ? styles.userBubbleWrap : styles.coachBubbleWrap}>
                  <GlassSurface
                    tier={isUser ? 'capsule' : 'translucent'}
                    radius={radius.xl}
                    contentStyle={styles.bubbleContent}
                    style={
                      isUser
                        ? { backgroundColor: colors.primaryContainer, borderColor: colors.primary }
                        : undefined
                    }
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        marginBottom: 4,
                      }}
                    >
                      {!isUser && <Sparkles color={colors.primary} size={14} />}
                      <Text
                        style={[
                          typography.labelSm,
                          { color: isUser ? colors.onPrimaryContainer : colors.primary },
                        ]}
                      >
                        {isUser ? 'YOU' : 'CALOPACE COACH'}
                      </Text>
                    </View>
                    <Text
                      style={[
                        typography.bodyMd,
                        { color: isUser ? colors.onPrimaryContainer : colors.textPrimary },
                      ]}
                    >
                      {msg.text}
                    </Text>

                    {/* Structured AI Easy Log Confirmation Cards */}
                    {msg.proposalCards && msg.proposalCards.length > 0 && (
                      <View style={{ gap: 10, marginTop: 12 }}>
                        {msg.proposalCards.map((card) => {
                          const isEditing = editingCardId === card.id;
                          if (card.type === 'log_food') {
                            const hasResolved = card.items.some((i) => i.status === 'resolved');
                            return (
                              <View
                                key={card.id}
                                style={[
                                  styles.proposalCard,
                                  {
                                    backgroundColor: colors.surfaceContainer,
                                    borderColor: card.committed
                                      ? colors.primary
                                      : colors.glassBorderHighlight,
                                    borderRadius: radius.lg,
                                  },
                                ]}
                              >
                                <View style={styles.proposalHeaderRow}>
                                  <Text
                                    style={[
                                      typography.labelMd,
                                      { color: colors.textPrimary, textTransform: 'capitalize' },
                                    ]}
                                  >
                                    {hasResolved ? `Log to ${card.mealType}` : 'Unresolved food'}
                                  </Text>
                                  {!hideCalorieMetrics && card.totals && (
                                    <Text
                                      style={[
                                        typography.labelMd,
                                        styles.tabular,
                                        { color: colors.primary },
                                      ]}
                                    >
                                      {card.totals.calories} kcal • P {card.totals.protein}g
                                    </Text>
                                  )}
                                </View>

                                {card.items.map((item) => {
                                  if (item.status === 'unresolved' || !item.nutrition) {
                                    return (
                                      <View key={item.id} style={styles.unresolvedBox}>
                                        <Text
                                          style={[
                                            typography.bodyMd,
                                            { color: colors.textPrimary, fontWeight: '700' },
                                          ]}
                                        >
                                          I couldn&apos;t find &ldquo;{item.queryName}&rdquo;
                                        </Text>
                                        <Text
                                          style={[typography.labelSm, { color: colors.outline }]}
                                        >
                                          No fabricated numbers shown. Choose how to log it:
                                        </Text>
                                        <View style={styles.unresolvedActionsRow}>
                                          <TouchableOpacity
                                            onPress={() =>
                                              router.push({
                                                pathname: '/(tabs)/food',
                                                params: { q: item.queryName },
                                              })
                                            }
                                            accessibilityRole="button"
                                            accessibilityLabel={`Search ${item.queryName} in Food`}
                                            style={[
                                              styles.secondaryActionBtn,
                                              {
                                                borderColor: colors.primary,
                                                borderRadius: radius.pill,
                                              },
                                            ]}
                                          >
                                            <Text
                                              style={[
                                                typography.labelSm,
                                                { color: colors.primary },
                                              ]}
                                            >
                                              Search
                                            </Text>
                                          </TouchableOpacity>
                                          <TouchableOpacity
                                            onPress={() =>
                                              router.push({
                                                pathname: '/(tabs)/food',
                                                params: { q: item.queryName, action: 'create' },
                                              })
                                            }
                                            accessibilityRole="button"
                                            accessibilityLabel={`Create food ${item.queryName}`}
                                            style={[
                                              styles.secondaryActionBtn,
                                              {
                                                borderColor: colors.glassBorder,
                                                borderRadius: radius.pill,
                                              },
                                            ]}
                                          >
                                            <Text
                                              style={[
                                                typography.labelSm,
                                                { color: colors.textPrimary },
                                              ]}
                                            >
                                              Create food
                                            </Text>
                                          </TouchableOpacity>
                                          <TouchableOpacity
                                            onPress={() =>
                                              router.push({
                                                pathname: '/(tabs)/food',
                                                params: { q: item.queryName, action: 'build' },
                                              })
                                            }
                                            accessibilityRole="button"
                                            accessibilityLabel={`Build from ingredients for ${item.queryName}`}
                                            style={[
                                              styles.secondaryActionBtn,
                                              {
                                                borderColor: colors.glassBorder,
                                                borderRadius: radius.pill,
                                              },
                                            ]}
                                          >
                                            <Text
                                              style={[
                                                typography.labelSm,
                                                { color: colors.textPrimary },
                                              ]}
                                            >
                                              Build from ingredients
                                            </Text>
                                          </TouchableOpacity>
                                        </View>
                                      </View>
                                    );
                                  }

                                  return (
                                    <View key={item.id} style={styles.proposalItemRow}>
                                      <View style={{ flex: 1 }}>
                                        <View style={styles.proposalItemTitleRow}>
                                          <Text
                                            style={[
                                              typography.bodyMd,
                                              { color: colors.textPrimary },
                                            ]}
                                          >
                                            {item.displayName}
                                          </Text>
                                          <View
                                            style={[
                                              styles.badgePill,
                                              {
                                                backgroundColor: colors.overlayPill,
                                                borderRadius: radius.xs,
                                              },
                                            ]}
                                          >
                                            <Text
                                              style={[
                                                typography.labelSm,
                                                { color: colors.primary },
                                              ]}
                                            >
                                              {item.source === 'user' ? 'My Food' : 'Verified'}
                                            </Text>
                                          </View>
                                        </View>
                                        <Text
                                          style={[
                                            typography.labelSm,
                                            styles.tabular,
                                            { color: colors.outline },
                                          ]}
                                        >
                                          {item.quantity} {item.unit} ({item.grams}g)
                                          {!hideCalorieMetrics
                                            ? ` • ${item.nutrition.calories} kcal • P ${item.nutrition.protein}g • C ${item.nutrition.carbs}g • F ${item.nutrition.fat}g`
                                            : ''}
                                        </Text>
                                        {isEditing && !card.committed && (
                                          <View style={styles.editRow}>
                                            <Text
                                              style={[
                                                typography.labelSm,
                                                { color: colors.textSecondary },
                                              ]}
                                            >
                                              Grams:
                                            </Text>
                                            <TextInput
                                              value={
                                                draftGramsByItem[item.id] ?? String(item.grams)
                                              }
                                              onChangeText={(txt) => {
                                                setDraftGramsByItem((prev) => ({
                                                  ...prev,
                                                  [item.id]: txt,
                                                }));
                                                const parsed = Number(txt);
                                                if (Number.isFinite(parsed) && parsed > 0) {
                                                  updateProposalCard(msg.id, card.id, (prevCard) =>
                                                    prevCard.type === 'log_food'
                                                      ? updateDraftFoodItemGrams(
                                                          prevCard,
                                                          item.id,
                                                          parsed,
                                                        )
                                                      : prevCard,
                                                  );
                                                }
                                              }}
                                              keyboardType="numeric"
                                              style={[
                                                styles.inlineNumberInput,
                                                typography.labelMd,
                                                {
                                                  color: colors.textPrimary,
                                                  borderColor: colors.glassBorder,
                                                  backgroundColor: colors.surfaceHigh,
                                                  borderRadius: radius.md,
                                                },
                                              ]}
                                            />
                                          </View>
                                        )}
                                      </View>
                                    </View>
                                  );
                                })}

                                {!card.committed ? (
                                  <View style={styles.cardActionsRow}>
                                    {hasResolved && (
                                      <TouchableOpacity
                                        style={[
                                          styles.secondaryActionBtn,
                                          {
                                            borderColor: colors.glassBorder,
                                            borderRadius: radius.pill,
                                          },
                                        ]}
                                        onPress={() =>
                                          setEditingCardId((prev) =>
                                            prev === card.id ? null : card.id,
                                          )
                                        }
                                      >
                                        <Pencil color={colors.textPrimary} size={14} />
                                        <Text
                                          style={[
                                            typography.labelSm,
                                            { color: colors.textPrimary },
                                          ]}
                                        >
                                          {isEditing ? 'Done Editing' : 'Edit'}
                                        </Text>
                                      </TouchableOpacity>
                                    )}
                                    <TouchableOpacity
                                      style={[
                                        styles.secondaryActionBtn,
                                        {
                                          borderColor: colors.glassBorder,
                                          borderRadius: radius.pill,
                                        },
                                      ]}
                                      onPress={() =>
                                        updateProposalCard(msg.id, card.id, () => null)
                                      }
                                    >
                                      <X color={colors.outline} size={14} />
                                      <Text style={[typography.labelSm, { color: colors.outline }]}>
                                        Dismiss
                                      </Text>
                                    </TouchableOpacity>
                                    {hasResolved && (
                                      <TouchableOpacity
                                        style={[
                                          styles.confirmActionBtn,
                                          {
                                            backgroundColor: colors.primary,
                                            borderRadius: radius.pill,
                                          },
                                        ]}
                                        onPress={() => void handleConfirmProposal(msg.id, card)}
                                        accessibilityRole="button"
                                        accessibilityLabel="Confirm and log food"
                                      >
                                        <Check color={colors.onPrimary} size={14} />
                                        <Text
                                          style={[typography.labelMd, { color: colors.onPrimary }]}
                                        >
                                          Confirm
                                        </Text>
                                      </TouchableOpacity>
                                    )}
                                  </View>
                                ) : (
                                  <Text style={[typography.labelMd, { color: colors.primary }]}>
                                    ✓ Saved to Food Log (AI Coach)
                                  </Text>
                                )}
                              </View>
                            );
                          }

                          return (
                            <View
                              key={card.id}
                              style={[
                                styles.proposalCard,
                                {
                                  backgroundColor: colors.surfaceContainer,
                                  borderColor: card.committed
                                    ? colors.primary
                                    : colors.glassBorderHighlight,
                                  borderRadius: radius.lg,
                                },
                              ]}
                            >
                              <View style={styles.proposalHeaderRow}>
                                <Text style={[typography.labelMd, { color: colors.textPrimary }]}>
                                  {card.matchedExerciseName}
                                </Text>
                                <View
                                  style={[
                                    styles.badgePill,
                                    {
                                      backgroundColor: colors.overlayPill,
                                      borderRadius: radius.xs,
                                    },
                                  ]}
                                >
                                  <Text style={[typography.labelSm, { color: colors.primary }]}>
                                    {card.isEstimate ? 'Estimate' : 'Verified Exercise'}
                                  </Text>
                                </View>
                              </View>
                              <Text
                                style={[
                                  typography.labelSm,
                                  styles.tabular,
                                  { color: colors.outline },
                                ]}
                              >
                                {card.sets.length} sets • {card.sets[0]?.reps ?? 8} reps @{' '}
                                {card.sets[0]?.weightKg ?? 0} kg
                              </Text>

                              {isEditing && !card.committed && (
                                <View style={styles.editRow}>
                                  <Text
                                    style={[typography.labelSm, { color: colors.textSecondary }]}
                                  >
                                    Weight (kg):
                                  </Text>
                                  <TextInput
                                    value={
                                      draftWorkoutWeight[card.id] ??
                                      String(card.sets[0]?.weightKg ?? 0)
                                    }
                                    onChangeText={(txt) => {
                                      setDraftWorkoutWeight((prev) => ({
                                        ...prev,
                                        [card.id]: txt,
                                      }));
                                      const parsed = Number(txt);
                                      if (Number.isFinite(parsed) && parsed >= 0) {
                                        updateProposalCard(msg.id, card.id, (prevCard) =>
                                          prevCard.type === 'log_workout'
                                            ? {
                                                ...prevCard,
                                                sets: prevCard.sets.map((s) => ({
                                                  ...s,
                                                  weightKg: parsed,
                                                })),
                                              }
                                            : prevCard,
                                        );
                                      }
                                    }}
                                    keyboardType="numeric"
                                    style={[
                                      styles.inlineNumberInput,
                                      typography.labelMd,
                                      {
                                        color: colors.textPrimary,
                                        borderColor: colors.glassBorder,
                                        backgroundColor: colors.surfaceHigh,
                                        borderRadius: radius.md,
                                      },
                                    ]}
                                  />
                                </View>
                              )}

                              {!card.committed ? (
                                <View style={styles.cardActionsRow}>
                                  <TouchableOpacity
                                    style={[
                                      styles.secondaryActionBtn,
                                      {
                                        borderColor: colors.glassBorder,
                                        borderRadius: radius.pill,
                                      },
                                    ]}
                                    onPress={() =>
                                      setEditingCardId((prev) =>
                                        prev === card.id ? null : card.id,
                                      )
                                    }
                                  >
                                    <Pencil color={colors.textPrimary} size={14} />
                                    <Text
                                      style={[typography.labelSm, { color: colors.textPrimary }]}
                                    >
                                      {isEditing ? 'Done' : 'Edit'}
                                    </Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    style={[
                                      styles.confirmActionBtn,
                                      {
                                        backgroundColor: colors.primary,
                                        borderRadius: radius.pill,
                                      },
                                    ]}
                                    onPress={() => void handleConfirmProposal(msg.id, card)}
                                    accessibilityRole="button"
                                    accessibilityLabel="Confirm and log workout"
                                  >
                                    <Check color={colors.onPrimary} size={14} />
                                    <Text style={[typography.labelMd, { color: colors.onPrimary }]}>
                                      Confirm
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              ) : (
                                <Text style={[typography.labelMd, { color: colors.primary }]}>
                                  ✓ Saved {card.sets.length} sets to Train Log
                                </Text>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    )}

                    {/* Legacy suggestion chip compatibility (calories stripped when sensitive/blocked) */}
                    {msg.suggestion && (
                      <View
                        style={[
                          styles.suggestionCard,
                          {
                            backgroundColor: colors.surfaceHigh,
                            borderColor: colors.glassBorderHighlight,
                            borderRadius: radius.lg,
                            marginTop: 10,
                          },
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                            {msg.suggestion.name}
                          </Text>
                          {!hideCalorieMetrics && (
                            <Text style={[typography.labelSm, { color: colors.outline }]}>
                              {msg.suggestion.serving} • {msg.suggestion.calories} kcal •{' '}
                              {msg.suggestion.protein}g P
                            </Text>
                          )}
                        </View>
                        <TouchableOpacity
                          style={[
                            styles.addSuggestionBtn,
                            {
                              backgroundColor: addedSuggestionIds[msg.id]
                                ? colors.surfaceContainer
                                : colors.primary,
                              borderRadius: radius.pill,
                            },
                          ]}
                          onPress={() => handleAddSuggestion(msg)}
                          disabled={!!addedSuggestionIds[msg.id]}
                        >
                          <Check
                            color={addedSuggestionIds[msg.id] ? colors.primary : colors.onPrimary}
                            size={14}
                          />
                          <Text
                            style={[
                              typography.labelMd,
                              {
                                color: addedSuggestionIds[msg.id]
                                  ? colors.primary
                                  : colors.onPrimary,
                              },
                            ]}
                          >
                            {addedSuggestionIds[msg.id] ? 'Added' : 'Confirm'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </GlassSurface>
                </View>
              );
            })}

            {sending && (
              <View style={{ alignSelf: 'flex-start' }}>
                <GlassSurface
                  tier="translucent"
                  radius={radius.xl}
                  contentStyle={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                  }}
                >
                  <ActivityIndicator size="small" color={colors.sapphireIce} />
                  <Text style={[typography.labelMd, { color: colors.textSecondary }]}>
                    Thinking...
                  </Text>
                </GlassSurface>
              </View>
            )}

            {/* Mode-Filtered Quick Prompt Chips */}
            <View style={styles.promptChipsRow}>
              {(coachMode === 'meals'
                ? [
                    'What should I eat?',
                    '2 rotis and a katori dal for dinner',
                    'High-protein veg snacks',
                    'Low-oil dal recipe',
                  ]
                : coachMode === 'training'
                  ? [
                      'bench 60 kg 3 sets of 8',
                      'squat 80 kg 4 sets of 6',
                      'ran 5 km in 30 minutes',
                      ...(hideCalorieMetrics ? [] : ['Why did my target change?']),
                    ]
                  : getContextualQuickPrompts({ hideCalories: hideCalorieMetrics })
              ).map((chip) => (
                <TouchableOpacity
                  key={chip}
                  style={[
                    styles.promptChip,
                    {
                      backgroundColor: colors.surfaceContainer,
                      borderColor: colors.glassBorder,
                      borderRadius: radius.pill,
                    },
                  ]}
                  onPress={() => void handleSendPrompt(chip)}
                >
                  <Text style={[typography.labelSm, { color: colors.textSecondary }]}>{chip}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {/* Input Bar */}
          <View
            style={[
              styles.inputBar,
              { borderTopColor: colors.glassBorder, paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder={
                !consents.ai_processing
                  ? 'Enable AI Processing consent in Me → Privacy Consents to chat...'
                  : hideCalorieMetrics
                    ? 'Describe a meal or workout to prepare a log...'
                    : remainingProt !== null
                      ? `Try "2 rotis and 1 katori dal" (${remainingProt}g protein left)...`
                      : 'Try "2 rotis and a katori dal" or "bench 60 kg 3 sets of 8"...'
              }
              placeholderTextColor={colors.outline}
              editable={consents.ai_processing && !sending}
              style={[
                styles.inputField,
                typography.bodyMd,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.surfaceHigh,
                  borderColor: colors.glassBorder,
                  borderRadius: radius.pill,
                },
              ]}
              onSubmitEditing={() => void handleSendPrompt()}
              returnKeyType="send"
            />
            <TouchableOpacity
              style={[
                styles.sendBtn,
                {
                  backgroundColor:
                    consents.ai_processing && !sending ? colors.primary : colors.surfaceContainer,
                  borderColor: colors.glassBorderHighlight,
                  borderRadius: radius.pill,
                },
              ]}
              onPress={() => void handleSendPrompt()}
              disabled={!consents.ai_processing || sending}
              accessibilityRole="button"
              accessibilityLabel="Send message to AI Coach"
            >
              <Send color={consents.ai_processing ? colors.onPrimary : colors.outline} size={18} />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 8 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldBadge: {
    width: 36,
    height: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextBadge: { paddingHorizontal: 10, paddingVertical: 6 },
  bubbleContent: { padding: 14 },
  userBubbleWrap: {
    alignSelf: 'flex-end',
    maxWidth: '84%',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  coachBubbleWrap: { alignSelf: 'flex-start', maxWidth: '94%' },
  proposalCard: { padding: 12, borderWidth: 1, gap: 8 },
  proposalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  proposalItemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  unresolvedBox: { gap: 6, paddingVertical: 4 },
  unresolvedActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  proposalItemTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  badgePill: { paddingHorizontal: 6, paddingVertical: 2 },
  editRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  inlineNumberInput: { width: 76, height: 34, paddingHorizontal: 8, borderWidth: 1 },
  cardActionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  confirmActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginLeft: 'auto',
  },
  suggestionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    padding: 12,
    borderWidth: 1,
  },
  addSuggestionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  promptChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  promptChip: { paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  inputField: { flex: 1, height: 48, paddingHorizontal: 16, borderWidth: 1 },
  sendBtn: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabular: { fontVariant: ['tabular-nums'] },
});

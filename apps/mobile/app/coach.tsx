import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft, ShieldCheck, Send, Plus } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../src/theme';
import { GlassSurface } from '../src/components/glass';
import { Screen } from '../src/components/ui/Screen';
import { useTodayStore } from '../src/stores/todayStore';
import { useAuthStore } from '../src/stores/authStore';
import { useCoachStore, type CoachMessage } from '../src/stores/userActivityStores';

export default function CoachScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography, reduceMotion } = useTheme();
  const { caloriesLogged, calorieTarget, proteinLogged, addFoodLog } = useTodayStore();
  const { sensitiveMode, allowsCalorieTargets, consents } = useAuthStore();
  const { messages, addedSuggestionIds, appendMessages, markSuggestionAdded } = useCoachStore();
  const hideCalorieMetrics = sensitiveMode || !allowsCalorieTargets || calorieTarget === null;

  const [input, setInput] = useState('');
  const aiConsentGranted = consents.ai_processing;

  const sendMessage = (customText?: string) => {
    if (!aiConsentGranted) return;
    const trimmed = (customText ?? input).trim();
    if (!trimmed) return;
    if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const userMsg: CoachMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const coachReply: CoachMessage = {
      id: `c-${Date.now() + 1}`,
      role: 'coach',
      text: 'Live AI Coach responses will connect to the Cloudflare Worker (/v1/coach) once deployed in Batch 3C.',
    };

    appendMessages([userMsg, coachReply]);
    if (!customText) setInput('');
  };

  const handleAddSuggestion = (
    msgId: string,
    suggestion: NonNullable<CoachMessage['suggestion']>,
  ) => {
    if (addedSuggestionIds[msgId] || !consents.health_data) return;
    if (!reduceMotion) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addFoodLog({
      name: suggestion.name,
      serving: suggestion.serving,
      mealSlot: 'Dinner',
      calories: suggestion.calories,
      protein: suggestion.protein,
      carbs: suggestion.carbs,
      fat: suggestion.fat,
      method: 'AI Coach swap',
    });
    markSuggestionAdded(msgId);
  };

  return (
    <Screen scroll={false}>
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[
            styles.header,
            {
              paddingHorizontal: spacing.pageMargin,
              paddingVertical: spacing.sm,
              borderBottomColor: colors.divider,
              backgroundColor: colors.tabBarBackground,
            },
          ]}
        >
          <View style={[styles.headerLeft, { gap: spacing.gutter12 }]}>
            <TouchableOpacity
              style={[
                styles.backBtn,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.glassBorderHighlight,
                  borderRadius: radius.pill,
                },
              ]}
              onPress={() => router.back()}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <ChevronLeft color={colors.primary} size={20} />
            </TouchableOpacity>
            <View>
              <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
                Calopace AI Coach
              </Text>
              <Text style={[typography.labelSm, { color: colors.primary }]}>
                Anonymous Context Active
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.shieldCircle,
              {
                backgroundColor: colors.overlayPill,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.pill,
              },
            ]}
          >
            <ShieldCheck color={colors.primary} size={18} />
          </View>
        </View>

        <ScrollView
          contentContainerStyle={{
            padding: spacing.pageMargin,
            gap: spacing.md,
            paddingBottom: 24,
          }}
          showsVerticalScrollIndicator={false}
        >
          <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.shieldBanner}>
            <Text
              style={[typography.labelSm, { color: colors.textSecondary, textAlign: 'center' }]}
            >
              {!aiConsentGranted
                ? 'AI Processing consent is withdrawn. Re-enable it in Me → Privacy Consents to use AI Coach.'
                : hideCalorieMetrics
                  ? 'Safety/Sensitive Mode active: anonymous wellness context only, zero calorie or weight numbers shared.'
                  : `Today's macros (${caloriesLogged.toLocaleString()} kcal, ${Math.round(proteinLogged)}g P) shared without personal identity.`}
            </Text>
          </GlassSurface>

          {messages.length === 0 && aiConsentGranted && (
            <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.shieldBanner}>
              <Text style={[typography.bodySm, { color: colors.textMuted, textAlign: 'center' }]}>
                Ask a nutrition or workout question below. Live AI Coach connects once the Worker is
                deployed in Batch 3C.
              </Text>
            </GlassSurface>
          )}

          {messages.map((msg) =>
            msg.role === 'user' ? (
              <View
                key={msg.id}
                style={[
                  styles.userBubble,
                  { backgroundColor: colors.primaryContainer, borderRadius: radius.xl },
                ]}
              >
                <Text style={[typography.bodyMd, { color: colors.onPrimaryContainer }]}>
                  {msg.text}
                </Text>
              </View>
            ) : (
              <GlassSurface
                key={msg.id}
                tier="translucent"
                radius={radius.xl}
                style={styles.coachBubbleWrap}
                contentStyle={{ gap: 10 }}
              >
                <Text style={[typography.bodyMd, { color: colors.textPrimary }]}>{msg.text}</Text>
                {msg.suggestion && !hideCalorieMetrics && (
                  <View
                    style={[
                      styles.suggestionCard,
                      {
                        backgroundColor: colors.surfaceHigh,
                        borderColor: colors.glassBorder,
                        borderRadius: radius.lg,
                      },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
                        {msg.suggestion.name}
                      </Text>
                      <Text style={[typography.labelSm, styles.tabular, { color: colors.primary }]}>
                        +{msg.suggestion.protein}g Protein • {msg.suggestion.calories} kcal
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.addSuggestionBtn,
                        {
                          backgroundColor: addedSuggestionIds[msg.id]
                            ? colors.success
                            : colors.primary,
                          borderRadius: radius.pill,
                        },
                      ]}
                      onPress={() => handleAddSuggestion(msg.id, msg.suggestion!)}
                    >
                      {!addedSuggestionIds[msg.id] && <Plus color={colors.onPrimary} size={13} />}
                      <Text
                        style={[typography.labelSm, { color: colors.onPrimary, fontWeight: '700' }]}
                      >
                        {addedSuggestionIds[msg.id] ? 'Added' : 'Add'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </GlassSurface>
            ),
          )}

          {aiConsentGranted && (
            <View style={styles.promptChipsRow}>
              {['Adjust post-workout carbs', 'Low-oil dal recipe'].map((prompt) => (
                <TouchableOpacity
                  key={prompt}
                  style={[
                    styles.promptChip,
                    {
                      backgroundColor: colors.surfaceContainer,
                      borderColor: colors.glassBorder,
                      borderRadius: radius.pill,
                    },
                  ]}
                  onPress={() => sendMessage(prompt)}
                  activeOpacity={0.8}
                >
                  <Text style={[typography.labelSm, { color: colors.textPrimary }]}>{prompt}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>

        <View
          style={[
            styles.inputBar,
            {
              paddingHorizontal: spacing.pageMargin,
              borderTopColor: colors.divider,
              backgroundColor: colors.tabBarBackground,
            },
          ]}
        >
          <TextInput
            style={[
              typography.bodyMd,
              styles.inputField,
              {
                borderRadius: radius.pill,
                backgroundColor: colors.surfaceContainer,
                borderColor: colors.glassBorderHighlight,
                color: colors.textPrimary,
              },
            ]}
            value={input}
            onChangeText={setInput}
            editable={aiConsentGranted}
            placeholder={
              aiConsentGranted
                ? 'Ask about meals, macros, or lifts...'
                : 'Enable AI Processing consent in Me to chat'
            }
            placeholderTextColor={colors.outline}
            onSubmitEditing={() => sendMessage()}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              {
                backgroundColor: colors.surfaceHigh,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.pill,
                opacity: aiConsentGranted ? 1 : 0.45,
              },
            ]}
            disabled={!aiConsentGranted}
            onPress={() => sendMessage()}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            <Send color={colors.primary} size={18} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  backBtn: {
    width: 40,
    height: 40,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldCircle: {
    width: 36,
    height: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldBanner: { paddingVertical: 10, paddingHorizontal: 14 },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    borderBottomRightRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  coachBubbleWrap: { alignSelf: 'flex-start', maxWidth: '92%' },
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

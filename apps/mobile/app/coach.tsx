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

interface ChatMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  suggestion?: {
    name: string;
    serving: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
}

export default function CoachScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography, reduceMotion } = useTheme();
  const { caloriesLogged, calorieTarget, proteinLogged, proteinTarget, addFoodLog } =
    useTodayStore();
  const { sensitiveMode, allowsCalorieTargets } = useAuthStore();
  const hideCalorieMetrics = sensitiveMode || !allowsCalorieTargets || calorieTarget === null;

  const [input, setInput] = useState('');
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm1',
      role: 'user',
      text: 'How can I make my dinner more filling and protein-rich tonight?',
    },
    {
      id: 'm2',
      role: 'coach',
      text: hideCalorieMetrics
        ? 'Pair grilled paneer or lentils with steamed greens and whole wheat phulka for balanced satiety and steady recovery.'
        : 'Swap 1 phulka for 100g grilled paneer and pair it with 1 katori thick moong dal. That adds +28g protein with calorie headroom to spare.',
      suggestion: hideCalorieMetrics
        ? undefined
        : {
            name: 'Grilled Paneer & Moong Dal',
            serving: '100g paneer + 1 katori dal',
            calories: 390,
            protein: 28,
            carbs: 34,
            fat: 14,
          },
    },
  ]);

  const sendMessage = (customText?: string) => {
    const trimmed = (customText ?? input).trim();
    if (!trimmed) return;
    if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const remainingKcal =
      calorieTarget !== null ? Math.max(0, calorieTarget - caloriesLogged) : null;
    const remainingProtein =
      proteinTarget !== null ? Math.max(0, Math.round(proteinTarget - proteinLogged)) : null;

    const coachReply: ChatMessage = {
      id: `c-${Date.now() + 1}`,
      role: 'coach',
      text: hideCalorieMetrics
        ? 'Focus on a balanced plate with a steady protein source, whole grains, and hydration today. Consistency beats perfection.'
        : `Based on your remaining budget (~${remainingKcal ?? 0} kcal, ${remainingProtein ?? 0}g protein needed), try 150g low-fat curd with roasted chana or 100g tofu stir-fry.`,
      suggestion: hideCalorieMetrics
        ? undefined
        : {
            name: 'Curd & Roasted Chana Bowl',
            serving: '1 katori curd + 30g chana',
            calories: 215,
            protein: 14,
            carbs: 22,
            fat: 6,
          },
    };

    setMessages((prev) => [...prev, userMsg, coachReply]);
    if (!customText) setInput('');
  };

  const handleAddSuggestion = (
    msgId: string,
    suggestion: NonNullable<ChatMessage['suggestion']>,
  ) => {
    if (addedIds[msgId]) return;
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
    setAddedIds((prev) => ({ ...prev, [msgId]: true }));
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
              {hideCalorieMetrics
                ? 'Safety/Sensitive Mode active: anonymous wellness context only, zero calorie or weight numbers shared.'
                : `Today's macros (${caloriesLogged.toLocaleString()} kcal, ${Math.round(proteinLogged)}g P) shared without personal identity.`}
            </Text>
          </GlassSurface>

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
                          backgroundColor: addedIds[msg.id] ? colors.success : colors.primary,
                          borderRadius: radius.pill,
                        },
                      ]}
                      onPress={() => handleAddSuggestion(msg.id, msg.suggestion!)}
                    >
                      {!addedIds[msg.id] && <Plus color={colors.onPrimary} size={13} />}
                      <Text
                        style={[typography.labelSm, { color: colors.onPrimary, fontWeight: '700' }]}
                      >
                        {addedIds[msg.id] ? 'Added' : 'Add'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </GlassSurface>
            ),
          )}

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
            placeholder="Ask about meals, macros, or lifts..."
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
              },
            ]}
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

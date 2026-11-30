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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, ShieldCheck, Send, Plus } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography } from '../src/theme/tokens';
import { GlassSurface } from '../src/components/glass';
import { SapphireBackdrop } from '../src/components/ui/SapphireBackdrop';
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
  const { caloriesLogged, calorieTarget, proteinLogged, proteinTarget, addFoodLog } =
    useTodayStore();
  const { sensitiveMode } = useAuthStore();

  const [input, setInput] = useState('');
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm1',
      role: 'user',
      text: 'How do I hit 140g protein with a vegetarian dinner under 620 kcal?',
    },
    {
      id: 'm2',
      role: 'coach',
      text: 'Swap 1 phulka for 100g grilled paneer and pair it with 1 katori thick moong dal. That adds +28g protein with calorie headroom to spare.',
      suggestion: {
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
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const remainingKcal = Math.max(0, calorieTarget - caloriesLogged);
    const remainingProtein = Math.max(0, Math.round(proteinTarget - proteinLogged));

    const coachReply: ChatMessage = {
      id: `c-${Date.now() + 1}`,
      role: 'coach',
      text: sensitiveMode
        ? 'Focus on a balanced plate with a steady protein source, whole grains, and hydration today. Consistency beats perfection.'
        : `Based on your remaining budget (~${remainingKcal} kcal, ${remainingProtein}g protein needed), try 150g low-fat curd with roasted chana or 100g tofu stir-fry.`,
      suggestion: sensitiveMode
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
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
    <SafeAreaView style={styles.safeArea}>
      <SapphireBackdrop />
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Contextual Back Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => router.back()}
              activeOpacity={0.8}
            >
              <ChevronLeft color={colors.dark.sapphireIce} size={20} />
            </TouchableOpacity>
            <View>
              <Text style={styles.headerTitle}>Calopace AI Coach</Text>
              <Text style={styles.headerSub}>Anonymous Context Active</Text>
            </View>
          </View>
          <View style={styles.shieldCircle}>
            <ShieldCheck color={colors.dark.sapphireIce} size={18} />
          </View>
        </View>

        {/* Chat Stream */}
        <ScrollView contentContainerStyle={styles.chatContent} showsVerticalScrollIndicator={false}>
          <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.shieldBanner}>
            <Text style={styles.shieldBannerText}>
              {sensitiveMode
                ? 'Sensitive Mode active: anonymous habit context shared without calorie numbers or identity.'
                : `Today's macros (${caloriesLogged.toLocaleString()} kcal, ${Math.round(proteinLogged)}g P) shared without personal identity.`}
            </Text>
          </GlassSurface>

          {messages.map((msg) =>
            msg.role === 'user' ? (
              <View key={msg.id} style={styles.userBubble}>
                <Text style={styles.userText}>{msg.text}</Text>
              </View>
            ) : (
              <GlassSurface
                key={msg.id}
                tier="translucent"
                radius={radius.xl}
                style={styles.coachBubbleWrap}
                contentStyle={styles.coachBubbleInner}
              >
                <Text style={styles.coachText}>{msg.text}</Text>
                {msg.suggestion && !sensitiveMode && (
                  <View style={styles.suggestionCard}>
                    <View style={styles.suggestionInfo}>
                      <Text style={styles.suggestionTitle}>{msg.suggestion.name}</Text>
                      <Text style={styles.suggestionMeta}>
                        +{msg.suggestion.protein}g Protein • {msg.suggestion.calories} kcal
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.addSuggestionBtn,
                        addedIds[msg.id] && styles.addSuggestionBtnDone,
                      ]}
                      onPress={() => handleAddSuggestion(msg.id, msg.suggestion!)}
                    >
                      {!addedIds[msg.id] && <Plus color={colors.dark.sapphireDeep} size={13} />}
                      <Text style={styles.addSuggestionText}>
                        {addedIds[msg.id] ? 'Added' : 'Add'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </GlassSurface>
            ),
          )}

          {/* Quick Prompt Chips */}
          <View style={styles.promptChipsRow}>
            {['Adjust post-workout carbs', 'Low-oil dal recipe'].map((prompt) => (
              <TouchableOpacity
                key={prompt}
                style={styles.promptChip}
                onPress={() => sendMessage(prompt)}
                activeOpacity={0.8}
              >
                <Text style={styles.promptChipText}>{prompt}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Frosted Chat Input Bar */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.inputField}
            value={input}
            onChangeText={setInput}
            placeholder="Ask about meals, macros, or lifts..."
            placeholderTextColor={colors.dark.outline}
            onSubmitEditing={() => sendMessage()}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={styles.sendBtn}
            onPress={() => sendMessage()}
            activeOpacity={0.85}
          >
            <Send color={colors.dark.sapphireIce} size={18} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.dark.bgStart,
  },
  flex1: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.pageMargin,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(6, 8, 14, 0.85)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gutter12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceContainer,
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    ...typography.titleLg,
    color: colors.dark.textPrimary,
  },
  headerSub: {
    ...typography.labelSm,
    color: colors.dark.sapphireIce,
  },
  shieldCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(25, 81, 252, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatContent: {
    padding: spacing.pageMargin,
    gap: spacing.md,
    paddingBottom: 24,
  },
  shieldBanner: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  shieldBannerText: {
    ...typography.labelSm,
    color: colors.dark.textSecondary,
    textAlign: 'center',
  },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    borderRadius: radius.xl,
    borderBottomRightRadius: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    backgroundColor: colors.dark.sapphireElectric,
  },
  userText: {
    ...typography.bodyMd,
    color: '#FFFFFF',
  },
  coachBubbleWrap: {
    alignSelf: 'flex-start',
    maxWidth: '92%',
    borderColor: 'rgba(203, 233, 253, 0.25)',
  },
  coachBubbleInner: {
    gap: 10,
  },
  coachText: {
    ...typography.bodyMd,
    color: colors.dark.textPrimary,
  },
  suggestionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.dark.surfaceHigh,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  suggestionInfo: {
    flex: 1,
  },
  suggestionTitle: {
    ...typography.labelLg,
    color: colors.dark.textPrimary,
  },
  suggestionMeta: {
    ...typography.labelSm,
    color: colors.dark.sapphireIce,
    fontVariant: ['tabular-nums'],
  },
  addSuggestionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.sapphireIce,
  },
  addSuggestionBtnDone: {
    backgroundColor: colors.dark.success,
  },
  addSuggestionText: {
    ...typography.labelSm,
    color: colors.dark.sapphireDeep,
    fontWeight: '700',
  },
  promptChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  promptChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceContainer,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  promptChipText: {
    ...typography.labelSm,
    color: colors.dark.textPrimary,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.pageMargin,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.14)',
    backgroundColor: 'rgba(6, 8, 14, 0.92)',
  },
  inputField: {
    flex: 1,
    height: 48,
    borderRadius: radius.pill,
    paddingHorizontal: 16,
    backgroundColor: colors.dark.surfaceContainer,
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.25)',
    color: colors.dark.textPrimary,
    ...typography.bodyMd,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceHigh,
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

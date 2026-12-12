import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Copy, Trash2, X } from 'lucide-react-native';
import { displayWeightToKg, kgToDisplayWeight, type WeightUnit } from '@calopace/engine';
import { useTheme } from '../../theme';
import { useKeyboardHeight } from '../../lib/useKeyboardHeight';
import { getCuratedExerciseById } from '../../lib/exerciseSearch';
import type { PersistedSessionSummary, PersistedWorkoutSet } from '../../stores/userActivityStores';

interface PastSessionModalProps {
  visible: boolean;
  session: PersistedSessionSummary | null;
  sets: PersistedWorkoutSet[];
  weightUnit: WeightUnit;
  onRenameSession: (sessionId: string, nextName: string) => Promise<void>;
  onUpdateSet: (setId: string, patch: { weightKg?: number; reps?: number }) => Promise<void>;
  onCopySession: (session: PersistedSessionSummary, sets: PersistedWorkoutSet[]) => Promise<void>;
  onDeleteSession: (session: PersistedSessionSummary) => Promise<void>;
  onClose: () => void;
}

export const PastSessionModal: React.FC<PastSessionModalProps> = ({
  visible,
  session,
  sets,
  weightUnit,
  onRenameSession,
  onUpdateSet,
  onCopySession,
  onDeleteSession,
  onClose,
}) => {
  const { colors, radius, typography } = useTheme();
  const keyboardHeight = useKeyboardHeight();
  const [nameDraft, setNameDraft] = useState(session?.name ?? '');

  useEffect(() => {
    setNameDraft(session?.name ?? '');
  }, [session?.id, session?.name]);

  if (!session) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[
          styles.backdrop,
          { backgroundColor: colors.modalBackdrop, paddingBottom: keyboardHeight },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.glassBorderHighlight,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={[typography.titleLg, { color: colors.textPrimary, flex: 1 }]}>
              Edit Past Session
            </Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close past session editor"
              style={styles.iconBtn48}
            >
              <X color={colors.outline} size={20} />
            </TouchableOpacity>
          </View>

          <View style={styles.renameRow}>
            <TextInput
              value={nameDraft}
              onChangeText={setNameDraft}
              accessibilityLabel="Past session name input"
              style={[
                styles.nameInput,
                {
                  color: colors.textPrimary,
                  borderColor: colors.outlineVariant,
                  backgroundColor: colors.surfaceContainer,
                },
              ]}
            />
            <TouchableOpacity
              onPress={() => void onRenameSession(session.id, nameDraft)}
              accessibilityRole="button"
              accessibilityLabel="Save session name"
              style={[
                styles.saveBtn,
                { backgroundColor: colors.primary, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
                Rename
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }}>
            <View style={styles.setList}>
              {sets.map((s, idx) => {
                const exName =
                  (s.exerciseId ? getCuratedExerciseById(s.exerciseId)?.displayName : undefined) ??
                  s.exerciseId ??
                  'Exercise';
                const dispWeight = kgToDisplayWeight(s.weightKg, weightUnit);
                return (
                  <View
                    key={s.id ?? `past-set-${idx}`}
                    style={[
                      styles.setRow,
                      {
                        backgroundColor: colors.surfaceContainer,
                        borderColor: colors.outlineVariant,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          typography.bodySm,
                          { color: colors.textPrimary, fontWeight: '700' },
                        ]}
                      >
                        {exName} {s.isWarmup ? '(Warm-up)' : ''}
                      </Text>
                      <Text style={[typography.labelSm, { color: colors.outline }]}>
                        Set {s.setNumber}
                      </Text>
                    </View>
                    <TextInput
                      defaultValue={String(dispWeight)}
                      onEndEditing={(e) => {
                        const parsed = Number.parseFloat(e.nativeEvent.text);
                        if (s.id && Number.isFinite(parsed)) {
                          void onUpdateSet(s.id, {
                            weightKg: displayWeightToKg(parsed, weightUnit),
                          });
                        }
                      }}
                      keyboardType="decimal-pad"
                      accessibilityLabel={`Past set ${idx + 1} weight`}
                      style={[
                        styles.numInput,
                        { color: colors.textPrimary, borderColor: colors.outlineVariant },
                      ]}
                    />
                    <Text style={[typography.labelSm, { color: colors.outline }]}>
                      {weightUnit}
                    </Text>
                    <TextInput
                      defaultValue={String(s.reps)}
                      onEndEditing={(e) => {
                        const parsed = Number.parseInt(e.nativeEvent.text, 10);
                        if (s.id && Number.isFinite(parsed) && parsed > 0) {
                          void onUpdateSet(s.id, { reps: parsed });
                        }
                      }}
                      keyboardType="number-pad"
                      accessibilityLabel={`Past set ${idx + 1} reps`}
                      style={[
                        styles.numInput,
                        { color: colors.textPrimary, borderColor: colors.outlineVariant },
                      ]}
                    />
                    <Text style={[typography.labelSm, { color: colors.outline }]}>reps</Text>
                  </View>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.footerRow}>
            <TouchableOpacity
              onPress={() => void onCopySession(session, sets)}
              accessibilityRole="button"
              accessibilityLabel={`Copy ${session.name} to new workout`}
              style={[
                styles.footerBtn,
                {
                  borderColor: colors.primary,
                  backgroundColor: colors.overlayPill,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Copy color={colors.primary} size={16} />
              <Text style={[typography.labelLg, { color: colors.primary }]}>Copy Session</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => void onDeleteSession(session)}
              accessibilityRole="button"
              accessibilityLabel={`Delete past session ${session.name}`}
              style={[
                styles.footerBtn,
                {
                  borderColor: colors.error,
                  backgroundColor: colors.errorSubtleBg,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Trash2 color={colors.error} size={16} />
              <Text style={[typography.labelLg, { color: colors.error }]}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    height: '78%',
    borderTopWidth: 1,
    padding: 16,
    gap: 12,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn48: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  renameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nameInput: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 48 },
  saveBtn: { minHeight: 48, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  setList: { gap: 8, paddingBottom: 16 },
  setRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, padding: 10, gap: 6 },
  numInput: {
    width: 56,
    borderWidth: 1,
    borderRadius: 8,
    minHeight: 44,
    textAlign: 'center',
    fontWeight: '700',
  },
  footerRow: { flexDirection: 'row', gap: 10 },
  footerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    minHeight: 48,
    gap: 6,
  },
});

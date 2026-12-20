import React, { useState, useEffect } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTheme } from '@/theme';
import {
  HEALTH_CONNECT_ATTRIBUTION_LINE,
  WHY_ZERO_STEPS_HELP_ITEMS,
} from '@/lib/stepsService';

export function StepsRationaleModal({
  visible,
  onContinue,
  onClose,
}: {
  visible: boolean;
  onContinue: () => void;
  onClose: () => void;
}) {
  const { colors, typography, radius } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surfaceContainer,
              borderColor: colors.glassBorder,
              borderRadius: radius.xl,
            },
          ]}
        >
          <Text style={[typography.headlineSm, { color: colors.textPrimary }]}>
            Connect Health Connect for steps
          </Text>
          <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
            Calopace reads only your daily step totals for the last 30 days using Health Connect’s
            aggregate totals so a phone and watch are never double-counted.
          </Text>
          <Text style={[typography.bodySm, { color: colors.outline }]}>
            {HEALTH_CONNECT_ATTRIBUTION_LINE}
          </Text>
          <Text style={[typography.bodySm, { color: colors.outline }]}>
            We never sell your health data and you can disconnect anytime in Health Connect settings.
          </Text>
          <View style={styles.btnRow}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Not now"
              onPress={onClose}
              style={[
                styles.btnSecondary,
                {
                  borderColor: colors.glassBorder,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Not now</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Continue to Health Connect"
              onPress={onContinue}
              style={[
                styles.btnPrimary,
                {
                  backgroundColor: colors.primary,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Text style={[typography.labelMd, { color: colors.bgStart, fontWeight: '700' }]}>
                Continue
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function WhyZeroStepsModal({
  visible,
  onOpenSettings,
  onClose,
}: {
  visible: boolean;
  onOpenSettings: () => void;
  onClose: () => void;
}) {
  const { colors, typography, radius } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surfaceContainer,
              borderColor: colors.glassBorder,
              borderRadius: radius.xl,
            },
          ]}
        >
          <Text style={[typography.headlineSm, { color: colors.textPrimary }]}>
            Why is this 0?
          </Text>
          <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
            {HEALTH_CONNECT_ATTRIBUTION_LINE}
          </Text>
          <View style={styles.bulletList}>
            {WHY_ZERO_STEPS_HELP_ITEMS.map((item, idx) => (
              <Text
                key={idx}
                style={[typography.bodySm, { color: colors.textPrimary }]}
              >
                {idx + 1}. {item}
              </Text>
            ))}
          </View>
          <View style={styles.btnRow}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Close help"
              onPress={onClose}
              style={[
                styles.btnSecondary,
                { borderColor: colors.glassBorder, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Close</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Open Health Connect settings"
              onPress={() => {
                onClose();
                onOpenSettings();
              }}
              style={[
                styles.btnPrimary,
                { backgroundColor: colors.primary, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelMd, { color: colors.bgStart, fontWeight: '700' }]}>
                Open Settings
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function ManualStepsModal({
  visible,
  initialSteps,
  existingSource,
  onSave,
  onClose,
}: {
  visible: boolean;
  initialSteps: number;
  existingSource: 'health_connect' | 'healthkit' | 'manual' | null;
  onSave: (steps: number, confirmOverwrite: boolean) => void;
  onClose: () => void;
}) {
  const { colors, typography, radius } = useTheme();
  const [text, setText] = useState(initialSteps > 0 ? String(initialSteps) : '');
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const hasMeasured = existingSource === 'health_connect' || existingSource === 'healthkit';

  useEffect(() => {
    if (visible) {
      setText(initialSteps > 0 ? String(initialSteps) : '');
      setConfirmOverwrite(false);
    }
  }, [visible, initialSteps]);

  const handleSubmit = () => {
    const parsed = Number.parseInt(text.trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 150_000) return;
    if (hasMeasured && !confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    onSave(parsed, hasMeasured);
    onClose();
  };

  const sourceLabel =
    existingSource === 'health_connect'
      ? 'Health Connect'
      : existingSource === 'healthkit'
        ? 'Apple Health'
        : 'manual';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surfaceContainer,
              borderColor: colors.glassBorder,
              borderRadius: radius.xl,
            },
          ]}
        >
          <Text style={[typography.headlineSm, { color: colors.textPrimary }]}>
            {confirmOverwrite ? 'Replace measured steps?' : 'Log steps manually'}
          </Text>
          {confirmOverwrite ? (
            <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
              Today already has {initialSteps.toLocaleString()} steps from {sourceLabel}. Replace
              that with {Number.parseInt(text.trim(), 10).toLocaleString()} manual steps?
            </Text>
          ) : (
            <>
              <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                This entry will be labelled “manual”.
              </Text>
              <TextInput
                value={text}
                onChangeText={setText}
                keyboardType="number-pad"
                placeholder="e.g. 7500"
                placeholderTextColor={colors.outline}
                accessibilityLabel="Manual steps count"
                style={[
                  styles.input,
                  typography.bodyMd,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.surfaceHigh,
                    borderColor: colors.glassBorder,
                    borderRadius: radius.md,
                  },
                ]}
              />
            </>
          )}
          <View style={styles.btnRow}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Cancel manual steps"
              onPress={() => {
                setConfirmOverwrite(false);
                onClose();
              }}
              style={[
                styles.btnSecondary,
                { borderColor: colors.glassBorder, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={confirmOverwrite ? 'Replace with manual' : 'Save manual steps'}
              onPress={handleSubmit}
              style={[
                styles.btnPrimary,
                { backgroundColor: colors.primary, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelMd, { color: colors.bgStart, fontWeight: '700' }]}>
                {confirmOverwrite ? 'Replace' : 'Save'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  bulletList: {
    gap: 6,
  },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  btnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  btnSecondary: {
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  btnPrimary: {
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
});

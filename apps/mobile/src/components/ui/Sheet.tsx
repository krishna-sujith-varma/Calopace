import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '../../theme';

export interface SheetProps {
  visible: boolean;
  title?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const Sheet: React.FC<SheetProps> = ({ visible, title, onClose, children }) => {
  const { colors, spacing, typography, reduceMotion } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderTopColor: colors.glassBorderHighlight,
                  paddingHorizontal: spacing.md,
                  paddingTop: spacing.sm,
                  paddingBottom: spacing.xl,
                  gap: spacing.md,
                },
              ]}
            >
              <View style={[styles.handle, { backgroundColor: colors.outlineVariant }]} />
              {title && (
                <View style={styles.header}>
                  <Text style={[typography.titleLg, { color: colors.textPrimary }]}>{title}</Text>
                  <TouchableOpacity
                    onPress={onClose}
                    accessibilityRole="button"
                    accessibilityLabel="Close sheet"
                    style={[styles.closeBtn, { backgroundColor: colors.surfaceHigh }]}
                  >
                    <X size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              )}
              {children}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

export interface ToastProps {
  visible: boolean;
  message: string;
  tone?: 'info' | 'success' | 'warning';
}

export const Toast: React.FC<ToastProps> = ({ visible, message, tone = 'info' }) => {
  const { colors, radius, spacing, typography } = useTheme();
  if (!visible) return null;

  const accent =
    tone === 'success' ? colors.success : tone === 'warning' ? colors.warning : colors.primary;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          backgroundColor: colors.surfaceContainer,
          borderColor: accent,
          borderRadius: radius.pill,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
        },
      ]}
    >
      <View style={[styles.toastDot, { backgroundColor: accent }]} />
      <Text style={[typography.labelMd, { color: colors.textPrimary }]}>{message}</Text>
    </View>
  );
};

export const Skeleton: React.FC<{ width?: number | `${number}%`; height?: number }> = ({
  width = '100%',
  height = 18,
}) => {
  const { colors, radius } = useTheme();
  return (
    <View
      style={{
        width,
        height,
        borderRadius: radius.sm,
        backgroundColor: colors.surfaceHigh,
        opacity: 0.7,
      }}
    />
  );
};

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action }) => {
  const { colors, spacing, typography } = useTheme();
  return (
    <View style={[styles.emptyWrap, { padding: spacing.lg, gap: spacing.sm }]}>
      {icon}
      <Text style={[typography.titleMd, { color: colors.textPrimary, textAlign: 'center' }]}>
        {title}
      </Text>
      <Text style={[typography.bodyMd, { color: colors.textMuted, textAlign: 'center' }]}>
        {description}
      </Text>
      {action}
    </View>
  );
};

export interface ListRowProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
}

export const ListRow: React.FC<ListRowProps> = ({ title, subtitle, right, onPress }) => {
  const { colors, spacing, typography } = useTheme();
  const Container = onPress ? TouchableOpacity : View;
  return (
    <Container
      onPress={onPress}
      activeOpacity={0.75}
      style={[styles.listRow, { borderBottomColor: colors.divider, paddingVertical: spacing.sm }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[typography.labelLg, { color: colors.textPrimary }]}>{title}</Text>
        {subtitle && (
          <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 2 }]}>
            {subtitle}
          </Text>
        )}
      </View>
      {right}
    </Container>
  );
};

export interface SegmentedOption<T extends string> {
  label: string;
  value: T;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (val: T) => void;
}) {
  const { colors, radius, typography } = useTheme();
  return (
    <View
      style={[
        styles.segTrack,
        {
          backgroundColor: colors.glassBlur,
          borderColor: colors.glassBorder,
          borderRadius: radius.pill,
        },
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[
              styles.segBtn,
              {
                borderRadius: radius.pill,
                backgroundColor: active ? colors.glassCapsule : 'transparent',
                borderColor: active ? colors.glassBorderHighlight : 'transparent',
              },
            ]}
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
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1 },
  handle: { width: 36, height: 4, borderRadius: 9999, alignSelf: 'center', marginVertical: 4 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    alignSelf: 'center',
  },
  toastDot: { width: 8, height: 8, borderRadius: 9999 },
  emptyWrap: { alignItems: 'center', justifyContent: 'center' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    gap: 12,
  },
  segTrack: {
    flexDirection: 'row',
    padding: 4,
    borderWidth: 1,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

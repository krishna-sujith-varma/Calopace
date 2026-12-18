import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { CARDIO_PICKER_ACTIVITIES, type CardioActivityType } from '@calopace/engine';
import { useTheme } from '../../theme';

interface CardioActivityPickerModalProps {
  visible: boolean;
  selectedActivity: CardioActivityType;
  onSelect: (activity: CardioActivityType) => void;
  onClose: () => void;
}

export const CardioActivityPickerModal: React.FC<CardioActivityPickerModalProps> = ({
  visible,
  selectedActivity,
  onSelect,
  onClose,
}) => {
  const { colors, radius, typography } = useTheme();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CARDIO_PICKER_ACTIVITIES;
    return CARDIO_PICKER_ACTIVITIES.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.id.toLowerCase().replace('_', ' ').includes(q),
    );
  }, [query]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.outlineVariant,
              borderRadius: radius.xl,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={[typography.titleLg, { color: colors.textPrimary, flex: 1 }]}>
              Choose activity
            </Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close activity picker"
              style={styles.closeBtn}
            >
              <X color={colors.textPrimary} size={22} />
            </TouchableOpacity>
          </View>

          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search walking, cricket, badminton, cycling..."
            placeholderTextColor={colors.outline}
            accessibilityLabel="Search cardio activities"
            style={[
              styles.searchInput,
              typography.bodyMd,
              {
                color: colors.textPrimary,
                backgroundColor: colors.surfaceContainer,
                borderColor: colors.outlineVariant,
                borderRadius: radius.md,
              },
            ]}
          />

          <ScrollView contentContainerStyle={styles.listContent}>
            {filtered.map((item) => {
              const active = item.id === selectedActivity;
              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => {
                    onSelect(item.id);
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Select activity ${item.label}`}
                  style={[
                    styles.rowBtn,
                    {
                      borderRadius: radius.md,
                      borderColor: active ? colors.primary : colors.outlineVariant,
                      backgroundColor: active ? colors.primary : colors.surfaceContainer,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.bodyMd,
                      { color: active ? colors.onPrimary : colors.textPrimary, fontWeight: '700' },
                    ]}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={[
                      typography.labelSm,
                      { color: active ? colors.onPrimary : colors.outline },
                    ]}
                  >
                    {item.hasDistance ? 'Duration + Distance' : 'Duration'}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {filtered.length === 0 && (
              <Text style={[typography.bodySm, { color: colors.outline, paddingVertical: 12 }]}>
                No matching activity. Pick &ldquo;Other Activity&rdquo; by clearing search.
              </Text>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '85%',
    borderTopWidth: 1,
    padding: 18,
    gap: 12,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  closeBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  searchInput: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  listContent: { gap: 10, paddingBottom: 18 },
  rowBtn: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
});

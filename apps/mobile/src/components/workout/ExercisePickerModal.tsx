import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronDown, ChevronUp, Plus, Search } from 'lucide-react-native';
import type { WorkoutSetType } from '@calopace/engine';
import { useTheme } from '../../theme';
import { useKeyboardHeight } from '../../lib/useKeyboardHeight';
import { CircularAddButton } from '../ui/CircularAddButton';
import { DebouncedSearchInput } from '../ui/DebouncedSearchInput';
import {
  getDefaultMusclesForWorkout,
  searchCuratedExercises,
  type CuratedExerciseItem,
  type ExerciseSearchOptions,
} from '../../lib/exerciseSearch';

const MUSCLE_CHIPS = [
  'all',
  'back',
  'chest',
  'shoulders',
  'quadriceps',
  'hamstrings',
  'glutes',
  'biceps',
  'triceps',
  'abdominals',
  'calves',
];

const SET_TYPE_CREATE_CHOICES: Array<{ id: WorkoutSetType; label: string }> = [
  { id: 'weighted', label: 'Weighted' },
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'bodyweight_weighted', label: '+Added BW' },
  { id: 'assisted', label: 'Assisted (-)' },
  { id: 'timed', label: 'Timed (s)' },
  { id: 'distance_duration', label: 'Dist/Time' },
];

interface ExercisePickerModalProps {
  visible: boolean;
  sessionName: string;
  recentIds: ReadonlySet<string>;
  frequentCounts: ReadonlyMap<string, number>;
  customExercises: ReadonlyArray<CuratedExerciseItem>;
  addedCount: number;
  onAddExercise: (exercise: CuratedExerciseItem) => void;
  onCreateCustomExercise: (input: {
    name: string;
    primary_muscle: string;
    equipment: string;
    defaultSetType: WorkoutSetType;
  }) => Promise<CuratedExerciseItem>;
  onClose: () => void;
}

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  visible,
  sessionName,
  recentIds,
  frequentCounts,
  customExercises,
  addedCount,
  onAddExercise,
  onCreateCustomExercise,
  onClose,
}) => {
  const { colors, radius, typography } = useTheme();
  const keyboardHeight = useKeyboardHeight();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<NonNullable<ExerciseSearchOptions['tab']>>('for_workout');
  const [selectedMuscles, setSelectedMuscles] = useState<string[]>(() =>
    getDefaultMusclesForWorkout(sessionName),
  );

  useEffect(() => {
    if (visible) {
      setSelectedMuscles(getDefaultMusclesForWorkout(sessionName));
      setTab('for_workout');
    }
  }, [visible, sessionName]);
  const [includeStretchAndCardio, setIncludeStretchAndCardio] = useState(false);
  const [expandedVariants, setExpandedVariants] = useState<Record<string, boolean>>({});
  const [showAllDb, setShowAllDb] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState('chest');
  const [customEquip, setCustomEquip] = useState('dumbbell');
  const [customSetType, setCustomSetType] = useState<WorkoutSetType>('weighted');

  const trimmed = query.trim();

  const searchRes = useMemo(
    () =>
      searchCuratedExercises(query, {
        muscles: selectedMuscles,
        includeStretchAndCardio,
        sessionType: sessionName,
        recentIds,
        frequentCounts,
        tab: trimmed.length > 0 ? 'all' : tab,
        extraExercises: customExercises,
      }),
    [
      query,
      selectedMuscles,
      includeStretchAndCardio,
      sessionName,
      recentIds,
      frequentCounts,
      tab,
      trimmed.length,
      customExercises,
    ],
  );

  const commonGroups = useMemo(
    () => searchRes.collapsedGroups.filter((g) => g.isCommonTier).slice(0, 35),
    [searchRes.collapsedGroups],
  );
  const moreGroups = useMemo(
    () => searchRes.collapsedGroups.filter((g) => !g.isCommonTier).slice(0, 35),
    [searchRes.collapsedGroups],
  );

  const openCreateForm = () => {
    setCustomName(trimmed || 'My Custom Exercise');
    setCreateOpen(true);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <SafeAreaView style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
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
            <View style={{ flex: 1 }}>
              <Text style={[typography.titleLg, { color: colors.textPrimary }]}>Add Exercise</Text>
              <Text style={[typography.bodySm, { color: colors.outline }]}>
                {addedCount > 0 ? `${addedCount} added to ${sessionName}` : sessionName}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Done adding exercises"
              style={[
                styles.doneBtn,
                { backgroundColor: colors.primary, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
                Done{addedCount > 0 ? ` (${addedCount})` : ''}
              </Text>
            </TouchableOpacity>
          </View>

          {/* THE ONLY Search Bar on the Workout Screen */}
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: colors.surfaceContainer,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Search color={colors.outline} size={18} />
            <DebouncedSearchInput
              value={query}
              onChangeDebounced={setQuery}
              placeholder="Search exercises (e.g. rdl, bench press, plank)..."
              placeholderTextColor={colors.outline}
              accessibilityLabel="Exercise search input"
              clearAccessibilityLabel="Clear exercise search"
              clearButtonStyle={styles.iconBtn48}
              clearIconColor={colors.outline}
              style={[styles.searchInput, { color: colors.textPrimary }]}
            />
          </View>

          {/* Tabs: For workout / Recent / Frequent / All */}
          <View style={styles.chipsRow}>
            {[
              { id: 'for_workout' as const, label: `For ${sessionName}` },
              { id: 'recent' as const, label: 'Recent' },
              { id: 'frequent' as const, label: 'Frequent' },
              { id: 'all' as const, label: 'All' },
            ].map((t) => {
              const active = tab === t.id && trimmed.length === 0;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => {
                    setTab(t.id);
                    if (t.id === 'for_workout') {
                      setSelectedMuscles(getDefaultMusclesForWorkout(sessionName));
                    } else {
                      setSelectedMuscles([]);
                    }
                    if (trimmed.length > 0) setQuery('');
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Filter tab ${t.label}`}
                  style={[
                    styles.chip,
                    {
                      borderRadius: radius.pill,
                      borderColor: active ? colors.primary : colors.outlineVariant,
                      backgroundColor: active ? colors.primary : colors.surfaceContainer,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.labelSm,
                      {
                        color: active ? colors.onPrimary : colors.textPrimary,
                        fontWeight: '700',
                      },
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              onPress={() => setIncludeStretchAndCardio((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel="Include cardio and stretching"
              style={[
                styles.chip,
                {
                  borderRadius: radius.pill,
                  borderColor: includeStretchAndCardio ? colors.primary : colors.outlineVariant,
                  backgroundColor: includeStretchAndCardio
                    ? colors.overlayPill
                    : colors.surfaceContainer,
                },
              ]}
            >
              <Text
                style={[
                  typography.labelSm,
                  { color: includeStretchAndCardio ? colors.primary : colors.outline },
                ]}
              >
                + Cardio / Stretching
              </Text>
            </TouchableOpacity>
          </View>

          {/* Muscle Filter Chips (hidden while actively typing so search & results stay roomy) */}
          {keyboardHeight === 0 && (
            <View style={styles.chipsRow}>
              {MUSCLE_CHIPS.map((m) => {
                const active =
                  m === 'all' ? selectedMuscles.length === 0 : selectedMuscles.includes(m);
                const onToggleMuscle = () => {
                  if (m === 'all') {
                    setSelectedMuscles([]);
                    return;
                  }
                  setSelectedMuscles((prev) =>
                    prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m],
                  );
                };
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={onToggleMuscle}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Filter muscle ${m}`}
                    style={[
                      styles.chip,
                      {
                        borderRadius: radius.pill,
                        borderColor: active ? colors.primary : colors.outlineVariant,
                        backgroundColor: active ? colors.overlayPill : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.labelSm,
                        {
                          color: active ? colors.primary : colors.outline,
                          textTransform: 'capitalize',
                        },
                      ]}
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <ScrollView
            style={styles.resultsScroll}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: keyboardHeight + 24 }}
          >
            {createOpen ? (
              <View
                style={[
                  styles.createCard,
                  {
                    backgroundColor: colors.surfaceContainer,
                    borderColor: colors.outlineVariant,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                  Create Private Exercise
                </Text>
                <TextInput
                  value={customName}
                  onChangeText={setCustomName}
                  placeholder="Exercise name"
                  placeholderTextColor={colors.outline}
                  accessibilityLabel="Custom exercise name"
                  style={[
                    styles.input,
                    { color: colors.textPrimary, borderColor: colors.outlineVariant },
                  ]}
                />
                <View style={styles.row2}>
                  <TextInput
                    value={customMuscle}
                    onChangeText={setCustomMuscle}
                    placeholder="Primary muscle"
                    placeholderTextColor={colors.outline}
                    accessibilityLabel="Custom exercise muscle"
                    style={[
                      styles.inputHalf,
                      { color: colors.textPrimary, borderColor: colors.outlineVariant },
                    ]}
                  />
                  <TextInput
                    value={customEquip}
                    onChangeText={setCustomEquip}
                    placeholder="Equipment"
                    placeholderTextColor={colors.outline}
                    accessibilityLabel="Custom exercise equipment"
                    style={[
                      styles.inputHalf,
                      { color: colors.textPrimary, borderColor: colors.outlineVariant },
                    ]}
                  />
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.chipsRow}>
                    {SET_TYPE_CREATE_CHOICES.map((st) => {
                      const active = customSetType === st.id;
                      return (
                        <TouchableOpacity
                          key={st.id}
                          onPress={() => setCustomSetType(st.id)}
                          style={[
                            styles.chip,
                            {
                              borderRadius: radius.pill,
                              borderColor: active ? colors.primary : colors.outlineVariant,
                              backgroundColor: active ? colors.primary : 'transparent',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              typography.labelSm,
                              { color: active ? colors.onPrimary : colors.textPrimary },
                            ]}
                          >
                            {st.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
                <View style={styles.row2}>
                  <TouchableOpacity
                    onPress={() => setCreateOpen(false)}
                    style={[
                      styles.secondaryBtn,
                      { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                    ]}
                  >
                    <Text style={[typography.labelLg, { color: colors.outline }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      void onCreateCustomExercise({
                        name: customName.trim() || 'Custom Exercise',
                        primary_muscle: customMuscle.trim() || 'other',
                        equipment: customEquip.trim() || 'body only',
                        defaultSetType: customSetType,
                      }).then((created) => {
                        onAddExercise(created);
                        setCreateOpen(false);
                        setQuery('');
                      });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Save private exercise"
                    style={[
                      styles.secondaryBtn,
                      {
                        backgroundColor: colors.primary,
                        borderColor: colors.primary,
                        borderRadius: radius.pill,
                      },
                    ]}
                  >
                    <Text
                      style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}
                    >
                      Save & Add
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : searchRes.collapsedGroups.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  {
                    backgroundColor: colors.surfaceContainer,
                    borderColor: colors.outlineVariant,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                  No exercises matched &ldquo;{trimmed}&rdquo;
                </Text>
                <Text style={[typography.bodySm, { color: colors.outline }]}>
                  Create a private custom movement for your sessions only.
                </Text>
                <TouchableOpacity
                  onPress={openCreateForm}
                  accessibilityRole="button"
                  accessibilityLabel="Create private exercise fallback"
                  style={[
                    styles.doneBtn,
                    { backgroundColor: colors.primary, borderRadius: radius.pill, marginTop: 8 },
                  ]}
                >
                  <Text
                    style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}
                  >
                    + Create &ldquo;{trimmed || 'Exercise'}&rdquo;
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.listStack}>
                {commonGroups.map((group) => {
                  const ex = group.primary;
                  const hasVariants = group.variants.length > 1;
                  const isOpen = Boolean(expandedVariants[group.variantGroupKey]);
                  return (
                    <View
                      key={group.variantGroupKey}
                      style={[
                        styles.rowCard,
                        {
                          backgroundColor: colors.surfaceContainer,
                          borderColor: colors.outlineVariant,
                          borderRadius: radius.md,
                        },
                      ]}
                    >
                      <View style={styles.rowTop}>
                        <TouchableOpacity
                          onPress={() => onAddExercise(ex)}
                          accessibilityRole="button"
                          accessibilityLabel={`Select ${ex.displayName}`}
                          style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}
                        >
                          <Text
                            style={[
                              typography.bodyMd,
                              { color: colors.textPrimary, fontWeight: '700' },
                            ]}
                          >
                            {ex.displayName}
                          </Text>
                          <Text
                            style={[
                              typography.bodySm,
                              { color: colors.outline, textTransform: 'capitalize' },
                            ]}
                          >
                            {ex.primary_muscle} • {ex.equipment} •{' '}
                            {ex.defaultSetType.replace('_', ' ')}
                            {ex.isCustom
                              ? ' • Private'
                              : ex.needsTrainerReview
                                ? ' • No image • Needs Trainer Review'
                                : ''}
                          </Text>
                        </TouchableOpacity>

                        {hasVariants && (
                          <TouchableOpacity
                            onPress={() =>
                              setExpandedVariants((p) => ({
                                ...p,
                                [group.variantGroupKey]: !p[group.variantGroupKey],
                              }))
                            }
                            accessibilityRole="button"
                            accessibilityLabel={`Show variants for ${ex.displayName}`}
                            style={[
                              styles.variantChip,
                              { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                            ]}
                          >
                            <Text style={[typography.labelSm, { color: colors.textPrimary }]}>
                              +{group.variants.length - 1}
                            </Text>
                            {isOpen ? (
                              <ChevronUp color={colors.outline} size={14} />
                            ) : (
                              <ChevronDown color={colors.outline} size={14} />
                            )}
                          </TouchableOpacity>
                        )}

                        <CircularAddButton
                          onPress={() => onAddExercise(ex)}
                          accessibilityLabel={`Add ${ex.displayName}`}
                        />
                      </View>

                      {isOpen && hasVariants && (
                        <View style={styles.variantList}>
                          {group.variants.slice(1, 5).map((v) => (
                            <TouchableOpacity
                              key={v.id}
                              onPress={() => onAddExercise(v)}
                              accessibilityRole="button"
                              accessibilityLabel={`Add ${v.displayName}`}
                              style={[
                                styles.variantItem,
                                { borderTopColor: colors.outlineVariant },
                              ]}
                            >
                              <Text
                                style={[typography.bodySm, { color: colors.textPrimary, flex: 1 }]}
                              >
                                {v.displayName} ({v.equipment})
                              </Text>
                              <Plus color={colors.primary} size={16} />
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })}

                {moreGroups.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setShowAllDb((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel="Toggle full exercise catalog"
                    style={[
                      styles.moreBtn,
                      { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                    ]}
                  >
                    <Text style={[typography.labelLg, { color: colors.primary }]}>
                      {showAllDb
                        ? 'Hide more exercises'
                        : `Show ${moreGroups.length} more from full library`}
                    </Text>
                  </TouchableOpacity>
                )}

                {showAllDb &&
                  moreGroups.map((group) => {
                    const ex = group.primary;
                    return (
                      <View
                        key={`more-${group.variantGroupKey}`}
                        style={[
                          styles.rowCard,
                          {
                            backgroundColor: colors.surfaceContainer,
                            borderColor: colors.outlineVariant,
                            borderRadius: radius.md,
                          },
                        ]}
                      >
                        <View style={styles.rowTop}>
                          <TouchableOpacity
                            onPress={() => onAddExercise(ex)}
                            style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}
                          >
                            <Text style={[typography.bodyMd, { color: colors.textPrimary }]}>
                              {ex.displayName}
                            </Text>
                            <Text
                              style={[
                                typography.bodySm,
                                { color: colors.outline, textTransform: 'capitalize' },
                              ]}
                            >
                              {ex.primary_muscle} • {ex.equipment}
                            </Text>
                          </TouchableOpacity>
                          <CircularAddButton
                            onPress={() => onAddExercise(ex)}
                            accessibilityLabel={`Add ${ex.displayName}`}
                          />
                        </View>
                      </View>
                    );
                  })}

                <TouchableOpacity
                  onPress={openCreateForm}
                  accessibilityRole="button"
                  accessibilityLabel="Create private exercise link"
                  style={styles.createLink}
                >
                  <Text style={[typography.labelLg, { color: colors.primary }]}>
                    + Create private exercise
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    flex: 1,
    marginTop: 12,
    borderTopWidth: 1,
    padding: 16,
    gap: 10,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  doneBtn: {
    minHeight: 48,
    minWidth: 88,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 48,
    gap: 8,
  },
  searchInput: { flex: 1, minHeight: 44, fontSize: 15 },
  iconBtn48: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  chip: {
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultsScroll: { flex: 1 },
  listStack: { gap: 8, paddingBottom: 24 },
  rowCard: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  variantChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 10,
    gap: 4,
  },
  variantList: { marginTop: 6, gap: 4 },
  variantItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingVertical: 10,
    minHeight: 48,
  },
  moreBtn: {
    borderWidth: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  emptyBox: { borderWidth: 1, padding: 16, alignItems: 'center', gap: 8 },
  createCard: { borderWidth: 1, padding: 14, gap: 10 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 48 },
  inputHalf: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  row2: { flexDirection: 'row', gap: 8 },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createLink: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});

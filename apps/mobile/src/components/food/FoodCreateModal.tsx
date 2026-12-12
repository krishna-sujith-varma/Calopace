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
import { X } from 'lucide-react-native';
import { useTheme } from '../../theme';
import { useKeyboardHeight } from '../../lib/useKeyboardHeight';

export type CreateModalMode = 'menu' | 'custom_food' | 'recipe_meal' | 'quick_add';

interface FoodCreateModalProps {
  visible: boolean;
  initialMode?: CreateModalMode;
  prefillName?: string;
  hideCalorieMetrics: boolean;
  trayItemCount: number;
  onClose: () => void;
  onSaveCustomFood: (input: {
    name: string;
    basis: 'per100g' | 'perServing';
    servingGrams: number;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) => void;
  onSaveRecipeFromTray: (name: string, servings: number, kind: 'meal' | 'recipe') => void;
  onSaveQuickAdd: (input: {
    name: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) => void;
}

export const FoodCreateModal: React.FC<FoodCreateModalProps> = ({
  visible,
  initialMode = 'menu',
  prefillName = '',
  hideCalorieMetrics,
  trayItemCount,
  onClose,
  onSaveCustomFood,
  onSaveRecipeFromTray,
  onSaveQuickAdd,
}) => {
  const { colors, radius, typography } = useTheme();
  const keyboardHeight = useKeyboardHeight();
  const [mode, setMode] = useState<CreateModalMode>(initialMode);
  const [foodName, setFoodName] = useState(prefillName);
  const [basis, setBasis] = useState<'per100g' | 'perServing'>('per100g');
  const [servingGrams, setServingGrams] = useState('100');
  const [calories, setCalories] = useState('150');
  const [protein, setProtein] = useState('8');
  const [carbs, setCarbs] = useState('18');
  const [fat, setFat] = useState('5');
  const [mealName, setMealName] = useState('');
  const [recipeServings, setRecipeServings] = useState('2');
  const [quickLabel, setQuickLabel] = useState('');
  const [quickCalories, setQuickCalories] = useState('300');

  useEffect(() => {
    if (visible) {
      setMode(initialMode);
      setFoodName(prefillName);
      setQuickLabel(prefillName);
    }
  }, [visible, initialMode, prefillName]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.backdrop, { paddingBottom: keyboardHeight }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surfaceContainer,
              borderColor: colors.glassBorderHighlight,
              borderRadius: radius.lg,
            },
          ]}
        >
          <View style={styles.sheetHeader}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              {mode === 'menu'
                ? 'Create or Quick Add'
                : mode === 'custom_food'
                  ? 'Create Private Food'
                  : mode === 'recipe_meal'
                    ? 'Save My Meal / Recipe'
                    : hideCalorieMetrics
                      ? 'Quick Log Meal Note'
                      : 'Quick Add Calories'}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close create menu"
              style={styles.closeBtn}
            >
              <X color={colors.textPrimary} size={20} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {mode === 'menu' && (
              <View style={styles.menuList}>
                <TouchableOpacity
                  onPress={() => setMode('custom_food')}
                  accessibilityRole="button"
                  accessibilityLabel="Create custom food"
                  style={[
                    styles.menuBtn,
                    { borderColor: colors.outlineVariant, borderRadius: radius.md },
                  ]}
                >
                  <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                    Create Custom Food
                  </Text>
                  <Text style={[typography.bodySm, { color: colors.outline }]}>
                    Private to your account (never shared publicly)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setMode('recipe_meal')}
                  accessibilityRole="button"
                  accessibilityLabel="Create recipe or saved meal"
                  style={[
                    styles.menuBtn,
                    { borderColor: colors.outlineVariant, borderRadius: radius.md },
                  ]}
                >
                  <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                    Create Recipe / Saved Meal
                  </Text>
                  <Text style={[typography.bodySm, { color: colors.outline }]}>
                    Save your {trayItemCount} Tray item{trayItemCount === 1 ? '' : 's'} as a 1-tap
                    meal
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setMode('quick_add')}
                  accessibilityRole="button"
                  accessibilityLabel="Quick add calories"
                  style={[
                    styles.menuBtn,
                    { borderColor: colors.outlineVariant, borderRadius: radius.md },
                  ]}
                >
                  <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                    {hideCalorieMetrics ? 'Quick Log Meal' : 'Quick Add Calories'}
                  </Text>
                  <Text style={[typography.bodySm, { color: colors.outline }]}>
                    {hideCalorieMetrics
                      ? 'Save a quick meal note without numbers'
                      : 'Log menu/label calories directly'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {mode === 'custom_food' && (
              <View style={styles.form}>
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  Private food name (Trust: My Food • Private)
                </Text>
                <TextInput
                  value={foodName}
                  onChangeText={setFoodName}
                  placeholder="e.g. Grandma Idli Batter"
                  placeholderTextColor={colors.outline}
                  style={[
                    styles.input,
                    { color: colors.textPrimary, borderColor: colors.outlineVariant },
                  ]}
                />

                <View style={styles.row}>
                  {(['per100g', 'perServing'] as const).map((b) => {
                    const active = basis === b;
                    return (
                      <TouchableOpacity
                        key={b}
                        onPress={() => setBasis(b)}
                        style={[
                          styles.chipBtn,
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
                          {b === 'per100g' ? 'Per 100g' : 'Per Serving'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {basis === 'perServing' && (
                  <TextInput
                    value={servingGrams}
                    onChangeText={setServingGrams}
                    placeholder="Serving weight (g)"
                    placeholderTextColor={colors.outline}
                    keyboardType="decimal-pad"
                    style={[
                      styles.input,
                      { color: colors.textPrimary, borderColor: colors.outlineVariant },
                    ]}
                  />
                )}

                {!hideCalorieMetrics && (
                  <>
                    <TextInput
                      value={calories}
                      onChangeText={setCalories}
                      placeholder="Calories (kcal)"
                      placeholderTextColor={colors.outline}
                      keyboardType="decimal-pad"
                      style={[
                        styles.input,
                        { color: colors.textPrimary, borderColor: colors.outlineVariant },
                      ]}
                    />
                    <View style={styles.row}>
                      <TextInput
                        value={protein}
                        onChangeText={setProtein}
                        placeholder="Protein (g)"
                        placeholderTextColor={colors.outline}
                        keyboardType="decimal-pad"
                        style={[
                          styles.inputHalf,
                          { color: colors.textPrimary, borderColor: colors.outlineVariant },
                        ]}
                      />
                      <TextInput
                        value={carbs}
                        onChangeText={setCarbs}
                        placeholder="Carbs (g)"
                        placeholderTextColor={colors.outline}
                        keyboardType="decimal-pad"
                        style={[
                          styles.inputHalf,
                          { color: colors.textPrimary, borderColor: colors.outlineVariant },
                        ]}
                      />
                      <TextInput
                        value={fat}
                        onChangeText={setFat}
                        placeholder="Fat (g)"
                        placeholderTextColor={colors.outline}
                        keyboardType="decimal-pad"
                        style={[
                          styles.inputHalf,
                          { color: colors.textPrimary, borderColor: colors.outlineVariant },
                        ]}
                      />
                    </View>
                  </>
                )}

                <TouchableOpacity
                  onPress={() => {
                    onSaveCustomFood({
                      name: foodName.trim() || 'Private Custom Food',
                      basis,
                      servingGrams: Math.max(1, Number(servingGrams) || 100),
                      calories: hideCalorieMetrics ? 0 : Math.max(0, Number(calories) || 0),
                      protein_g: hideCalorieMetrics ? 0 : Math.max(0, Number(protein) || 0),
                      carbs_g: hideCalorieMetrics ? 0 : Math.max(0, Number(carbs) || 0),
                      fat_g: hideCalorieMetrics ? 0 : Math.max(0, Number(fat) || 0),
                    });
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Save Custom Food"
                  style={[
                    styles.submitBtn,
                    { backgroundColor: colors.primary, borderRadius: radius.pill },
                  ]}
                >
                  <Text
                    style={[typography.titleMd, { color: colors.onPrimary, fontWeight: '800' }]}
                  >
                    Save Custom Food
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {mode === 'recipe_meal' && (
              <View style={styles.form}>
                {trayItemCount === 0 ? (
                  <>
                    <Text style={[typography.bodyMd, { color: colors.textPrimary }]}>
                      Add items to your Tray first to save them as a reusable My Meal or
                      multi-serving Recipe.
                    </Text>
                    <TouchableOpacity
                      onPress={onClose}
                      accessibilityRole="button"
                      accessibilityLabel="Back to food search"
                      style={[
                        styles.submitBtn,
                        { backgroundColor: colors.primary, borderRadius: radius.pill },
                      ]}
                    >
                      <Text
                        style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}
                      >
                        Back to Search
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Text style={[typography.bodySm, { color: colors.outline }]}>
                      Combines the {trayItemCount} item(s) currently in your Tray.
                    </Text>
                    <TextInput
                      value={mealName}
                      onChangeText={setMealName}
                      placeholder="Meal or Recipe name"
                      placeholderTextColor={colors.outline}
                      style={[
                        styles.input,
                        { color: colors.textPrimary, borderColor: colors.outlineVariant },
                      ]}
                    />
                    <TextInput
                      value={recipeServings}
                      onChangeText={setRecipeServings}
                      placeholder="Servings (e.g. 1 for meal, 4 for recipe)"
                      placeholderTextColor={colors.outline}
                      keyboardType="decimal-pad"
                      style={[
                        styles.input,
                        { color: colors.textPrimary, borderColor: colors.outlineVariant },
                      ]}
                    />
                    <View style={styles.row}>
                      <TouchableOpacity
                        onPress={() => {
                          onSaveRecipeFromTray(
                            mealName.trim() || 'My Saved Meal',
                            Math.max(1, Number(recipeServings) || 1),
                            'meal',
                          );
                          onClose();
                        }}
                        style={[
                          styles.submitBtn,
                          {
                            flex: 1,
                            backgroundColor: colors.primary,
                            borderRadius: radius.pill,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.labelLg,
                            { color: colors.onPrimary, fontWeight: '800' },
                          ]}
                        >
                          Save My Meal
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          onSaveRecipeFromTray(
                            mealName.trim() || 'My Home Recipe',
                            Math.max(1, Number(recipeServings) || 2),
                            'recipe',
                          );
                          onClose();
                        }}
                        style={[
                          styles.submitBtn,
                          {
                            flex: 1,
                            backgroundColor: colors.overlayPill,
                            borderColor: colors.primary,
                            borderWidth: 1,
                            borderRadius: radius.pill,
                          },
                        ]}
                      >
                        <Text
                          style={[typography.labelLg, { color: colors.primary, fontWeight: '800' }]}
                        >
                          Save Recipe
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>
            )}

            {mode === 'quick_add' && (
              <View style={styles.form}>
                <TextInput
                  value={quickLabel}
                  onChangeText={setQuickLabel}
                  placeholder="Meal description (e.g. Cafe Lunch)"
                  placeholderTextColor={colors.outline}
                  style={[
                    styles.input,
                    { color: colors.textPrimary, borderColor: colors.outlineVariant },
                  ]}
                />
                {!hideCalorieMetrics && (
                  <TextInput
                    value={quickCalories}
                    onChangeText={setQuickCalories}
                    placeholder="Calories (kcal)"
                    placeholderTextColor={colors.outline}
                    keyboardType="decimal-pad"
                    style={[
                      styles.input,
                      { color: colors.textPrimary, borderColor: colors.outlineVariant },
                    ]}
                  />
                )}
                <TouchableOpacity
                  onPress={() => {
                    onSaveQuickAdd({
                      name: quickLabel.trim() || 'Quick Meal Entry',
                      calories: hideCalorieMetrics ? 0 : Math.max(0, Number(quickCalories) || 0),
                      protein_g: 0,
                      carbs_g: 0,
                      fat_g: 0,
                    });
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Save Quick Add"
                  style={[
                    styles.submitBtn,
                    { backgroundColor: colors.primary, borderRadius: radius.pill },
                  ]}
                >
                  <Text
                    style={[typography.titleMd, { color: colors.onPrimary, fontWeight: '800' }]}
                  >
                    {hideCalorieMetrics ? 'Log Meal' : 'Log Quick Add'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderWidth: 1,
    padding: 18,
    maxHeight: '85%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  closeBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingBottom: 16,
  },
  menuList: {
    gap: 10,
  },
  menuBtn: {
    borderWidth: 1,
    padding: 14,
    minHeight: 56,
    gap: 2,
  },
  form: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  chipBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderWidth: 1,
    justifyContent: 'center',
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  inputHalf: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    fontSize: 15,
  },
  submitBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 4,
  },
});

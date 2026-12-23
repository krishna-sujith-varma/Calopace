import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { deriveCountryCodeFromLocale } from '@calopace/engine';
import type { AllergenType, DietType } from '@calopace/shared';
import { useTheme } from '../../theme';
import { GlassCard } from '../glass';

type EatingStyleChoiceId =
  | 'veg'
  | 'eggetarian'
  | 'non_veg'
  | 'vegan'
  | 'jain'
  | 'pescatarian'
  | 'halal'
  | 'kosher'
  | 'no_preference';

const EATING_STYLE_CHOICES: Array<{ id: EatingStyleChoiceId; label: string }> = [
  { id: 'veg', label: 'Vegetarian' },
  { id: 'eggetarian', label: 'Eggetarian' },
  { id: 'non_veg', label: 'Non-vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'jain', label: 'Jain' },
  { id: 'pescatarian', label: 'Pescatarian' },
  { id: 'halal', label: 'Halal' },
  { id: 'kosher', label: 'Kosher' },
  { id: 'no_preference', label: 'No preference' },
];

export const INDIAN_CUISINE_CHOICES: Array<{ id: string; label: string }> = [
  { id: 'north_indian', label: 'North Indian' },
  { id: 'south_indian', label: 'South Indian' },
  { id: 'andhra', label: 'Andhra and Telangana' },
  { id: 'tamil', label: 'Tamil' },
  { id: 'kerala', label: 'Kerala' },
  { id: 'karnataka', label: 'Karnataka' },
  { id: 'gujarati', label: 'Gujarati' },
  { id: 'maharashtrian', label: 'Maharashtrian' },
  { id: 'bengali', label: 'Bengali' },
  { id: 'punjabi', label: 'Punjabi' },
  { id: 'rajasthani', label: 'Rajasthani' },
  { id: 'hyderabadi', label: 'Hyderabadi' },
  { id: 'indian_street_food', label: 'Indian street food' },
];

export const GLOBAL_CUISINE_CHOICES: Array<{ id: string; label: string }> = [
  { id: 'american', label: 'American' },
  { id: 'mexican', label: 'Mexican' },
  { id: 'italian', label: 'Italian' },
  { id: 'chinese', label: 'Chinese' },
  { id: 'japanese', label: 'Japanese' },
  { id: 'korean', label: 'Korean' },
  { id: 'thai', label: 'Thai' },
  { id: 'middle_eastern', label: 'Middle Eastern' },
  { id: 'mediterranean', label: 'Mediterranean' },
];

const ALLERGEN_CHOICES: Array<{ id: AllergenType; label: string }> = [
  { id: 'dairy', label: 'Dairy' },
  { id: 'eggs', label: 'Eggs' },
  { id: 'peanuts', label: 'Peanuts' },
  { id: 'tree_nuts', label: 'Tree Nuts' },
  { id: 'gluten', label: 'Gluten' },
  { id: 'soy', label: 'Soy' },
  { id: 'shellfish', label: 'Shellfish' },
];

export function defaultCuisinesForCountry(countryCode?: string | null): string[] {
  const resolved =
    countryCode ??
    deriveCountryCodeFromLocale(
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().locale : undefined,
    );
  switch (resolved?.toUpperCase()) {
    case 'IN':
      return ['north_indian', 'south_indian'];
    case 'US':
      return ['american', 'mexican'];
    case 'MX':
      return ['mexican'];
    case 'IT':
      return ['italian'];
    case 'JP':
      return ['japanese'];
    case 'KR':
      return ['korean'];
    case 'TH':
      return ['thai'];
    case 'GB':
      return ['mediterranean', 'north_indian'];
    default:
      return [];
  }
}

interface FoodPreferencesCardProps {
  countryCode?: string | null;
  initialDiet?: DietType | null;
  initialCuisines?: string[];
  initialAllergens?: AllergenType[];
  initialHalal?: boolean;
  initialKosher?: boolean;
  onSave: (prefs: {
    diet_type: DietType;
    halal_preference: boolean;
    kosher_preference: boolean;
    cuisines: string[];
    allergens: AllergenType[];
  }) => void;
  onSkip: () => void;
}

export const FoodPreferencesCard: React.FC<FoodPreferencesCardProps> = ({
  countryCode,
  initialDiet,
  initialCuisines = [],
  initialAllergens = [],
  initialHalal = false,
  initialKosher = false,
  onSave,
  onSkip,
}) => {
  const { colors, radius, typography } = useTheme();
  const [selectedStyle, setSelectedStyle] = useState<EatingStyleChoiceId>(() => {
    if (initialHalal) return 'halal';
    if (initialKosher) return 'kosher';
    if (initialDiet) return initialDiet;
    return 'no_preference';
  });
  const [cuisines, setCuisines] = useState<string[]>(() =>
    initialCuisines.length > 0 ? initialCuisines : defaultCuisinesForCountry(countryCode),
  );
  const [allergens, setAllergens] = useState<AllergenType[]>(initialAllergens);

  const toggleCuisine = (id: string) => {
    setCuisines((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };
  const toggleAllergen = (id: AllergenType) => {
    setAllergens((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]));
  };

  const handleSave = () => {
    const isHalal = selectedStyle === 'halal';
    const isKosher = selectedStyle === 'kosher';
    const dietType: DietType =
      selectedStyle === 'no_preference' || isHalal || isKosher ? 'non_veg' : selectedStyle;
    onSave({
      diet_type: dietType,
      halal_preference: isHalal,
      kosher_preference: isKosher,
      cuisines,
      allergens,
    });
  };

  return (
    <GlassCard style={{ borderRadius: radius.lg }} contentStyle={styles.card}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            Tailor your Popular foods
          </Text>
          <Text style={[typography.bodySm, { color: colors.outline }]}>
            Pick your eating style &amp; cuisines (optional)
          </Text>
        </View>
        <TouchableOpacity
          onPress={onSkip}
          accessibilityRole="button"
          accessibilityLabel="Skip food preferences question"
          style={styles.skipBtn}
        >
          <Text style={[typography.labelLg, { color: colors.outline }]}>Skip</Text>
        </TouchableOpacity>
      </View>

      <Text style={[typography.labelSm, { color: colors.outline }]}>Eating Style</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          {EATING_STYLE_CHOICES.map((choice) => {
            const active = selectedStyle === choice.id;
            return (
              <TouchableOpacity
                key={choice.id}
                onPress={() => setSelectedStyle(choice.id)}
                accessibilityRole="button"
                accessibilityLabel={`Eating style ${choice.label}`}
                accessibilityState={{ selected: active }}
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
                  {choice.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <Text style={[typography.labelSm, { color: colors.outline }]}>Indian Cuisines</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          {INDIAN_CUISINE_CHOICES.map((c) => {
            const active = cuisines.includes(c.id);
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => toggleCuisine(c.id)}
                accessibilityRole="button"
                accessibilityLabel={`Cuisine ${c.label}`}
                accessibilityState={{ selected: active }}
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
                    { color: active ? colors.primary : colors.textPrimary },
                  ]}
                >
                  {c.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <Text style={[typography.labelSm, { color: colors.outline }]}>Global Cuisines</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          {GLOBAL_CUISINE_CHOICES.map((c) => {
            const active = cuisines.includes(c.id);
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => toggleCuisine(c.id)}
                accessibilityRole="button"
                accessibilityLabel={`Cuisine ${c.label}`}
                accessibilityState={{ selected: active }}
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
                    { color: active ? colors.primary : colors.textPrimary },
                  ]}
                >
                  {c.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          <Text style={[typography.labelSm, { color: colors.outline, alignSelf: 'center' }]}>
            Avoid allergens:
          </Text>
          {ALLERGEN_CHOICES.map((a) => {
            const active = allergens.includes(a.id);
            return (
              <TouchableOpacity
                key={a.id}
                onPress={() => toggleAllergen(a.id)}
                style={[
                  styles.chip,
                  {
                    borderRadius: radius.pill,
                    borderColor: active ? colors.warning : colors.outlineVariant,
                    backgroundColor: active ? `${colors.warning}22` : 'transparent',
                  },
                ]}
              >
                <Text
                  style={[
                    typography.labelSm,
                    { color: active ? colors.warning : colors.textPrimary },
                  ]}
                >
                  {a.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <TouchableOpacity
        onPress={handleSave}
        accessibilityRole="button"
        accessibilityLabel="Save food preferences"
        style={[styles.saveBtn, { backgroundColor: colors.primary, borderRadius: radius.pill }]}
      >
        <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
          Save Preferences
        </Text>
      </TouchableOpacity>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: { padding: 14, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  skipBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderWidth: 1,
    justifyContent: 'center',
  },
  saveBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

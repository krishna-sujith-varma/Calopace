import React, { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AlertTriangle,
  Camera,
  ChevronDown,
  ChevronUp,
  Copy,
  Plus,
  QrCode,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  computeRecipePerServing,
  formatFoodTrustLabel,
  parseInlineFoodQuery,
  resolveDefaultFoodPortion,
  resolveHouseholdGrams,
  sumNutrition,
} from '@calopace/engine';
import type { AllergenType, CookingState, FoodTrustLevel } from '@calopace/shared';
import { useTheme } from '../../src/theme';
import { GlassCard, GlassSurface } from '../../src/components/glass';
import { Screen } from '../../src/components/ui/Screen';
import { CircularAddButton } from '../../src/components/ui/CircularAddButton';
import { DebouncedSearchInput } from '../../src/components/ui/DebouncedSearchInput';
import { DayHistoryStrip } from '../../src/components/ui/DayHistoryStrip';
import { SyncStatusPill } from '../../src/components/ui/SyncStatusPill';
import { UndoToastBanner } from '../../src/components/ui/UndoToastBanner';
import { SearchDebugTimingOverlay } from '../../src/components/ui/SearchDebugTimingOverlay';
import {
  OPEN_FOOD_FACTS_ATTRIBUTION,
  OpenFoodFactsFriendlyError,
  searchOpenFoodFactsOnline,
} from '../../src/lib/openFoodFacts';
import { upsertPackagedFoodCache } from '../../src/lib/localDb';
import {
  FoodTrayPanel,
  type ComputedTrayItem,
  type TrayItemEntry,
} from '../../src/components/food/FoodTrayPanel';
import { FoodCreateModal, type CreateModalMode } from '../../src/components/food/FoodCreateModal';
import { FoodDetailModal } from '../../src/components/food/FoodDetailModal';
import { FoodPreferencesCard } from '../../src/components/food/FoodPreferencesCard';
import { SwipeableFoodLogRow } from '../../src/components/food/SwipeableFoodLogRow';
import {
  getSearchTelemetry,
  type CollapsedVariantGroup,
  type SearchTelemetrySnapshot,
} from '../../src/lib/searchIndex';
import {
  computeDishNutritionWithCustomOil,
  LOCAL_FOOD_CATALOG,
  scaleFoodNutrition,
  searchFoodsStructured,
  toEngineFoodPer100g,
  type FoodCatalogItem,
} from '../../src/lib/catalog';
import {
  extractProposalsLocally,
  requestCoachTurn,
  resolveCoachProposals,
} from '../../src/lib/easyLog';
import { supabase } from '../../src/lib/supabase';
import { getWorkerBaseUrl } from '../../src/lib/workerClient';
import { saveFoodPreferences } from '../../src/lib/sessionData';
import {
  copyYesterdayFoodsOffline,
  deleteCustomMealOffline,
  deleteFoodLogOffline,
  loadAllUserActivityFromLocalDb,
  logCustomMealOrRecipeServingOffline,
  logFoodOffline,
  restoreDeletedRecordOffline,
  saveCustomFoodOffline,
  saveCustomMealOrRecipeOffline,
  saveLastFoodPortionsOffline,
  toggleFavoriteFoodOffline,
  toggleFinishedFoodDayOffline,
} from '../../src/lib/syncEngine';
import { useAuthStore } from '../../src/stores/authStore';
import { useTodayStore } from '../../src/stores/todayStore';
import type { CustomMealIngredientSpec, UiMealSlot } from '../../src/lib/syncTypes';

// Feature flags: keep Camera & Barcode icons hidden until native backends are wired
const ENABLE_FOOD_PHOTO_SCAN = false;
const ENABLE_BARCODE_SCAN = false;

type CookingFilter = 'all' | 'cooked' | 'raw';
const MEAL_SLOTS: UiMealSlot[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

const ALLERGEN_LABELS: Record<AllergenType, string> = {
  peanuts: 'Peanuts',
  tree_nuts: 'Tree Nuts',
  dairy: 'Dairy',
  eggs: 'Eggs',
  gluten: 'Gluten',
  soy: 'Soy',
  fish: 'Fish',
  shellfish: 'Shellfish',
  sesame: 'Sesame',
};

function defaultMealSlotByClock(): UiMealSlot {
  const hr = new Date().getHours();
  if (hr < 11) return 'Breakfast';
  if (hr < 16) return 'Lunch';
  if (hr < 18) return 'Snack';
  return 'Dinner';
}

function formatStateLabel(state?: CookingState): string {
  if (state === 'cooked') return 'Cooked';
  if (state === 'raw') return 'Raw';
  return 'Ready';
}

function resolveRowTrustLabel(food: FoodCatalogItem): string {
  if (food.trustLabel) return food.trustLabel;
  const level: FoodTrustLevel =
    food.trust_level ??
    (food.source === 'dish_template' ? 'recipe' : food.is_verified ? 'verified' : 'user');
  return formatFoodTrustLabel(level, { isRestaurantBrand: food.isRestaurantBrand });
}

function isSentenceLikeFoodQuery(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (/[+,&]|\b(and|with|for breakfast|for lunch|for dinner|i had|i ate)\b/i.test(trimmed)) {
    return true;
  }
  return /\b\d+(?:\.\d+)?\s*(g|gm|gms|grams?|ml|oz|fl\s*oz|cup|cups|katori|roti|rotis|tbsp|tsp|slice|slices|piece|pieces|egg|eggs)\b/i.test(
    trimmed,
  );
}

export function computeTrayEntryNutrition(entry: TrayItemEntry) {
  if (entry.food.dishTemplate) {
    return computeDishNutritionWithCustomOil(entry.food, {
      overrideOilGrams: entry.oilGrams,
      overrideIngredients: entry.overrideIngredients,
      targetPortionGrams: entry.grams,
    });
  }
  const scaled = scaleFoodNutrition(entry.food, entry.grams);
  return {
    total: scaled,
    per100g: toEngineFoodPer100g(entry.food),
    totalGrams: entry.grams,
    oilGrams: 0,
    breakdown: [{ name: entry.food.name, grams: entry.grams, isOil: false, nutrition: scaled }],
  };
}

export default function FoodScreen() {
  const { colors, radius, typography, reduceMotion } = useTheme();
  const routeParams = useLocalSearchParams<{ q?: string; action?: string }>();
  const searchInputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  const selectedDateKey = useTodayStore((s) => s.selectedDateKey);
  const finishedFoodDays = useTodayStore((s) => s.finishedFoodDays);
  const isDayFinished = finishedFoodDays.includes(selectedDateKey);

  const [selectedSlot, setSelectedSlot] = useState<UiMealSlot>(defaultMealSlotByClock);
  const [searchQuery, setSearchQuery] = useState(() =>
    typeof routeParams.q === 'string' ? routeParams.q : '',
  );
  const [cookingFilter, setCookingFilter] = useState<CookingFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'verified' | 'recipe' | 'user'>('all');
  const [includeAllFoods, setIncludeAllFoods] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [fullDbExpanded, setFullDbExpanded] = useState(false);
  const [expandedVariants, setExpandedVariants] = useState<Record<string, boolean>>({});
  const [prefsDismissed, setPrefsDismissed] = useState(false);
  const [detailGroup, setDetailGroup] = useState<CollapsedVariantGroup | null>(null);
  const [packagedResults, setPackagedResults] = useState<FoodCatalogItem[]>([]);
  const [packagedLoading, setPackagedLoading] = useState(false);
  const [packagedError, setPackagedError] = useState<string | null>(null);
  const [packagedSearchedQuery, setPackagedSearchedQuery] = useState<string | null>(null);

  const [trayItems, setTrayItems] = useState<TrayItemEntry[]>([]);
  const [createModalOpen, setCreateModalOpen] = useState(
    routeParams.action === 'create' || routeParams.action === 'build',
  );
  const [createModalMode, setCreateModalMode] = useState<CreateModalMode>(
    routeParams.action === 'build'
      ? 'recipe_meal'
      : routeParams.action === 'create'
        ? 'custom_food'
        : 'menu',
  );
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof routeParams.q === 'string' && routeParams.q.trim()) {
      setSearchQuery(routeParams.q.trim());
    }
    if (routeParams.action === 'create') {
      setCreateModalMode('custom_food');
      setCreateModalOpen(true);
    } else if (routeParams.action === 'build') {
      setCreateModalMode('recipe_meal');
      setCreateModalOpen(true);
    }
  }, [routeParams.q, routeParams.action]);

  const [undoBanner, setUndoBanner] = useState<
    | { kind: 'tray'; entryKey: string; label: string }
    | { kind: 'delete_log'; logId: string; label: string }
    | null
  >(null);

  const [searchTelemetry, setSearchTelemetry] = useState<SearchTelemetrySnapshot>(() =>
    getSearchTelemetry(),
  );
  const [showTimingOverlay, setShowTimingOverlay] = useState<boolean>(
    typeof __DEV__ !== 'undefined' ? __DEV__ : false,
  );

  const {
    caloriesLogged,
    calorieTarget,
    proteinLogged,
    proteinTarget,
    carbsLogged,
    carbsTarget,
    fatLogged,
    fatTarget,
    loggedFoods,
    recentQuickFoods,
    favoriteFoodIds,
    savedMeals,
    customFoods,
    lastFoodPortions,
    yesterdayFoodCount,
    setLastFoodPortions,
    addFoodLog,
  } = useTodayStore();

  const { sensitiveMode, allowsCalorieTargets, consents, profile, safetyStatus, user } =
    useAuthStore();
  const isBlocked = safetyStatus === 'blocked' || !allowsCalorieTargets;
  const hideCalorieMetrics = sensitiveMode || isBlocked || calorieTarget === null;

  useEffect(() => {
    if (user?.id) {
      void loadAllUserActivityFromLocalDb(user.id);
    }
  }, [user?.id]);

  const favoriteIdSet = useMemo(() => new Set(favoriteFoodIds), [favoriteFoodIds]);
  const recentIdSet = useMemo(
    () => new Set(recentQuickFoods.map((q) => q.foodId).filter((id): id is string => Boolean(id))),
    [recentQuickFoods],
  );
  const frequentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const q of recentQuickFoods) {
      if (q.foodId) map.set(q.foodId, q.frequency);
    }
    return map;
  }, [recentQuickFoods]);

  const catalogById = useMemo(() => {
    const m = new Map<string, FoodCatalogItem>();
    for (const f of customFoods) m.set(f.id, f);
    for (const f of LOCAL_FOOD_CATALOG) m.set(f.id, f);
    return m;
  }, [customFoods]);

  const trimmedQuery = searchQuery.trim();
  const inlineAmount = useMemo(() => parseInlineFoodQuery(trimmedQuery), [trimmedQuery]);
  const effectiveSearchQuery = inlineAmount ? inlineAmount.cleanQuery : searchQuery;

  const searchResult = useMemo(() => {
    const res = searchFoodsStructured(effectiveSearchQuery, {
      favoriteIds: favoriteIdSet,
      recentIds: recentIdSet,
      frequentCounts,
      cookingStateFilter: cookingFilter,
      dietType: profile?.diet_type ?? null,
      halalPreference: profile?.halal_preference,
      kosherPreference: profile?.kosher_preference,
      excludeAllergens: profile?.allergens,
      includeAllFoods,
      userCuisines: profile?.cuisines,
      mealSlot: selectedSlot.toLowerCase() as 'breakfast' | 'lunch' | 'dinner' | 'snack',
      extraFoods: customFoods,
    });
    return res;
  }, [
    effectiveSearchQuery,
    favoriteIdSet,
    recentIdSet,
    frequentCounts,
    cookingFilter,
    profile?.diet_type,
    profile?.halal_preference,
    profile?.kosher_preference,
    profile?.allergens,
    includeAllFoods,
    profile?.cuisines,
    selectedSlot,
    customFoods,
  ]);

  useEffect(() => {
    setSearchTelemetry(getSearchTelemetry());
  }, [searchResult]);

  const isSearching = trimmedQuery.length > 0;
  const showSentenceChip = useMemo(
    () => !inlineAmount && isSentenceLikeFoodQuery(trimmedQuery),
    [inlineAmount, trimmedQuery],
  );

  const matchesSourceFilter = (food: FoodCatalogItem): boolean => {
    if (sourceFilter === 'all') return true;
    const lvl =
      food.trust_level ??
      (food.source === 'dish_template' ? 'recipe' : food.is_verified ? 'verified' : 'user');
    return lvl === sourceFilter;
  };

  const commonGroups: CollapsedVariantGroup[] = useMemo(
    () =>
      searchResult.collapsedGroups
        .filter((g) => g.isCommonTier && matchesSourceFilter(g.primary))
        .slice(0, 15),
    [searchResult.collapsedGroups, sourceFilter],
  );
  const fullDbGroups: CollapsedVariantGroup[] = useMemo(
    () =>
      searchResult.collapsedGroups
        .filter((g) => !g.isCommonTier && matchesSourceFilter(g.primary))
        .slice(0, 20),
    [searchResult.collapsedGroups, sourceFilter],
  );

  const favoriteFoodsShelf = useMemo(
    () =>
      favoriteFoodIds
        .map((id) => catalogById.get(id))
        .filter((f): f is FoodCatalogItem => Boolean(f))
        .slice(0, 8),
    [favoriteFoodIds, catalogById],
  );

  const frequentShelf = useMemo(
    () => [...recentQuickFoods].sort((a, b) => b.frequency - a.frequency).slice(0, 8),
    [recentQuickFoods],
  );

  const showPreferencesPrompt =
    !isSearching &&
    !prefsDismissed &&
    (!profile?.diet_type || !(profile?.cuisines && profile.cuisines.length > 0));

  const hasEstimatedDayFood = useMemo(
    () =>
      loggedFoods.some((item) => {
        if (item.source === 'estimate') return true;
        const catalogFood = item.foodId ? catalogById.get(item.foodId) : undefined;
        return catalogFood?.trust_level === 'recipe' || catalogFood?.trust_level === 'package';
      }),
    [loggedFoods, catalogById],
  );

  const trayComputed = useMemo(() => {
    const computedItems: ComputedTrayItem[] = trayItems.map((entry) => {
      const calc = computeTrayEntryNutrition(entry);
      return {
        entry,
        nutrition: calc.total,
        grams: calc.totalGrams,
      };
    });
    const total = sumNutrition(computedItems.map((c) => c.nutrition));
    const totalGrams = Math.round(computedItems.reduce((acc, c) => acc + c.grams, 0) * 10) / 10;
    return { computedItems, total, totalGrams };
  }, [trayItems]);

  const resolveFoodAddPortion = (food: FoodCatalogItem) => {
    const primaryServing = food.servings?.[0] ?? {
      name: '100g',
      grams: food.serving_size || 100,
    };
    const defaultServingGrams =
      food.dishTemplate?.default_portion_grams ?? primaryServing.grams ?? 100;

    if (inlineAmount) {
      const resolved = resolveHouseholdGrams(
        inlineAmount.quantity,
        inlineAmount.unit,
        food.servings,
        defaultServingGrams,
      );
      return {
        quantity: inlineAmount.quantity,
        unit: inlineAmount.unit,
        grams: Math.round(resolved.grams * 10) / 10,
        oilGrams: food.dishTemplate?.assumed_oil_grams,
        inlineDisplay: inlineAmount.displayAmount,
      };
    }

    const remembered =
      lastFoodPortions[food.id] ??
      lastFoodPortions[(food.displayName ?? food.name).trim().toLowerCase()] ??
      lastFoodPortions[food.name.trim().toLowerCase()];

    const smartDefault = resolveDefaultFoodPortion(
      {
        name: food.displayName ?? food.name,
        servings: food.servings,
        serving_size: food.serving_size,
        default_portion_grams: food.dishTemplate?.default_portion_grams,
      },
      remembered,
    );
    return {
      quantity: smartDefault.quantity,
      unit: smartDefault.unit,
      grams: smartDefault.grams,
      oilGrams:
        smartDefault.reason === 'remembered' && remembered?.oilGrams !== undefined
          ? remembered.oilGrams
          : food.dishTemplate?.assumed_oil_grams,
      inlineDisplay: null as string | null,
    };
  };

  const addFoodToTray = (
    food: FoodCatalogItem,
    quantity?: number,
    unit?: string,
    gramsOverride?: number,
    options?: { clearSearchAndKeepKeyboard?: boolean },
  ) => {
    if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const primaryServing = food.servings?.[0] ?? {
      name: '100g',
      grams: food.serving_size || 100,
    };

    const autoPortion =
      quantity === undefined && unit === undefined && gramsOverride === undefined
        ? resolveFoodAddPortion(food)
        : null;

    const resolvedUnit = unit ?? autoPortion?.unit ?? 'g';
    const resolvedQuantity = quantity ?? autoPortion?.quantity ?? primaryServing.grams ?? 100;
    const resolvedGrams =
      gramsOverride ??
      autoPortion?.grams ??
      resolveHouseholdGrams(resolvedQuantity, resolvedUnit, food.servings, primaryServing.grams)
        .grams;
    const entryKey = `${food.id}-${Date.now()}-${Math.round(Math.random() * 10000)}`;
    const nextEntry: TrayItemEntry = {
      key: entryKey,
      food,
      quantity: Math.round(resolvedQuantity * 100) / 100,
      unit: resolvedUnit,
      grams: Math.round(resolvedGrams * 10) / 10,
      oilGrams: autoPortion?.oilGrams ?? food.dishTemplate?.assumed_oil_grams,
    };

    setTrayItems((prev) => [...prev, nextEntry]);
    const label = food.displayName ?? food.name;
    setUndoBanner({ kind: 'tray', entryKey, label });

    if (options?.clearSearchAndKeepKeyboard) {
      setSearchQuery('');
      setFullDbExpanded(false);
      // Re-focus synchronously on native so tapping search results keeps the keyboard up smoothly
      if (Platform.OS !== 'web') {
        try {
          searchInputRef.current?.focus();
        } catch {
          // Ignore focus failures in headless test environments
        }
      }
    }
  };

  const handleQuickTextLog = async () => {
    if (!trimmedQuery) return;
    const proposals = extractProposalsLocally(trimmedQuery);
    let resolvedCards = resolveCoachProposals(proposals);

    // If local parser found nothing or only unresolved items, try Worker AI fallback when allowed
    const hasLocalResolved = resolvedCards.some(
      (c) => c.type === 'log_food' && c.items.some((i) => i.status === 'resolved'),
    );
    if (!hasLocalResolved && consents.ai_processing && getWorkerBaseUrl()) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const aiResult = await requestCoachTurn({
          message: trimmedQuery,
          goal: profile?.goal ?? 'maintenance',
          sensitiveMode,
          blocked: !allowsCalorieTargets,
          aiProcessingConsent: consents.ai_processing,
          accessToken: sessionData.session?.access_token ?? null,
          apiBaseUrl: getWorkerBaseUrl(),
        });
        if (aiResult.cards.length > 0) {
          resolvedCards = aiResult.cards;
        } else if (aiResult.reply) {
          setStatusNotice(aiResult.reply);
        }
      } catch {
        // Offline fallback: stay on local parser result cleanly
      }
    }

    const addedEntries: TrayItemEntry[] = [];
    const unresolvedQueries: string[] = [];

    for (const card of resolvedCards) {
      if (card.type !== 'log_food') continue;
      for (const item of card.items) {
        if (item.status === 'unresolved' || !item.matchedFoodId) {
          unresolvedQueries.push(item.queryName);
          continue;
        }
        const matchedFood = catalogById.get(item.matchedFoodId);
        if (!matchedFood) {
          unresolvedQueries.push(item.queryName);
          continue;
        }
        addedEntries.push({
          key: `${matchedFood.id}-${Date.now()}-${addedEntries.length}`,
          food: matchedFood,
          quantity: item.quantity,
          unit: item.unit,
          grams: item.grams,
          oilGrams: matchedFood.dishTemplate?.assumed_oil_grams,
        });
      }
    }

    if (addedEntries.length === 0) {
      if (unresolvedQueries.length > 0) {
        setStatusNotice(
          `I couldn't find "${unresolvedQueries[0]}". Search, create a custom food, or build from ingredients.`,
        );
      } else {
        setCreateModalMode('custom_food');
        setCreateModalOpen(true);
      }
      return;
    }

    setTrayItems((prev) => [...prev, ...addedEntries]);
    setSearchQuery('');
    setStatusNotice(
      unresolvedQueries.length > 0
        ? `Added ${addedEntries.length} item(s). I couldn't find "${unresolvedQueries[0]}".`
        : `Prepared ${addedEntries.length} item(s) in Tray for review.`,
    );
  };

  const handleUpdateTrayEntry = (
    key: string,
    nextQuantity: number,
    nextUnit: string,
    nextOilGrams?: number,
    nextOverrideIngredients?: Record<string, number>,
  ) => {
    const safeQty = Math.max(0.25, nextQuantity);
    setTrayItems((prev) =>
      prev.map((entry) => {
        if (entry.key !== key) return entry;
        const primaryGrams = entry.food.servings?.[0]?.grams || 100;
        const resolved = resolveHouseholdGrams(
          safeQty,
          nextUnit,
          entry.food.servings,
          primaryGrams,
        );
        return {
          ...entry,
          quantity: safeQty,
          unit: nextUnit,
          grams: Math.round(resolved.grams * 10) / 10,
          oilGrams: nextOilGrams !== undefined ? nextOilGrams : entry.oilGrams,
          overrideIngredients:
            nextOverrideIngredients !== undefined
              ? nextOverrideIngredients
              : entry.overrideIngredients,
        };
      }),
    );
  };

  const handleSwapTrayVariant = (key: string, nextFood: FoodCatalogItem) => {
    setTrayItems((prev) =>
      prev.map((entry) =>
        entry.key === key
          ? {
              ...entry,
              food: nextFood,
              oilGrams: nextFood.dishTemplate?.assumed_oil_grams,
            }
          : entry,
      ),
    );
  };

  useEffect(() => {
    setPackagedResults([]);
    setPackagedError(null);
    setPackagedSearchedQuery(null);
  }, [trimmedQuery]);

  const handleSearchPackagedFoods = async () => {
    if (!trimmedQuery || packagedLoading) return;
    setPackagedLoading(true);
    setPackagedError(null);
    try {
      const items = await searchOpenFoodFactsOnline(trimmedQuery);
      setPackagedResults(items);
      setPackagedSearchedQuery(trimmedQuery);
    } catch (err) {
      setPackagedError(
        err instanceof OpenFoodFactsFriendlyError
          ? err.message
          : 'Packaged food search is unavailable right now. Please check your connection and try again.',
      );
    } finally {
      setPackagedLoading(false);
    }
  };

  const handleLogTray = async () => {
    if (!consents.health_data || trayItems.length === 0) return;

    const combinedName = trayItems
      .map((item) => (item.food.displayName ?? item.food.name).split('(')[0]!.trim())
      .slice(0, 3)
      .join(' + ');
    const containsEstimate = trayItems.some(
      (i) =>
        i.food.trust_level === 'estimate' || i.food.trust_level === 'recipe' || !i.food.is_verified,
    );

    if (user?.id) {
      await logFoodOffline({
        userId: user.id,
        foodId: trayItems.length === 1 ? trayItems[0]!.food.id : null,
        name: combinedName,
        servingUnit: `${trayItems.length} item meal`,
        servingGrams: Math.max(1, trayComputed.totalGrams),
        servingsLogged: 1,
        mealSlot: selectedSlot,
        day: selectedDateKey,
        calories: trayComputed.total.calories,
        protein: trayComputed.total.protein,
        carbs: trayComputed.total.carbs,
        fat: trayComputed.total.fat,
        fiber: trayComputed.total.fiber,
        method:
          trayItems.length === 1 && trayItems[0]!.food.source === 'dish_template'
            ? 'Household measure'
            : 'Manual log',
      });
      for (const entry of trayItems) {
        if (entry.food.source === 'open_food_facts' && entry.food.barcode) {
          await upsertPackagedFoodCache({
            barcode: entry.food.barcode,
            name: entry.food.displayName ?? entry.food.name,
            brand: entry.food.brand ?? '',
            calories_per_100g: entry.food.calories,
            protein_per_100g: entry.food.protein_g,
            carbs_per_100g: entry.food.carbs_g,
            fat_per_100g: entry.food.fat_g,
            fiber_per_100g: entry.food.fiber_g,
            serving_size: entry.food.serving_size,
            serving_unit: entry.food.serving_unit,
            attribution: OPEN_FOOD_FACTS_ATTRIBUTION,
          });
        }
      }
      await saveLastFoodPortionsOffline(
        user.id,
        trayComputed.computedItems.map((c) => {
          const fallbackDefault =
            c.entry.food.dishTemplate?.default_portion_grams ??
            c.entry.food.servings?.[0]?.grams ??
            c.entry.food.serving_size ??
            100;
          return {
            foodId: c.entry.food.id,
            foodName: c.entry.food.displayName ?? c.entry.food.name,
            quantity: c.entry.quantity,
            unit: c.entry.unit,
            grams: c.grams,
            defaultGrams: resolveDefaultFoodPortion({
              name: c.entry.food.displayName ?? c.entry.food.name,
              servings: c.entry.food.servings,
              serving_size: c.entry.food.serving_size,
              default_portion_grams: fallbackDefault,
            }).grams,
            oilGrams: c.entry.oilGrams,
          };
        }),
      );
    } else {
      addFoodLog({
        foodId: trayItems.length === 1 ? trayItems[0]!.food.id : null,
        name: combinedName,
        serving: `${trayItems.length} items (${Math.round(trayComputed.totalGrams)}g)`,
        servingUnit: `${trayItems.length} item meal`,
        servingGrams: Math.max(1, trayComputed.totalGrams),
        mealSlot: selectedSlot,
        calories: trayComputed.total.calories,
        protein: trayComputed.total.protein,
        carbs: trayComputed.total.carbs,
        fat: trayComputed.total.fat,
        fiber: trayComputed.total.fiber,
        source: containsEstimate ? 'estimate' : 'verified',
        method: 'Manual log',
      });
      const nextMemory = { ...lastFoodPortions };
      const nowIso = new Date().toISOString();
      for (const c of trayComputed.computedItems) {
        const rec = {
          foodId: c.entry.food.id,
          quantity: c.entry.quantity,
          unit: c.entry.unit,
          grams: c.grams,
          oilGrams: c.entry.oilGrams,
          updatedAt: nowIso,
        };
        nextMemory[c.entry.food.id] = rec;
        nextMemory[(c.entry.food.displayName ?? c.entry.food.name).trim().toLowerCase()] = rec;
      }
      setLastFoodPortions(nextMemory);
    }

    setTrayItems([]);
    setUndoBanner(null);
    setStatusNotice(`Logged "${combinedName}" to ${selectedSlot}.`);
  };

  const handleSaveCustomFood = async (input: {
    name: string;
    basis: 'per100g' | 'perServing';
    servingGrams: number;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) => {
    const scale = input.basis === 'perServing' ? 100 / Math.max(1, input.servingGrams) : 1;
    const per100 = {
      calories: Math.round(input.calories * scale * 10) / 10,
      protein_g: Math.round(input.protein_g * scale * 10) / 10,
      carbs_g: Math.round(input.carbs_g * scale * 10) / 10,
      fat_g: Math.round(input.fat_g * scale * 10) / 10,
      fiber_g: 0,
    };

    if (user?.id) {
      const saved = await saveCustomFoodOffline(user.id, {
        name: input.name,
        caloriesPer100g: per100.calories,
        proteinPer100g: per100.protein_g,
        carbsPer100g: per100.carbs_g,
        fatPer100g: per100.fat_g,
        servingName: input.basis === 'perServing' ? '1 serving' : '100g',
        servingGrams: input.basis === 'perServing' ? input.servingGrams : 100,
      });
      const storeItem = useTodayStore.getState().customFoods.find((c) => c.id === saved.id) ?? {
        id: saved.id,
        name: input.name,
        displayName: input.name,
        trust_level: 'user' as const,
        trustLabel: formatFoodTrustLabel('user'),
        brand: 'My Food (Private)',
        calories: per100.calories,
        protein_g: per100.protein_g,
        carbs_g: per100.carbs_g,
        fat_g: per100.fat_g,
        fiber_g: 0,
        serving_size: 100,
        serving_unit: 'g',
        servings: [
          {
            name: input.basis === 'perServing' ? '1 serving' : '100g',
            grams: input.basis === 'perServing' ? input.servingGrams : 100,
          },
        ],
        cooking_state: 'as_is' as const,
        is_verified: false,
        source: 'custom' as const,
        barcode: null,
      };
      addFoodToTray(
        storeItem,
        1,
        'serving',
        input.basis === 'perServing' ? input.servingGrams : 100,
      );
    } else {
      const fallbackCustom: FoodCatalogItem = {
        id: `local-custom-${Date.now()}`,
        name: input.name,
        displayName: input.name,
        trust_level: 'user',
        trustLabel: formatFoodTrustLabel('user'),
        brand: 'My Food (Private)',
        calories: per100.calories,
        protein_g: per100.protein_g,
        carbs_g: per100.carbs_g,
        fat_g: per100.fat_g,
        fiber_g: 0,
        serving_size: 100,
        serving_unit: 'g',
        servings: [
          {
            name: input.basis === 'perServing' ? '1 serving' : '100g',
            grams: input.basis === 'perServing' ? input.servingGrams : 100,
          },
        ],
        cooking_state: 'as_is',
        is_verified: false,
        source: 'custom',
        barcode: null,
      };
      addFoodToTray(fallbackCustom, 1, 'serving');
    }
    setSearchQuery('');
  };

  const handleSaveRecipeFromTray = async (
    name: string,
    servings: number,
    kind: 'meal' | 'recipe',
  ) => {
    if (!user?.id || trayItems.length === 0) return;
    const specs: CustomMealIngredientSpec[] = trayItems.map((b) => {
      const per100 = toEngineFoodPer100g(b.food);
      return {
        food_id: b.food.id,
        name: b.food.displayName ?? b.food.name,
        grams: b.grams,
        serving_unit: `${b.quantity} ${b.unit}`,
        calories_per_100g: per100.calories,
        protein_per_100g: per100.protein_g,
        carbs_per_100g: per100.carbs_g,
        fat_per_100g: per100.fat_g,
        fiber_per_100g: per100.fiber_g ?? 0,
      };
    });
    const computed = computeRecipePerServing(
      specs.map((s) => ({
        food: {
          calories: s.calories_per_100g,
          protein_g: s.protein_per_100g,
          carbs_g: s.carbs_per_100g,
          fat_g: s.fat_per_100g,
          fiber_g: s.fiber_per_100g,
        },
        grams: s.grams,
      })),
      servings,
    );
    await saveCustomMealOrRecipeOffline(user.id, {
      name,
      kind,
      servings,
      items: specs,
    });
    setStatusNotice(
      `Saved ${kind === 'recipe' ? 'recipe' : 'My Meal'} "${name}"${hideCalorieMetrics ? '' : ` (${computed.perServing.calories} kcal/serving)`}.`,
    );
  };

  const handleSaveQuickAdd = async (input: {
    name: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) => {
    if (!consents.health_data) return;
    if (user?.id) {
      await logFoodOffline({
        userId: user.id,
        foodId: null,
        name: input.name,
        servingUnit: 'quick add',
        servingGrams: 100,
        mealSlot: selectedSlot,
        calories: input.calories,
        protein: input.protein_g,
        carbs: input.carbs_g,
        fat: input.fat_g,
        fiber: 0,
        method: 'Manual log',
      });
    } else {
      addFoodLog({
        foodId: null,
        name: input.name,
        serving: 'quick add',
        mealSlot: selectedSlot,
        calories: input.calories,
        protein: input.protein_g,
        carbs: input.carbs_g,
        fat: input.fat_g,
        source: 'estimate',
        method: 'Manual log',
      });
    }
    setSearchQuery('');
    setStatusNotice(`Logged "${input.name}" to ${selectedSlot}.`);
  };

  const handleDeleteLoggedFood = async (id: string, name: string) => {
    if (!user?.id) return;
    const deleted = await deleteFoodLogOffline(user.id, id);
    if (deleted) {
      setUndoBanner({ kind: 'delete_log', logId: id, label: name });
    }
  };

  const handleUndo = async () => {
    if (!undoBanner) return;
    if (undoBanner.kind === 'tray') {
      setTrayItems((prev) => prev.filter((item) => item.key !== undoBanner.entryKey));
    } else if (undoBanner.kind === 'delete_log' && user?.id) {
      await restoreDeletedRecordOffline('food_logs', user.id, undoBanner.logId);
    }
    setUndoBanner(null);
  };

  const userAvoidedAllergens = useMemo(
    () => new Set(profile?.allergens ?? []),
    [profile?.allergens],
  );

  const renderFoodRow = (group: CollapsedVariantGroup) => {
    const food = group.primary;
    const displayName = food.displayName ?? food.name;
    const hasVariants = group.variants.length > 1;
    const isExpanded = Boolean(expandedVariants[group.variantGroupKey]);
    const rowAddPortion = resolveFoodAddPortion(food);
    const previewScaled = scaleFoodNutrition(food, rowAddPortion.grams);
    const isFav = favoriteIdSet.has(food.id);
    const itemAllergens = food.allergens ?? [];
    const matchingUserAllergens = itemAllergens.filter((a) => userAvoidedAllergens.has(a));
    const trustText = resolveRowTrustLabel(food);

    return (
      <View
        key={group.variantGroupKey}
        style={[
          styles.resultCard,
          {
            backgroundColor: colors.surfaceContainer,
            borderColor: colors.outlineVariant,
            borderRadius: radius.md,
          },
        ]}
      >
        <View style={styles.resultRowTop}>
          <TouchableOpacity
            onPress={() => setDetailGroup(group)}
            accessibilityRole="button"
            accessibilityLabel={`Select ${displayName}`}
            style={styles.resultMainTouch}
          >
            <View style={styles.rowTitleWrap}>
              <Text style={[typography.bodyMd, { color: colors.textPrimary, fontWeight: '700' }]}>
                {displayName}
              </Text>
            </View>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.badge,
                  { backgroundColor: colors.overlayPill, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelSm, { color: colors.primary }]}>{trustText}</Text>
              </View>
              <View
                style={[
                  styles.badge,
                  { borderColor: colors.outlineVariant, borderWidth: 1, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  {formatStateLabel(food.cooking_state)}
                </Text>
              </View>
              {rowAddPortion.inlineDisplay && (
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: colors.primary, borderRadius: radius.pill },
                  ]}
                >
                  <Text
                    style={[typography.labelSm, { color: colors.onPrimary, fontWeight: '800' }]}
                  >
                    adds {rowAddPortion.inlineDisplay}
                  </Text>
                </View>
              )}
              {matchingUserAllergens.length > 0 && (
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: `${colors.error}22`, borderRadius: radius.pill },
                  ]}
                >
                  <AlertTriangle color={colors.error} size={11} />
                  <Text style={[typography.labelSm, { color: colors.error }]}>
                    Contains: {matchingUserAllergens.map((a) => ALLERGEN_LABELS[a]).join(', ')}
                  </Text>
                </View>
              )}
              {matchingUserAllergens.length === 0 && itemAllergens.length > 0 && (
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  Contains:{' '}
                  {itemAllergens
                    .slice(0, 2)
                    .map((a) => ALLERGEN_LABELS[a])
                    .join(', ')}
                </Text>
              )}
            </View>
            <Text style={[typography.bodySm, { color: colors.outline }]}>
              {rowAddPortion.unit === 'g'
                ? `${Math.round(rowAddPortion.grams)} g`
                : `${rowAddPortion.quantity} ${rowAddPortion.unit} (${Math.round(rowAddPortion.grams)} g)`}
              {!hideCalorieMetrics
                ? ` • ${previewScaled.calories} kcal • P ${previewScaled.protein}g • C ${previewScaled.carbs}g • F ${previewScaled.fat}g`
                : ''}
            </Text>
          </TouchableOpacity>

          <View style={styles.rowActions}>
            {hasVariants && (
              <TouchableOpacity
                onPress={() =>
                  setExpandedVariants((prev) => ({
                    ...prev,
                    [group.variantGroupKey]: !prev[group.variantGroupKey],
                  }))
                }
                accessibilityRole="button"
                accessibilityLabel={`Show ${group.variants.length - 1} more variants for ${displayName}`}
                style={[
                  styles.variantBtn,
                  { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelSm, { color: colors.textPrimary }]}>
                  +{group.variants.length - 1}
                </Text>
                {isExpanded ? (
                  <ChevronUp color={colors.outline} size={14} />
                ) : (
                  <ChevronDown color={colors.outline} size={14} />
                )}
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => {
                if (user?.id) {
                  void toggleFavoriteFoodOffline(user.id, food.id, { name: displayName });
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={`Favorite ${displayName}`}
              style={styles.iconBtn48}
            >
              <Star
                color={isFav ? colors.warning : colors.outline}
                fill={isFav ? colors.warning : 'none'}
                size={18}
              />
            </TouchableOpacity>
            <CircularAddButton
              onPress={() =>
                addFoodToTray(food, undefined, undefined, undefined, {
                  clearSearchAndKeepKeyboard: true,
                })
              }
              accessibilityLabel={`Add ${displayName}`}
            />
          </View>
        </View>

        {isExpanded && hasVariants && (
          <View style={styles.variantList}>
            {group.variants.slice(1, 6).map((variant) => {
              const vName = variant.displayName ?? variant.name;
              const vPortion = resolveFoodAddPortion(variant);
              const vScaled = scaleFoodNutrition(variant, vPortion.grams);
              return (
                <TouchableOpacity
                  key={variant.id}
                  onPress={() =>
                    addFoodToTray(variant, undefined, undefined, undefined, {
                      clearSearchAndKeepKeyboard: true,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Add variant ${vName}`}
                  style={[styles.variantRow, { borderTopColor: colors.outlineVariant }]}
                >
                  <Text
                    style={[typography.bodySm, { color: colors.textPrimary, flex: 1 }]}
                    numberOfLines={1}
                  >
                    {vName} ({formatStateLabel(variant.cooking_state)} • {vPortion.quantity}{' '}
                    {vPortion.unit})
                  </Text>
                  {!hideCalorieMetrics && (
                    <Text style={[typography.labelSm, { color: colors.primary }]}>
                      {vScaled.calories} kcal
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  return (
    <Screen scroll>
      {/* Top Header Row + Meal Slot Chip */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[typography.titleLg, { color: colors.textPrimary }]}>Food</Text>
          {!hideCalorieMetrics && (
            <Text style={[typography.bodySm, styles.tabular, { color: colors.outline }]}>
              {Math.round(caloriesLogged).toLocaleString()} /{' '}
              {(calorieTarget ?? 0).toLocaleString()} kcal • P {Math.round(proteinLogged)}/
              {proteinTarget ?? 0}g • C {Math.round(carbsLogged)}/{carbsTarget ?? 0}g • F{' '}
              {Math.round(fatLogged)}/{fatTarget ?? 0}g
              {hasEstimatedDayFood ? ' • includes estimates' : ''}
            </Text>
          )}
        </View>
        <SyncStatusPill />
      </View>

      <DayHistoryStrip />

      {/* Meal Slot Picker (auto-selected by clock, changeable) */}
      <View style={styles.slotRow}>
        {MEAL_SLOTS.map((slot) => {
          const active = selectedSlot === slot;
          return (
            <TouchableOpacity
              key={slot}
              onPress={() => setSelectedSlot(slot)}
              accessibilityRole="button"
              accessibilityLabel={`Select ${slot}`}
              accessibilityState={{ selected: active }}
              style={[
                styles.slotChip,
                {
                  borderRadius: radius.pill,
                  borderColor: active ? colors.primary : colors.outlineVariant,
                  backgroundColor: active ? colors.primary : colors.surfaceContainer,
                },
              ]}
            >
              <Text
                style={[
                  typography.labelLg,
                  { color: active ? colors.onPrimary : colors.textPrimary, fontWeight: '700' },
                ]}
              >
                {slot}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ONE Unified Search Bar + Filter Icon + "+ Create" Trigger */}
      <View style={styles.searchRow}>
        <GlassSurface
          contentStyle={styles.searchBox}
          style={{
            flex: 1,
            borderColor: colors.glassBorderHighlight,
            borderRadius: radius.pill,
          }}
        >
          <Search color={colors.outline} size={18} />
          <DebouncedSearchInput
            ref={searchInputRef}
            value={searchQuery}
            onChangeDebounced={setSearchQuery}
            blurOnSubmit={false}
            placeholder="Search foods, dishes, or describe a meal..."
            placeholderTextColor={colors.outline}
            accessibilityLabel="Food search input"
            clearAccessibilityLabel="Clear search"
            clearButtonStyle={styles.clearBtn}
            clearIconColor={colors.outline}
            style={[styles.searchInput, { color: colors.textPrimary }]}
          />
          {ENABLE_FOOD_PHOTO_SCAN && <Camera color={colors.outline} size={18} />}
          {ENABLE_BARCODE_SCAN && <QrCode color={colors.outline} size={18} />}
        </GlassSurface>

        <TouchableOpacity
          onPress={() => setFilterSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Food filters"
          style={[
            styles.filterIconBtn,
            {
              borderRadius: radius.pill,
              borderColor:
                includeAllFoods || cookingFilter !== 'all' || sourceFilter !== 'all'
                  ? colors.primary
                  : colors.outlineVariant,
              backgroundColor:
                includeAllFoods || cookingFilter !== 'all' || sourceFilter !== 'all'
                  ? colors.overlayPill
                  : colors.surfaceContainer,
            },
          ]}
        >
          <SlidersHorizontal
            color={
              includeAllFoods || cookingFilter !== 'all' || sourceFilter !== 'all'
                ? colors.primary
                : colors.textPrimary
            }
            size={18}
          />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setCreateModalMode('menu');
            setCreateModalOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Create menu"
          style={[
            styles.createBtn,
            {
              backgroundColor: colors.overlayPill,
              borderColor: colors.primary,
              borderRadius: radius.pill,
            },
          ]}
        >
          <Plus color={colors.primary} size={18} />
          <Text style={[typography.labelLg, { color: colors.primary, fontWeight: '700' }]}>
            Create
          </Text>
        </TouchableOpacity>
      </View>

      {/* Inline "Quick text log" Action when a sentence is typed */}
      {showSentenceChip && (
        <TouchableOpacity
          onPress={() => {
            void handleQuickTextLog();
          }}
          accessibilityRole="button"
          accessibilityLabel="Quick text log"
          style={[
            styles.quickTextChip,
            {
              backgroundColor: `${colors.primary}22`,
              borderColor: colors.primary,
              borderRadius: radius.md,
            },
          ]}
        >
          <Plus color={colors.primary} size={16} />
          <Text style={[typography.labelLg, { color: colors.primary, flex: 1 }]}>
            Quick text log: &ldquo;{trimmedQuery}&rdquo; into {selectedSlot} Tray
          </Text>
        </TouchableOpacity>
      )}

      <SearchDebugTimingOverlay
        visible={showTimingOverlay}
        telemetry={searchTelemetry}
        onToggle={() => setShowTimingOverlay((v) => !v)}
      />

      {undoBanner && (
        <UndoToastBanner
          message={
            undoBanner.kind === 'tray'
              ? `Added ${undoBanner.label} to Tray`
              : `Removed ${undoBanner.label}`
          }
          onUndo={() => void handleUndo()}
          onDismiss={() => setUndoBanner(null)}
        />
      )}

      {statusNotice && (
        <Text style={[typography.bodySm, { color: colors.primary }]}>{statusNotice}</Text>
      )}

      {/* ACTIVE SEARCH RESULTS */}
      {isSearching ? (
        <View style={styles.sectionStack}>
          {searchResult.items.length === 0 ? (
            <GlassCard tier="translucent" style={styles.emptyCard}>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                No local match for &ldquo;{trimmedQuery}&rdquo;
              </Text>
              <Text style={[typography.bodySm, { color: colors.outline }]}>
                Try searching packaged foods online, creating a private food, or building from
                ingredients.
              </Text>
            </GlassCard>
          ) : (
            <View style={styles.sectionStack}>
              {commonGroups.length > 0 && (
                <View style={styles.sectionStack}>
                  <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                    Common Foods ({commonGroups.length})
                  </Text>
                  {commonGroups.map(renderFoodRow)}
                </View>
              )}

              {fullDbGroups.length > 0 && (
                <View style={styles.sectionStack}>
                  <TouchableOpacity
                    onPress={() => setFullDbExpanded((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel="More from the full database"
                    style={[
                      styles.collapseHeader,
                      { borderColor: colors.outlineVariant, borderRadius: radius.md },
                    ]}
                  >
                    <Text style={[typography.labelLg, { color: colors.primary, flex: 1 }]}>
                      More from the full database ({fullDbGroups.length}{' '}
                      {fullDbGroups.length === 1 ? 'match' : 'matches'})
                    </Text>
                    {fullDbExpanded ? (
                      <ChevronUp color={colors.primary} size={18} />
                    ) : (
                      <ChevronDown color={colors.primary} size={18} />
                    )}
                  </TouchableOpacity>
                  {fullDbExpanded && fullDbGroups.map(renderFoodRow)}
                </View>
              )}
            </View>
          )}

          {packagedSearchedQuery !== null && (
            <View style={styles.sectionStack}>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                Packaged Foods ({packagedResults.length})
              </Text>
              <Text style={[typography.labelSm, { color: colors.outline }]}>
                {OPEN_FOOD_FACTS_ATTRIBUTION}
              </Text>
              {packagedResults.length === 0 ? (
                <Text style={[typography.bodySm, { color: colors.outline }]}>
                  No packaged foods with complete calorie data found for &ldquo;
                  {packagedSearchedQuery}&rdquo;.
                </Text>
              ) : (
                packagedResults.map((item) =>
                  renderFoodRow({
                    variantGroupKey: item.id,
                    primary: item,
                    variants: [item],
                    isCommonTier: false,
                  }),
                )
              )}
            </View>
          )}

          {packagedError && (
            <Text style={[typography.bodySm, { color: colors.error }]}>{packagedError}</Text>
          )}

          <GlassCard tier="translucent" style={styles.emptyCard}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              Can&apos;t find it?
            </Text>
            <Text style={[typography.labelSm, { color: colors.outline }]}>
              {OPEN_FOOD_FACTS_ATTRIBUTION}
            </Text>
            <View style={styles.emptyActions}>
              <TouchableOpacity
                onPress={() => {
                  setCreateModalMode('custom_food');
                  setCreateModalOpen(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Create custom food fallback"
                style={[
                  styles.fallbackBtn,
                  { backgroundColor: colors.primary, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
                  Create food
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setCreateModalMode('recipe_meal');
                  setCreateModalOpen(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Build from ingredients fallback"
                style={[
                  styles.fallbackBtn,
                  { borderColor: colors.primary, borderWidth: 1, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.primary }]}>
                  Build from ingredients
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void handleSearchPackagedFoods()}
                disabled={packagedLoading}
                accessibilityRole="button"
                accessibilityLabel="Search packaged foods online"
                style={[
                  styles.fallbackBtn,
                  { borderColor: colors.outlineVariant, borderWidth: 1, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
                  {packagedLoading ? 'Searching packaged foods...' : 'Search packaged foods'}
                </Text>
              </TouchableOpacity>
            </View>
          </GlassCard>
        </View>
      ) : (
        /* PRE-SEARCH SHELVES & POPULAR */
        <View style={styles.sectionStack}>
          {showPreferencesPrompt && (
            <FoodPreferencesCard
              countryCode={profile?.country_code}
              initialDiet={profile?.diet_type}
              initialCuisines={profile?.cuisines}
              initialAllergens={profile?.allergens}
              initialHalal={profile?.halal_preference}
              initialKosher={profile?.kosher_preference}
              onSkip={() => setPrefsDismissed(true)}
              onSave={(prefs) => {
                void saveFoodPreferences(user?.id, prefs);
                setPrefsDismissed(true);
              }}
            />
          )}

          {/* Copy Yesterday + My Meals */}
          <View style={styles.quickActionBar}>
            <TouchableOpacity
              onPress={() => {
                if (user?.id) {
                  void copyYesterdayFoodsOffline(user.id).then((copied) => {
                    setStatusNotice(
                      copied.length > 0
                        ? `Copied ${copied.length} meal(s) from yesterday.`
                        : 'No foods logged yesterday to copy.',
                    );
                  });
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={`Copy yesterday to ${selectedSlot}`}
              style={[
                styles.copyBtn,
                {
                  borderColor: colors.outlineVariant,
                  backgroundColor: colors.surfaceContainer,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Copy color={colors.primary} size={15} />
              <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
                Copy Yesterday {yesterdayFoodCount > 0 ? `(${yesterdayFoodCount})` : ''}
              </Text>
            </TouchableOpacity>
          </View>

          {favoriteFoodsShelf.length > 0 && (
            <View style={styles.shelfWrap}>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>Favorites</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.shelfRow}>
                  {favoriteFoodsShelf.map((f) => (
                    <TouchableOpacity
                      key={f.id}
                      onPress={() => addFoodToTray(f)}
                      style={[
                        styles.shelfChip,
                        {
                          backgroundColor: colors.surfaceContainer,
                          borderColor: colors.outlineVariant,
                          borderRadius: radius.md,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.bodySm,
                          { color: colors.textPrimary, fontWeight: '700' },
                        ]}
                        numberOfLines={1}
                      >
                        {f.displayName ?? f.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>
          )}

          {frequentShelf.length > 0 && (
            <View style={styles.shelfWrap}>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                Recent &amp; Frequent
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.shelfRow}>
                  {frequentShelf.map((q) => {
                    const matched = q.foodId ? catalogById.get(q.foodId) : undefined;
                    return (
                      <TouchableOpacity
                        key={`${q.foodId ?? q.name}`}
                        onPress={() => {
                          if (matched) addFoodToTray(matched);
                        }}
                        style={[
                          styles.shelfChip,
                          {
                            backgroundColor: colors.surfaceContainer,
                            borderColor: colors.outlineVariant,
                            borderRadius: radius.md,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.bodySm,
                            { color: colors.textPrimary, fontWeight: '700' },
                          ]}
                          numberOfLines={1}
                        >
                          {matched?.displayName ?? q.name}
                        </Text>
                        <Text style={[typography.labelSm, { color: colors.outline }]}>
                          {q.frequency}x • {Math.round(q.servingGrams)}g
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          )}

          {savedMeals.length > 0 && (
            <View style={styles.shelfWrap}>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                My Meals &amp; Recipes
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.shelfRow}>
                  {savedMeals.map((m) => (
                    <View
                      key={m.id}
                      style={[
                        styles.savedMealChip,
                        {
                          backgroundColor: colors.surfaceContainer,
                          borderColor: colors.outlineVariant,
                          borderRadius: radius.md,
                        },
                      ]}
                    >
                      <TouchableOpacity
                        onPress={() => {
                          if (user?.id) {
                            void logCustomMealOrRecipeServingOffline(user.id, m, selectedSlot, 1);
                            setStatusNotice(`Logged 1 serving of "${m.name}".`);
                          }
                        }}
                        style={{ flex: 1, minHeight: 40, justifyContent: 'center' }}
                      >
                        <Text
                          style={[
                            typography.bodySm,
                            { color: colors.textPrimary, fontWeight: '700' },
                          ]}
                        >
                          {m.name}
                        </Text>
                        {!hideCalorieMetrics && (
                          <Text style={[typography.labelSm, { color: colors.primary }]}>
                            {m.perServing.calories} kcal / serving
                          </Text>
                        )}
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          if (user?.id) void deleteCustomMealOffline(user.id, m.id);
                        }}
                        accessibilityLabel={`Delete saved meal ${m.name}`}
                        style={styles.iconBtn48}
                      >
                        <Trash2 color={colors.outline} size={15} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          )}

          {frequentShelf.length === 0 &&
            savedMeals.length === 0 &&
            favoriteFoodsShelf.length === 0 && (
              <Text style={[typography.bodyMd, { color: colors.outline, paddingVertical: 8 }]}>
                Foods you log will appear here.
              </Text>
            )}
        </View>
      )}

      {/* Bottom Persistent Tray */}
      <FoodTrayPanel
        selectedSlot={selectedSlot}
        items={trayComputed.computedItems}
        totals={trayComputed.total}
        totalGrams={trayComputed.totalGrams}
        hideCalorieMetrics={hideCalorieMetrics}
        countryCode={profile?.country_code}
        userCuisines={profile?.cuisines}
        onUpdateEntry={handleUpdateTrayEntry}
        onSwapFoodVariant={handleSwapTrayVariant}
        onRemoveEntry={(key) => setTrayItems((prev) => prev.filter((e) => e.key !== key))}
        onLogTray={() => void handleLogTray()}
        onSaveTrayAsMeal={() => {
          setCreateModalMode('recipe_meal');
          setCreateModalOpen(true);
        }}
      />

      {/* Today's Logged Meals (Swipe Left or Tap Delete -> Undo Toast) */}
      <View style={styles.sectionStack}>
        <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
          Today&apos;s Meals ({loggedFoods.length})
        </Text>
        {loggedFoods.length === 0 ? (
          <Text style={[typography.bodySm, { color: colors.outline }]}>
            No meals logged yet today. Search above to build your {selectedSlot} Tray.
          </Text>
        ) : (
          loggedFoods.map((item) => (
            <SwipeableFoodLogRow
              key={item.id}
              item={item}
              hideCalorieMetrics={hideCalorieMetrics}
              onDelete={(id, name) => void handleDeleteLoggedFood(id, name)}
            />
          ))
        )}

        {loggedFoods.length > 0 && (
          <TouchableOpacity
            onPress={() => {
              if (!user?.id) return;
              void toggleFinishedFoodDayOffline(user.id, selectedDateKey, !isDayFinished);
            }}
            accessibilityRole="button"
            accessibilityLabel={isDayFinished ? 'Reopen food day' : 'Finish day'}
            style={[
              {
                minHeight: 48,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: isDayFinished ? colors.outlineVariant : colors.primary,
                backgroundColor: isDayFinished ? colors.surfaceContainer : colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 18,
                marginTop: 8,
              },
            ]}
          >
            <Text
              style={[
                typography.labelLg,
                {
                  color: isDayFinished ? colors.textPrimary : colors.onPrimary,
                  fontWeight: '700',
                },
              ]}
            >
              {isDayFinished ? 'Day finished — Tap to reopen' : 'Finish day'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <FoodCreateModal
        visible={createModalOpen}
        initialMode={createModalMode}
        prefillName={inlineAmount ? inlineAmount.cleanQuery : trimmedQuery}
        hideCalorieMetrics={hideCalorieMetrics}
        trayItemCount={trayItems.length}
        onClose={() => setCreateModalOpen(false)}
        onSaveCustomFood={(input) => void handleSaveCustomFood(input)}
        onSaveRecipeFromTray={(name, servings, kind) =>
          void handleSaveRecipeFromTray(name, servings, kind)
        }
        onSaveQuickAdd={(input) => void handleSaveQuickAdd(input)}
      />

      {/* Food Filters Sheet (Diet, Allergens, Cooked/Raw, Source) */}
      <Modal
        visible={filterSheetOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setFilterSheetOpen(false)}
      >
        <View style={styles.filterModalBackdrop}>
          <View
            style={[
              styles.filterModalCard,
              {
                backgroundColor: colors.surfaceContainer,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.lg,
              },
            ]}
          >
            <View style={styles.header}>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>Food Filters</Text>
              <TouchableOpacity
                onPress={() => setFilterSheetOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close food filters"
                style={styles.clearBtn}
              >
                <X color={colors.textPrimary} size={18} />
              </TouchableOpacity>
            </View>

            <View style={styles.sectionStack}>
              <Text style={[typography.labelSm, { color: colors.outline }]}>Diet</Text>
              <TouchableOpacity
                onPress={() => setIncludeAllFoods((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel="Include all foods"
                accessibilityState={{ selected: includeAllFoods }}
                style={[
                  styles.filterChip,
                  {
                    borderRadius: radius.pill,
                    borderColor: includeAllFoods ? colors.primary : colors.outlineVariant,
                    backgroundColor: includeAllFoods ? colors.primary : colors.surface,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.labelSm,
                    { color: includeAllFoods ? colors.onPrimary : colors.textPrimary },
                  ]}
                >
                  Include all foods
                  {searchResult.excludedByDietCount > 0 && !includeAllFoods
                    ? ` (${searchResult.excludedByDietCount} filtered)`
                    : ''}
                </Text>
              </TouchableOpacity>

              <Text style={[typography.labelSm, { color: colors.outline }]}>Allergens</Text>
              <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                {profile?.allergens && profile.allergens.length > 0
                  ? `Avoiding: ${profile.allergens.map((a) => ALLERGEN_LABELS[a] ?? a).join(', ')}`
                  : 'No allergen filters set'}
              </Text>

              <Text style={[typography.labelSm, { color: colors.outline }]}>Cooked / Raw</Text>
              <View style={styles.filterRow}>
                {(['all', 'cooked', 'raw'] as const).map((st) => {
                  const active = cookingFilter === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      onPress={() => setCookingFilter(st)}
                      style={[
                        styles.filterChip,
                        {
                          borderRadius: radius.pill,
                          borderColor: active ? colors.primary : colors.outlineVariant,
                          backgroundColor: active ? colors.overlayPill : colors.surface,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.labelSm,
                          { color: active ? colors.primary : colors.textPrimary },
                        ]}
                      >
                        {st === 'all' ? 'All States' : st === 'cooked' ? 'Cooked' : 'Raw'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[typography.labelSm, { color: colors.outline }]}>Source</Text>
              <View style={[styles.filterRow, { flexWrap: 'wrap' }]}>
                {(
                  [
                    { id: 'all', label: 'All Sources' },
                    { id: 'verified', label: 'Verified' },
                    { id: 'recipe', label: 'Standard Recipe' },
                    { id: 'user', label: 'My Foods' },
                  ] as const
                ).map((src) => {
                  const active = sourceFilter === src.id;
                  return (
                    <TouchableOpacity
                      key={src.id}
                      onPress={() => setSourceFilter(src.id)}
                      style={[
                        styles.filterChip,
                        {
                          borderRadius: radius.pill,
                          borderColor: active ? colors.primary : colors.outlineVariant,
                          backgroundColor: active ? colors.overlayPill : colors.surface,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.labelSm,
                          { color: active ? colors.primary : colors.textPrimary },
                        ]}
                      >
                        {src.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        </View>
      </Modal>
      <FoodDetailModal
        visible={detailGroup !== null}
        variants={detailGroup?.variants ?? []}
        initialFood={detailGroup?.primary ?? null}
        hideCalorieMetrics={hideCalorieMetrics}
        countryCode={profile?.country_code}
        userCuisines={profile?.cuisines}
        onAddToTray={(food, quantity, unit, grams) =>
          addFoodToTray(food, quantity, unit, grams, { clearSearchAndKeepKeyboard: true })
        }
        onClose={() => setDetailGroup(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  slotRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingVertical: 2,
  },
  slotChip: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderWidth: 1,
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 2,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    minHeight: 44,
    paddingVertical: 4,
  },
  clearBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterIconBtn: {
    width: 48,
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 8, 14, 0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  filterModalCard: {
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  createBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  quickTextChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  sectionStack: {
    gap: 10,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  filterChip: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    justifyContent: 'center',
  },
  resultCard: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  resultRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resultMainTouch: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    gap: 3,
  },
  rowTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  variantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  iconBtn48: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  variantList: {
    marginTop: 6,
  },
  variantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    borderTopWidth: 1,
    paddingVertical: 6,
  },
  collapseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  emptyCard: {
    padding: 16,
    gap: 10,
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  fallbackBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickActionBar: {
    flexDirection: 'row',
    gap: 8,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  shelfWrap: {
    gap: 6,
  },
  shelfRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shelfChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 48,
    maxWidth: 190,
    justifyContent: 'center',
  },
  savedMealChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 4,
    minHeight: 52,
    minWidth: 170,
  },
  popularHeader: {
    gap: 2,
  },
});

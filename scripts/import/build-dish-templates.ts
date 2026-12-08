/**
 * Builds ~150 common home-style dish templates strictly from verified USDA
 * SR Legacy + Foundation Foods records inside data/foods.usda.json.
 * Zero third-party licensed recipe/dish tables used.
 * All dish templates carry needs_dietitian_review: true.
 *
 * Usage: pnpm exec tsx scripts/import/build-dish-templates.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { ImportedUsdaFood } from './import-foods-usda';
import {
  GLOBAL_NEW_DISH_BLUEPRINTS,
  type GlobalDishDiet,
  type GlobalDishMealSlot,
} from './global-dishes.data';
import { INDIAN_400_DISH_BLUEPRINTS } from './indian-dishes-400.data';

export interface DishTemplateIngredient {
  foodId: string;
  fdcId: number;
  name: string;
  grams: number;
  isOil?: boolean;
}

export interface DishTemplate {
  id: string;
  name: string;
  category: string;
  cuisines: string[];
  diet_type: GlobalDishDiet;
  halal_ok: boolean;
  kosher_ok: boolean;
  allergens: string[];
  meal_slots: GlobalDishMealSlot[];
  aliases: string[];
  cooking_state: 'cooked' | 'raw' | 'as_is';
  default_portion_grams: number;
  default_unit: string;
  servings: Array<{ name: string; grams: number }>;
  assumed_oil_grams: number;
  yield_factor: number;
  oil_food_id: string | null;
  oil_name: string | null;
  ingredients: DishTemplateIngredient[];
  trust_level: 'recipe';
  needs_dietitian_review: true;
  source: 'dish_template';
}

interface IngredientSpec {
  baseKey: string;
  grams: number;
  isOil?: boolean;
}

interface DishBlueprint {
  slug: string;
  name: string;
  category: string;
  aliases: string[];
  defaultUnit: string;
  yieldFactor?: number;
  extraServings?: Array<{ name: string; grams: number }>;
  ingredients: IngredientSpec[];
}

const BASE_FDC_MAP: Record<string, number> = {
  egg_raw: 171287, // Egg, whole, raw, fresh
  egg_white: 172183, // Egg, white, raw, fresh (fixed: 171289 was cheese product!)
  oil_veg: 172336, // Oil, canola
  oil_olive: 171413, // Oil, olive, salad or cooking
  ghee: 171314, // Butter, Clarified butter (ghee)
  butter: 173410, // Butter, salted
  rice_white_cooked: 168935, // Rice, white, long-grain, regular, cooked
  rice_brown_cooked: 169704, // Rice, brown, long-grain, cooked
  oats_dry: 2346396, // Oats, whole grain, rolled
  oats_cooked: 173905, // Cereals, oats, cooked
  wheat_flour: 168893, // Wheat flour, whole-grain
  all_purpose_flour: 168894, // Wheat flour, white, all-purpose
  rice_flour: 169714, // Rice flour, white, unenriched
  besan: 174288, // Chickpea flour (besan)
  semolina: 168933, // Semolina, unenriched
  chicken_cooked: 331960, // Chicken breast cooked braised
  chicken_thigh: 172388, // Chicken thigh meat only cooked roasted
  toor_dal_cooked: 172437, // Pigeon peas (red gram), cooked
  lentils_cooked: 172421, // Lentils cooked
  mung_cooked: 174257, // Mung beans cooked
  urad_cooked: 172427, // Mungo beans cooked
  chickpeas_cooked: 173757, // Chickpeas cooked
  rajma_cooked: 175194, // Kidney beans cooked
  split_peas_cooked: 172429, // Split peas cooked
  yogurt_whole: 2259793, // Yogurt, plain, whole milk
  yogurt_greek: 330137, // Yogurt, Greek, plain, nonfat
  paneer_cheese: 172223, // Cheese, fresh, queso fresco
  milk_whole: 746782, // Milk, whole
  tofu: 172448, // Tofu, firm
  onion: 170000, // Onions, raw
  tomato: 170457, // Tomatoes, red, ripe, raw
  potato_cooked: 170438, // Potatoes, boiled
  spinach_cooked: 168463, // Spinach, cooked
  peas_cooked: 170420, // Peas, green, cooked
  cauliflower_cooked: 170397, // Cauliflower, cooked
  okra_cooked: 169261, // Okra, cooked
  eggplant_cooked: 169229, // Eggplant, cooked
  broccoli_cooked: 169967, // Broccoli, cooked
  carrot_raw: 170393, // Carrots, raw
  cucumber_raw: 2346406, // Cucumber, raw
  banana: 173944, // Bananas, raw
  apple: 171688, // Apples, raw
  mango: 169910, // Mangos, raw
  salmon: 175168, // Salmon cooked
  tuna: 334194, // Tuna canned in water
  shrimp: 175180, // Shrimp cooked
  beef_ground: 174032, // Beef ground cooked
  bread_wheat: 335240, // Bread, whole-wheat
  bread_white: 325871, // Bread, white
  pasta_cooked: 168928, // Pasta, cooked
  quinoa_cooked: 168917, // Quinoa, cooked
  peanut_butter: 172469, // Peanut butter
  almonds: 170567, // Almonds
  coconut_milk: 170173, // Coconut milk canned
  coconut_raw: 170169, // Coconut meat raw
  honey: 169640, // Honey
  sugar: 746784, // Sugars, granulated
  whey: 173167, // Whey protein powder
  cheddar: 328637, // Cheese, cheddar
  heavy_cream: 170859, // Heavy whipping cream
  avocado_raw: 171705, // Avocados, raw
  mozzarella: 329370, // Cheese, mozzarella, part-skim
  parmesan: 325036, // Cheese, parmesan, grated
  soy_sauce: 174279, // Soy sauce
  sesame_oil: 171016, // Oil, sesame
  black_beans_cooked: 175239, // Beans, black turtle, cooked
  couscous_cooked: 169700, // Couscous, cooked
  bulgur_cooked: 170287, // Bulgur, cooked
  rice_noodles_cooked: 168914, // Rice noodles, cooked
  egg_noodles_cooked: 168919, // Noodles, egg, cooked
  soba_cooked: 168907, // Noodles, japanese, soba, cooked
  noodles_chowmein: 168919, // Stir-fry egg noodles cooked (avoid dry crispy topping 168905 at 471 kcal)
  pita_bread: 174915, // Bread, pita, white
  french_bread: 172675, // Bread, french or vienna
  tortilla_flour: 175082, // Flour tortillas
  pork_loin: 168234, // Pork, fresh, loin, lean
  turkey_breast: 171492, // Turkey, breast, cooked roasted
  beef_steak: 169457, // Beef, top sirloin steak, cooked
  cod_cooked: 171956, // Fish, cod, Atlantic, cooked
  miso: 172442, // Miso
  edamame: 168411, // Edamame, prepared
  tahini: 170189, // Seeds, sesame butter, tahini
  sweet_potato_cooked: 168483, // Sweet potato, cooked baked
  plantain_boiled: 168216, // Plantains, green, boiled
  plantain_fried: 168199, // Plantains, green, fried
  red_pepper_cooked: 170515, // Peppers, sweet, red, cooked
  mushrooms_raw: 168434, // Mushrooms, crimini, raw
  bok_choy: 2685572, // Cabbage, bok choy, raw
  sweet_corn: 169363, // Corn, sweet, white, canned
  mayo: 171009, // Salad dressing, mayonnaise, regular
  water: 173647, // Beverages, water, tap, drinking (0 kcal cooking/steaming hydration)
  tea_brewed: 173227, // Beverages, tea, black, brewed
  coffee_brewed: 171881, // Beverages, coffee, brewed
  bagel_plain: 174899, // Bagels, plain
  cream_cheese: 2346385, // Cream cheese, full fat, block
  jam: 169641, // Jams and preserves
  millet_cooked: 168871, // Millet, cooked
  millet_raw: 169702, // Millet, raw
  cabbage_raw: 169975, // Cabbage, raw
  carrot_cooked: 170394, // Carrots, cooked
  tilapia_cooked: 175177, // Fish, tilapia, cooked
  pumpkin_cooked: 168449, // Pumpkin, cooked
  puffed_rice: 171651, // Puffed rice
  tamarind: 167763, // Tamarinds, raw
  cashew: 169421, // Cashew nuts
  dates: 168191, // Dates, medjool
  cornmeal: 168867, // Cornmeal, yellow
  sorghum_flour: 2512373, // Flour, sorghum
  seaweed_agar: 169280, // Seaweed, agar, raw
};

const DISH_BLUEPRINTS: DishBlueprint[] = [
  // 1. Eggs & Breakfast (18)
  {
    slug: 'two-egg-omelette',
    name: '2-Egg Omelette (Home-Style)',
    category: 'Eggs & Breakfast',
    aliases: ['egg omelette', 'omelette', 'omelet', 'anda omelette', 'kodi guddu omelette'],
    defaultUnit: '1 omelette (2 eggs)',
    ingredients: [
      { baseKey: 'egg_raw', grams: 100 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'tomato', grams: 15 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'masala-omelette-ghee',
    name: 'Masala Omelette (2 Eggs With Ghee)',
    category: 'Eggs & Breakfast',
    aliases: ['masala omelette', 'desi omelette', 'ghee omelette'],
    defaultUnit: '1 omelette (2 eggs)',
    ingredients: [
      { baseKey: 'egg_raw', grams: 100 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'tomato', grams: 20 },
      { baseKey: 'ghee', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'three-egg-omelette',
    name: '3-Egg Omelette (Home-Style)',
    category: 'Eggs & Breakfast',
    aliases: ['3 egg omelette', 'three egg omelet'],
    defaultUnit: '1 omelette (3 eggs)',
    ingredients: [
      { baseKey: 'egg_raw', grams: 150 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'tomato', grams: 20 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'egg-white-omelette',
    name: '4-Egg White Spinach Omelette',
    category: 'Eggs & Breakfast',
    aliases: ['egg white omelette', 'white omelette'],
    defaultUnit: '1 omelette (4 whites)',
    ingredients: [
      { baseKey: 'egg_white', grams: 132 },
      { baseKey: 'spinach_cooked', grams: 35 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 3, isOil: true },
    ],
  },
  {
    slug: 'cheese-omelette',
    name: '2-Egg Cheese Omelette',
    category: 'Eggs & Breakfast',
    aliases: ['cheese omelette', 'cheddar omelet'],
    defaultUnit: '1 omelette',
    ingredients: [
      { baseKey: 'egg_raw', grams: 100 },
      { baseKey: 'cheddar', grams: 25 },
      { baseKey: 'butter', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'egg-bhurji',
    name: 'Egg Bhurji (Indian Spiced Scrambled Eggs)',
    category: 'Eggs & Breakfast',
    aliases: ['anda bhurji', 'egg bhurji', 'guddu poratu', 'scrambled eggs indian'],
    defaultUnit: '1 katori (2 eggs)',
    ingredients: [
      { baseKey: 'egg_raw', grams: 100 },
      { baseKey: 'onion', grams: 35 },
      { baseKey: 'tomato', grams: 35 },
      { baseKey: 'oil_veg', grams: 7, isOil: true },
    ],
  },
  {
    slug: 'scrambled-eggs-butter',
    name: 'Scrambled Eggs (2 Eggs With Butter)',
    category: 'Eggs & Breakfast',
    aliases: ['scrambled eggs', 'soft scramble'],
    defaultUnit: '1 serving (2 eggs)',
    ingredients: [
      { baseKey: 'egg_raw', grams: 100 },
      { baseKey: 'milk_whole', grams: 15 },
      { baseKey: 'butter', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'sunny-side-up-eggs',
    name: 'Fried Eggs / Half-Fry (2 Eggs)',
    category: 'Eggs & Breakfast',
    aliases: ['half fry', 'fried egg', 'sunny side up', 'bulls eye'],
    defaultUnit: '2 fried eggs',
    ingredients: [
      { baseKey: 'egg_raw', grams: 100 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'paneer-omelette',
    name: 'Paneer Stuffed 2-Egg Omelette',
    category: 'Eggs & Breakfast',
    aliases: ['paneer omelette', 'high protein omelette'],
    defaultUnit: '1 omelette',
    ingredients: [
      { baseKey: 'egg_raw', grams: 100 },
      { baseKey: 'paneer_cheese', grams: 40 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'boiled-egg-masala',
    name: 'Boiled Egg Roast (2 Eggs)',
    category: 'Eggs & Breakfast',
    aliases: ['egg roast', 'kodi guddu roast', 'anda masala dry'],
    defaultUnit: '1 serving (2 eggs)',
    ingredients: [
      { baseKey: 'egg_raw', grams: 100 },
      { baseKey: 'onion', grams: 30 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'masala-oats',
    name: 'Masala Oats (Vegetable Savory Oats)',
    category: 'Eggs & Breakfast',
    aliases: ['masala oats', 'savory oats'],
    defaultUnit: '1 bowl',
    ingredients: [
      { baseKey: 'oats_dry', grams: 50 },
      { baseKey: 'water', grams: 210 },
      { baseKey: 'peas_cooked', grams: 30 },
      { baseKey: 'carrot_raw', grams: 25 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'oil_veg', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'oats-milk-porridge',
    name: 'Oats Milk Porridge (Doodh Oats)',
    category: 'Eggs & Breakfast',
    aliases: ['oats porridge', 'doodh oats', 'milk oatmeal'],
    defaultUnit: '1 bowl',
    ingredients: [
      { baseKey: 'oats_dry', grams: 50 },
      { baseKey: 'milk_whole', grams: 200 },
      { baseKey: 'water', grams: 80 },
      { baseKey: 'honey', grams: 7 },
    ],
  },
  {
    slug: 'overnight-oats-banana',
    name: 'Overnight Protein Oats With Banana',
    category: 'Eggs & Breakfast',
    aliases: ['overnight oats', 'protein oats'],
    defaultUnit: '1 jar/bowl',
    ingredients: [
      { baseKey: 'oats_dry', grams: 50 },
      { baseKey: 'yogurt_greek', grams: 100 },
      { baseKey: 'milk_whole', grams: 100 },
      { baseKey: 'water', grams: 40 },
      { baseKey: 'banana', grams: 60 },
    ],
  },
  {
    slug: 'poha-kanda',
    name: 'Kanda Poha (Flattened Rice With Onion)',
    category: 'Eggs & Breakfast',
    aliases: ['poha', 'kanda poha', 'batata poha', 'atukulu', 'atukula upma'],
    defaultUnit: '1 katori / plate',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 110 },
      { baseKey: 'onion', grams: 30 },
      { baseKey: 'peas_cooked', grams: 15 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'rava-upma',
    name: 'Rava / Suji Upma (With Ghee & Veg)',
    category: 'Eggs & Breakfast',
    aliases: ['upma', 'rava upma', 'suji upma', 'sooji upma', 'bombay rava upma'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'semolina', grams: 45 },
      { baseKey: 'water', grams: 110 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'peas_cooked', grams: 20 },
      { baseKey: 'ghee', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'besan-chilla',
    name: 'Besan Chilla (2 Chickpea Pancakes)',
    category: 'Eggs & Breakfast',
    aliases: ['besan chilla', 'besan ka chilla', 'senagapindi attu'],
    defaultUnit: '2 chillas',
    ingredients: [
      { baseKey: 'besan', grams: 60 },
      { baseKey: 'water', grams: 65 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'tomato', grams: 20 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'oats-chilla',
    name: 'Oats Savory Chilla (2 Pancakes)',
    category: 'Eggs & Breakfast',
    aliases: ['oats chilla', 'oats pancake savory'],
    defaultUnit: '2 chillas',
    ingredients: [
      { baseKey: 'oats_dry', grams: 50 },
      { baseKey: 'water', grams: 60 },
      { baseKey: 'yogurt_whole', grams: 30 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'dalia-milk',
    name: 'Cracked Wheat Dalia Porridge',
    category: 'Eggs & Breakfast',
    aliases: ['dalia', 'broken wheat', 'godhuma rava'],
    defaultUnit: '1 bowl',
    ingredients: [
      { baseKey: 'semolina', grams: 45 },
      { baseKey: 'milk_whole', grams: 180 },
      { baseKey: 'water', grams: 80 },
      { baseKey: 'ghee', grams: 3, isOil: true },
    ],
  },

  // 2. Dals & Legumes (16)
  {
    slug: 'dal-tadka',
    name: 'Dal Tadka (Toor Dal With Ghee Tempering)',
    category: 'Dals & Legumes',
    aliases: ['dal tadka', 'toor dal', 'arhar dal', 'pappu', 'kandipappu', 'lentil curry'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'toor_dal_cooked', grams: 120 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'tomato', grams: 15 },
      { baseKey: 'ghee', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'dal-fry-oil',
    name: 'Dal Fry (Yellow Lentils With Veg Oil)',
    category: 'Dals & Legumes',
    aliases: ['dal fry', 'daal fry', 'yellow dal', 'restaurant dal'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'toor_dal_cooked', grams: 120 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'tomato', grams: 20 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'moong-dal-tadka',
    name: 'Moong Dal Tadka (Yellow Split Moong)',
    category: 'Dals & Legumes',
    aliases: ['moong dal', 'mung dal', 'pesarapappu', 'yellow moong'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'mung_cooked', grams: 125 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'tomato', grams: 15 },
      { baseKey: 'ghee', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'masoor-dal-curry',
    name: 'Masoor Dal (Red Lentil Home Curry)',
    category: 'Dals & Legumes',
    aliases: ['masoor dal', 'red lentil dal', 'errapappu'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'lentils_cooked', grams: 125 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'tomato', grams: 15 },
      { baseKey: 'oil_veg', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'chana-dal-fry',
    name: 'Chana Dal Fry (Bengal Gram Lentil)',
    category: 'Dals & Legumes',
    aliases: ['chana dal', 'senagapappu kura', 'split chickpea dal'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'split_peas_cooked', grams: 125 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'tomato', grams: 15 },
      { baseKey: 'ghee', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'dal-makhani',
    name: 'Dal Makhani (Home-Style Black Lentils)',
    category: 'Dals & Legumes',
    aliases: ['dal makhani', 'urad dal butter', 'kali dal'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'urad_cooked', grams: 110 },
      { baseKey: 'tomato', grams: 25 },
      { baseKey: 'heavy_cream', grams: 10 },
      { baseKey: 'butter', grams: 7, isOil: true },
    ],
  },
  {
    slug: 'dal-palak',
    name: 'Dal Palak (Spinach Toor Dal / Palakura Pappu)',
    category: 'Dals & Legumes',
    aliases: ['dal palak', 'palakura pappu', 'spinach dal', 'palak dal'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'toor_dal_cooked', grams: 100 },
      { baseKey: 'spinach_cooked', grams: 45 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'ghee', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'mudda-pappu-ghee',
    name: 'Mudda Pappu & Ghee (Andhra Thick Toor Dal)',
    category: 'Dals & Legumes',
    aliases: ['mudda pappu', 'plain dal ghee', 'kandi pappu'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'toor_dal_cooked', grams: 135 },
      { baseKey: 'ghee', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'tomato-pappu',
    name: 'Tomato Pappu (Andhra Tomato Toor Dal)',
    category: 'Dals & Legumes',
    aliases: ['tomato pappu', 'tomato dal'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'toor_dal_cooked', grams: 110 },
      { baseKey: 'tomato', grams: 35 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'sambar-south-indian',
    name: 'Sambar (South Indian Lentil & Veg Stew)',
    category: 'Dals & Legumes',
    aliases: ['sambar', 'sambhar', 'pappu chaaru'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'toor_dal_cooked', grams: 85 },
      { baseKey: 'tomato', grams: 25 },
      { baseKey: 'carrot_raw', grams: 20 },
      { baseKey: 'okra_cooked', grams: 20 },
      { baseKey: 'oil_veg', grams: 3, isOil: true },
    ],
  },
  {
    slug: 'rasam-pepper-tomato',
    name: 'Tomato Rasam / Chaaru',
    category: 'Dals & Legumes',
    aliases: ['rasam', 'chaaru', 'tomato charu', 'pepper rasam'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'toor_dal_cooked', grams: 35 },
      { baseKey: 'tomato', grams: 45 },
      { baseKey: 'oil_veg', grams: 2, isOil: true },
    ],
  },
  {
    slug: 'chana-masala',
    name: 'Chana Masala (Chole Chickpea Curry)',
    category: 'Dals & Legumes',
    aliases: ['chana masala', 'chole', 'chholay', 'senagalu curry'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'chickpeas_cooked', grams: 115 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'tomato', grams: 25 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'rajma-masala',
    name: 'Rajma Masala (Home-Style Kidney Bean Curry)',
    category: 'Dals & Legumes',
    aliases: ['rajma', 'rajma masala', 'kidney bean curry'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'rajma_cooked', grams: 115 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'tomato', grams: 25 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'kala-chana-masala',
    name: 'Kala Chana Curry (Spiced Chickpeas)',
    category: 'Dals & Legumes',
    aliases: ['kala chana', 'black chana', 'nalla senagalu'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'chickpeas_cooked', grams: 120 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'chole-palak',
    name: 'Chole Palak (Spinach Chickpea Curry)',
    category: 'Dals & Legumes',
    aliases: ['chole palak', 'spinach chickpeas'],
    defaultUnit: '1 katori',
    ingredients: [
      { baseKey: 'chickpeas_cooked', grams: 95 },
      { baseKey: 'spinach_cooked', grams: 45 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'home-lentil-chili',
    name: 'Bean & Lentil Home Chili',
    category: 'Dals & Legumes',
    aliases: ['lentil chili', 'bean chili'],
    defaultUnit: '1 bowl',
    ingredients: [
      { baseKey: 'rajma_cooked', grams: 100 },
      { baseKey: 'lentils_cooked', grams: 60 },
      { baseKey: 'tomato', grams: 40 },
      { baseKey: 'oil_olive', grams: 5, isOil: true },
    ],
  },

  // 3. Chicken, Meat & Seafood (26)
  {
    slug: 'chicken-curry-home',
    name: 'Chicken Curry (Home-Style)',
    category: 'Chicken, Meat & Fish',
    aliases: ['chicken curry', 'murgh curry', 'kodi kura', 'home chicken curry', 'chicken gravy'],
    defaultUnit: '120g serving',
    extraServings: [{ name: '1 katori (150g)', grams: 150 }],
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 75 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'tomato', grams: 20 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'kodi-kura-andhra',
    name: 'Andhra Kodi Kura (Spicy Chicken Curry)',
    category: 'Chicken, Meat & Fish',
    aliases: ['kodi kura', 'andhra chicken', 'spicy chicken curry'],
    defaultUnit: '1 bowl (150g)',
    ingredients: [
      { baseKey: 'chicken_thigh', grams: 95 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'tomato', grams: 20 },
      { baseKey: 'oil_veg', grams: 8, isOil: true },
    ],
  },
  {
    slug: 'butter-chicken-home',
    name: 'Butter Chicken / Murgh Makhani (Home-Style)',
    category: 'Chicken, Meat & Fish',
    aliases: ['butter chicken', 'murgh makhani'],
    defaultUnit: '1 katori (160g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 90 },
      { baseKey: 'tomato', grams: 45 },
      { baseKey: 'heavy_cream', grams: 15 },
      { baseKey: 'butter', grams: 8, isOil: true },
    ],
  },
  {
    slug: 'chicken-tikka-masala',
    name: 'Chicken Tikka Masala (Home-Style)',
    category: 'Chicken, Meat & Fish',
    aliases: ['chicken tikka masala', 'ctm'],
    defaultUnit: '1 bowl (160g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 95 },
      { baseKey: 'tomato', grams: 40 },
      { baseKey: 'yogurt_whole', grams: 20 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'kadai-chicken',
    name: 'Kadai Chicken (Home-Style)',
    category: 'Chicken, Meat & Fish',
    aliases: ['kadai chicken', 'karahi chicken'],
    defaultUnit: '1 bowl (150g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 95 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'tomato', grams: 25 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'palak-chicken',
    name: 'Palak Chicken (Spinach Chicken Curry)',
    category: 'Chicken, Meat & Fish',
    aliases: ['palak chicken', 'saag chicken', 'spinach chicken'],
    defaultUnit: '1 bowl (160g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 90 },
      { baseKey: 'spinach_cooked', grams: 50 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'pepper-chicken-fry',
    name: 'Chicken Pepper Fry (Kodi Vepudu)',
    category: 'Chicken, Meat & Fish',
    aliases: ['kodi vepudu', 'chicken fry', 'pepper chicken'],
    defaultUnit: '1 serving (140g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 105 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'oil_veg', grams: 8, isOil: true },
    ],
  },
  {
    slug: 'grilled-chicken-herb',
    name: 'Pan-Grilled Chicken Breast (Olive Oil)',
    category: 'Chicken, Meat & Fish',
    aliases: ['grilled chicken', 'pan chicken breast'],
    defaultUnit: '1 breast (155g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 150 },
      { baseKey: 'oil_olive', grams: 3, isOil: true },
    ],
  },
  {
    slug: 'tandoori-chicken-home',
    name: 'Tandoori Chicken (Yogurt Marinated Baked)',
    category: 'Chicken, Meat & Fish',
    aliases: ['tandoori chicken', 'chicken tikka baked'],
    defaultUnit: '1 serving (160g)',
    ingredients: [
      { baseKey: 'chicken_thigh', grams: 130 },
      { baseKey: 'yogurt_whole', grams: 25 },
      { baseKey: 'oil_veg', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'chicken-keema-peas',
    name: 'Chicken Keema Matar (Minced Chicken & Peas)',
    category: 'Chicken, Meat & Fish',
    aliases: ['chicken keema', 'keema matar'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 90 },
      { baseKey: 'peas_cooked', grams: 30 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'chicken-korma-coconut',
    name: 'South Indian Coconut Chicken Kurma',
    category: 'Chicken, Meat & Fish',
    aliases: ['chicken kurma', 'chicken korma'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 85 },
      { baseKey: 'coconut_milk', grams: 40 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'garlic-chicken-stirfry',
    name: 'Chicken & Broccoli Stir-Fry',
    category: 'Chicken, Meat & Fish',
    aliases: ['chicken stir fry', 'chicken broccoli'],
    defaultUnit: '1 bowl (200g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 120 },
      { baseKey: 'broccoli_cooked', grams: 60 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_olive', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'fish-curry-home',
    name: 'Home-Style Fish Curry (Chepala Pulusu)',
    category: 'Chicken, Meat & Fish',
    aliases: ['fish curry', 'chepala pulusu', 'machli curry'],
    defaultUnit: '1 bowl (160g)',
    ingredients: [
      { baseKey: 'salmon', grams: 100 },
      { baseKey: 'tomato', grams: 35 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'kerala-coconut-fish-curry',
    name: 'Coconut Milk Fish Curry',
    category: 'Chicken, Meat & Fish',
    aliases: ['coconut fish curry', 'fish moilee'],
    defaultUnit: '1 bowl (160g)',
    ingredients: [
      { baseKey: 'salmon', grams: 95 },
      { baseKey: 'coconut_milk', grams: 45 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'grilled-salmon-herb',
    name: 'Pan-Seared Salmon Fillet (Olive Oil)',
    category: 'Chicken, Meat & Fish',
    aliases: ['pan seared salmon', 'garlic salmon'],
    defaultUnit: '1 fillet (160g)',
    ingredients: [
      { baseKey: 'salmon', grams: 155 },
      { baseKey: 'oil_olive', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'garlic-prawn-masala',
    name: 'Prawn / Shrimp Masala (Royyala Vepudu)',
    category: 'Chicken, Meat & Fish',
    aliases: ['prawn masala', 'royyala vepudu', 'shrimp curry'],
    defaultUnit: '1 serving (140g)',
    ingredients: [
      { baseKey: 'shrimp', grams: 100 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'tomato', grams: 15 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'garlic-butter-shrimp',
    name: 'Garlic Butter Pan Shrimp',
    category: 'Chicken, Meat & Fish',
    aliases: ['garlic butter shrimp', 'shrimp scampi'],
    defaultUnit: '1 serving (130g)',
    ingredients: [
      { baseKey: 'shrimp', grams: 120 },
      { baseKey: 'butter', grams: 8, isOil: true },
    ],
  },
  {
    slug: 'tuna-yogurt-salad',
    name: 'High-Protein Tuna Greek Yogurt Salad',
    category: 'Chicken, Meat & Fish',
    aliases: ['tuna salad', 'healthy tuna'],
    defaultUnit: '1 bowl (170g)',
    ingredients: [
      { baseKey: 'tuna', grams: 120 },
      { baseKey: 'yogurt_greek', grams: 35 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_olive', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'beef-keema-curry',
    name: 'Keema Masala (Lean Ground Beef Curry)',
    category: 'Chicken, Meat & Fish',
    aliases: ['keema masala', 'mutton keema style', 'ground beef curry'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'beef_ground', grams: 95 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'tomato', grams: 25 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'beef-pepper-skillet',
    name: 'Pan-Seared Beef & Veg Skillet',
    category: 'Chicken, Meat & Fish',
    aliases: ['beef skillet', 'beef veggie stir fry'],
    defaultUnit: '1 bowl (190g)',
    ingredients: [
      { baseKey: 'beef_ground', grams: 120 },
      { baseKey: 'broccoli_cooked', grams: 45 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'oil_olive', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'egg-curry-home',
    name: 'Home-Style Boiled Egg Curry (Anda Curry)',
    category: 'Chicken, Meat & Fish',
    aliases: ['egg curry', 'anda curry', 'guddu pulusu'],
    defaultUnit: '1 bowl (2 eggs + gravy)',
    ingredients: [
      { baseKey: 'egg_raw', grams: 100 },
      { baseKey: 'onion', grams: 30 },
      { baseKey: 'tomato', grams: 35 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'chicken-spinach-skillet',
    name: 'Creamy Garlic Spinach Chicken',
    category: 'Chicken, Meat & Fish',
    aliases: ['spinach chicken skillet', 'creamy chicken'],
    defaultUnit: '1 serving (170g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 115 },
      { baseKey: 'spinach_cooked', grams: 40 },
      { baseKey: 'heavy_cream', grams: 10 },
      { baseKey: 'oil_olive', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'lemon-herb-chicken-potato',
    name: 'Roasted Chicken Thigh & Potato Tray',
    category: 'Chicken, Meat & Fish',
    aliases: ['roast chicken potato', 'herb chicken'],
    defaultUnit: '1 plate (210g)',
    ingredients: [
      { baseKey: 'chicken_thigh', grams: 115 },
      { baseKey: 'potato_cooked', grams: 85 },
      { baseKey: 'oil_olive', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'chicken-carrot-soup',
    name: 'Home Chicken Vegetable Soup',
    category: 'Chicken, Meat & Fish',
    aliases: ['chicken soup', 'murgh shorba'],
    defaultUnit: '1 bowl (220g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 75 },
      { baseKey: 'water', grams: 160 },
      { baseKey: 'carrot_raw', grams: 35 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'oil_olive', grams: 3, isOil: true },
    ],
  },
  {
    slug: 'salmon-broccoli-plate',
    name: 'Baked Salmon & Steamed Broccoli',
    category: 'Chicken, Meat & Fish',
    aliases: ['salmon broccoli', 'salmon dinner'],
    defaultUnit: '1 plate (220g)',
    ingredients: [
      { baseKey: 'salmon', grams: 130 },
      { baseKey: 'broccoli_cooked', grams: 85 },
      { baseKey: 'oil_olive', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'shrimp-veg-curry',
    name: 'Coastal Shrimp & Tomato Curry',
    category: 'Chicken, Meat & Fish',
    aliases: ['shrimp curry', 'prawn gravy'],
    defaultUnit: '1 bowl (150g)',
    ingredients: [
      { baseKey: 'shrimp', grams: 95 },
      { baseKey: 'tomato', grams: 35 },
      { baseKey: 'coconut_milk', grams: 15 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },

  // 4. Paneer, Tofu & Vegetable Sabzis (26)
  {
    slug: 'paneer-curry-home',
    name: 'Paneer Masala Curry (Home-Style)',
    category: 'Paneer & Veg Curries',
    aliases: ['paneer curry', 'paneer masala', 'cottage cheese curry'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'paneer_cheese', grams: 80 },
      { baseKey: 'onion', grams: 30 },
      { baseKey: 'tomato', grams: 50 },
      { baseKey: 'water', grams: 35 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'paneer-butter-masala',
    name: 'Paneer Butter Masala (Home-Style)',
    category: 'Paneer & Veg Curries',
    aliases: ['paneer butter masala', 'paneer makhani', 'pbm'],
    defaultUnit: '1 katori (160g)',
    ingredients: [
      { baseKey: 'paneer_cheese', grams: 80 },
      { baseKey: 'tomato', grams: 65 },
      { baseKey: 'water', grams: 40 },
      { baseKey: 'heavy_cream', grams: 14 },
      { baseKey: 'butter', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'palak-paneer',
    name: 'Palak Paneer (Spinach Cottage Cheese)',
    category: 'Paneer & Veg Curries',
    aliases: ['palak paneer', 'saag paneer'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'paneer_cheese', grams: 75 },
      { baseKey: 'spinach_cooked', grams: 55 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'ghee', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'matar-paneer',
    name: 'Matar Paneer (Peas & Paneer Curry)',
    category: 'Paneer & Veg Curries',
    aliases: ['matar paneer', 'mutter paneer'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'paneer_cheese', grams: 75 },
      { baseKey: 'peas_cooked', grams: 35 },
      { baseKey: 'tomato', grams: 45 },
      { baseKey: 'water', grams: 30 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'kadai-paneer',
    name: 'Kadai Paneer (Home-Style)',
    category: 'Paneer & Veg Curries',
    aliases: ['kadai paneer', 'karahi paneer'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'paneer_cheese', grams: 85 },
      { baseKey: 'onion', grams: 30 },
      { baseKey: 'tomato', grams: 30 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'paneer-bhurji',
    name: 'Paneer Bhurji (Scrambled Paneer)',
    category: 'Paneer & Veg Curries',
    aliases: ['paneer bhurji', 'scrambled paneer'],
    defaultUnit: '1 katori (130g)',
    ingredients: [
      { baseKey: 'paneer_cheese', grams: 85 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'tomato', grams: 20 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'tofu-masala-curry',
    name: 'Tofu Masala Curry (Vegan High-Protein)',
    category: 'Paneer & Veg Curries',
    aliases: ['tofu curry', 'tofu masala'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'tofu', grams: 90 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'tomato', grams: 30 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'tofu-broccoli-stirfry',
    name: 'Crispy Tofu & Broccoli Stir-Fry',
    category: 'Paneer & Veg Curries',
    aliases: ['tofu stir fry', 'tofu broccoli'],
    defaultUnit: '1 bowl (180g)',
    ingredients: [
      { baseKey: 'tofu', grams: 110 },
      { baseKey: 'broccoli_cooked', grams: 55 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_olive', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'aloo-gobi',
    name: 'Aloo Gobi (Potato Cauliflower Sabzi)',
    category: 'Paneer & Veg Curries',
    aliases: ['aloo gobi', 'alu gobhi'],
    defaultUnit: '1 katori (140g)',
    ingredients: [
      { baseKey: 'cauliflower_cooked', grams: 75 },
      { baseKey: 'potato_cooked', grams: 45 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'aloo-matar',
    name: 'Aloo Matar (Potato & Peas Curry)',
    category: 'Paneer & Veg Curries',
    aliases: ['aloo matar', 'alu mutter'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'potato_cooked', grams: 70 },
      { baseKey: 'peas_cooked', grams: 45 },
      { baseKey: 'tomato', grams: 25 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'aloo-palak',
    name: 'Aloo Palak (Spinach Potato Sabzi)',
    category: 'Paneer & Veg Curries',
    aliases: ['aloo palak', 'spinach potato'],
    defaultUnit: '1 katori (140g)',
    ingredients: [
      { baseKey: 'spinach_cooked', grams: 70 },
      { baseKey: 'potato_cooked', grams: 50 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'jeera-aloo',
    name: 'Jeera Aloo (Cumin Potatoes)',
    category: 'Paneer & Veg Curries',
    aliases: ['jeera aloo', 'bangaladumpa fry'],
    defaultUnit: '1 katori (130g)',
    ingredients: [
      { baseKey: 'potato_cooked', grams: 120 },
      { baseKey: 'oil_veg', grams: 7, isOil: true },
    ],
  },
  {
    slug: 'bhindi-masala',
    name: 'Bhindi Masala (Bendakaya Fry / Okra Sabzi)',
    category: 'Paneer & Veg Curries',
    aliases: ['bhindi', 'bhindi masala', 'bendakaya', 'bendakaya fry', 'okra fry'],
    defaultUnit: '1 katori (120g)',
    ingredients: [
      { baseKey: 'okra_cooked', grams: 85 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'baingan-bharta',
    name: 'Baingan Bharta (Roasted Eggplant Mash)',
    category: 'Paneer & Veg Curries',
    aliases: ['baingan bharta', 'vankaya', 'eggplant sabzi'],
    defaultUnit: '1 katori (140g)',
    ingredients: [
      { baseKey: 'eggplant_cooked', grams: 90 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'tomato', grams: 25 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'vankaya-masala-curry',
    name: 'Vankaya Kura (Brinjal Tomato Curry)',
    category: 'Paneer & Veg Curries',
    aliases: ['vankaya kura', 'gutti vankaya', 'brinjal curry'],
    defaultUnit: '1 katori (145g)',
    ingredients: [
      { baseKey: 'eggplant_cooked', grams: 95 },
      { baseKey: 'tomato', grams: 25 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 7, isOil: true },
    ],
  },
  {
    slug: 'mixed-veg-kurma',
    name: 'Mixed Veg Kurma / Sabzi',
    category: 'Paneer & Veg Curries',
    aliases: ['mix veg', 'veg kurma', 'sabzi'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'carrot_raw', grams: 35 },
      { baseKey: 'peas_cooked', grams: 35 },
      { baseKey: 'cauliflower_cooked', grams: 40 },
      { baseKey: 'potato_cooked', grams: 30 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'gobi-matar-masala',
    name: 'Gobi Matar (Cauliflower Peas Curry)',
    category: 'Paneer & Veg Curries',
    aliases: ['gobi matar', 'cauliflower peas'],
    defaultUnit: '1 katori (140g)',
    ingredients: [
      { baseKey: 'cauliflower_cooked', grams: 85 },
      { baseKey: 'peas_cooked', grams: 35 },
      { baseKey: 'tomato', grams: 15 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'palak-tofu',
    name: 'Palak Tofu (Vegan Spinach Tofu Curry)',
    category: 'Paneer & Veg Curries',
    aliases: ['palak tofu', 'saag tofu'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'tofu', grams: 85 },
      { baseKey: 'spinach_cooked', grams: 55 },
      { baseKey: 'onion', grams: 10 },
      { baseKey: 'oil_veg', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'paneer-tikka-pan',
    name: 'Pan-Grilled Paneer Tikka',
    category: 'Paneer & Veg Curries',
    aliases: ['paneer tikka', 'tandoori paneer'],
    defaultUnit: '1 plate (130g)',
    ingredients: [
      { baseKey: 'paneer_cheese', grams: 100 },
      { baseKey: 'yogurt_whole', grams: 20 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'broccoli-garlic-saute',
    name: 'Garlic Olive Oil Broccoli',
    category: 'Paneer & Veg Curries',
    aliases: ['sauteed broccoli', 'garlic broccoli'],
    defaultUnit: '1 bowl (125g)',
    ingredients: [
      { baseKey: 'broccoli_cooked', grams: 120 },
      { baseKey: 'oil_olive', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'spinach-garlic-poriyal',
    name: 'Palakura Fry / Garlic Sauteed Spinach',
    category: 'Paneer & Veg Curries',
    aliases: ['palakura vepudu', 'sauteed spinach'],
    defaultUnit: '1 katori (115g)',
    ingredients: [
      { baseKey: 'spinach_cooked', grams: 100 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'carrot-peas-poriyal',
    name: 'Carrot & Green Peas Poriyal / Sabzi',
    category: 'Paneer & Veg Curries',
    aliases: ['carrot peas', 'gajar matar', 'poriyal'],
    defaultUnit: '1 katori (120g)',
    ingredients: [
      { baseKey: 'carrot_raw', grams: 65 },
      { baseKey: 'peas_cooked', grams: 45 },
      { baseKey: 'coconut_raw', grams: 5 },
      { baseKey: 'oil_veg', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'dum-aloo-home',
    name: 'Home-Style Dum Aloo Gravy',
    category: 'Paneer & Veg Curries',
    aliases: ['dum aloo', 'kashmiri aloo'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'potato_cooked', grams: 95 },
      { baseKey: 'tomato', grams: 30 },
      { baseKey: 'yogurt_whole', grams: 20 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'chickpea-spinach-med',
    name: 'Mediterranean Chickpea Spinach Skillet',
    category: 'Paneer & Veg Curries',
    aliases: ['mediterranean chickpeas', 'spinach garbanzo'],
    defaultUnit: '1 bowl (165g)',
    ingredients: [
      { baseKey: 'chickpeas_cooked', grams: 100 },
      { baseKey: 'spinach_cooked', grams: 50 },
      { baseKey: 'tomato', grams: 15 },
      { baseKey: 'oil_olive', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'cheddar-broccoli-bake',
    name: 'Baked Cheesy Broccoli Side',
    category: 'Paneer & Veg Curries',
    aliases: ['cheesy broccoli', 'broccoli cheddar'],
    defaultUnit: '1 bowl (145g)',
    ingredients: [
      { baseKey: 'broccoli_cooked', grams: 120 },
      { baseKey: 'cheddar', grams: 20 },
      { baseKey: 'butter', grams: 3, isOil: true },
    ],
  },
  {
    slug: 'eggplant-chickpea-stew',
    name: 'Eggplant & Chickpea Home Stew',
    category: 'Paneer & Veg Curries',
    aliases: ['eggplant stew', 'chickpea aubergine'],
    defaultUnit: '1 bowl (170g)',
    ingredients: [
      { baseKey: 'eggplant_cooked', grams: 80 },
      { baseKey: 'chickpeas_cooked', grams: 60 },
      { baseKey: 'tomato', grams: 25 },
      { baseKey: 'oil_olive', grams: 5, isOil: true },
    ],
  },

  // 5. Rice, Biryani, Khichdi & Pulao (16)
  {
    slug: 'steamed-white-rice-home',
    name: 'Steamed White Rice (Home-Cooked Annam / Chawal)',
    category: 'Rice, Biryani & Bowls',
    aliases: ['cooked rice', 'white rice', 'annam', 'chawal', 'bhat', 'steamed rice'],
    defaultUnit: '1 bowl (250g)',
    extraServings: [
      { name: '250g plate cooked', grams: 250 },
      { name: '1 cup cooked', grams: 158 },
    ],
    ingredients: [{ baseKey: 'rice_white_cooked', grams: 250 }],
  },
  {
    slug: 'jeera-rice',
    name: 'Jeera Rice (Cumin Ghee Rice)',
    category: 'Rice, Biryani & Bowls',
    aliases: ['jeera rice', 'zeera rice'],
    defaultUnit: '1 plate (180g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 175 },
      { baseKey: 'ghee', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'ghee-rice-nei',
    name: 'Neyyi Annam / Ghee Rice',
    category: 'Rice, Biryani & Bowls',
    aliases: ['ghee rice', 'neyyi annam'],
    defaultUnit: '1 bowl (170g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 160 },
      { baseKey: 'ghee', grams: 10, isOil: true },
    ],
  },
  {
    slug: 'veg-pulao',
    name: 'Vegetable Pulao (Home-Style)',
    category: 'Rice, Biryani & Bowls',
    aliases: ['veg pulao', 'vegetable pulav'],
    defaultUnit: '1 plate (220g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 155 },
      { baseKey: 'peas_cooked', grams: 30 },
      { baseKey: 'carrot_raw', grams: 25 },
      { baseKey: 'ghee', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'chicken-biryani-home',
    name: 'Chicken Biryani (Home-Style)',
    category: 'Rice, Biryani & Bowls',
    aliases: ['chicken biryani', 'biryani', 'dum biryani', 'murgh biryani'],
    defaultUnit: '1 plate (300g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 185 },
      { baseKey: 'chicken_cooked', grams: 85 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'yogurt_whole', grams: 10 },
      { baseKey: 'ghee', grams: 8, isOil: true },
    ],
  },
  {
    slug: 'egg-biryani-home',
    name: 'Egg Biryani (Home-Style)',
    category: 'Rice, Biryani & Bowls',
    aliases: ['egg biryani', 'anda biryani'],
    defaultUnit: '1 plate (290g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 185 },
      { baseKey: 'egg_raw', grams: 90 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'ghee', grams: 7, isOil: true },
    ],
  },
  {
    slug: 'paneer-biryani-home',
    name: 'Paneer Biryani (Home-Style)',
    category: 'Rice, Biryani & Bowls',
    aliases: ['paneer biryani', 'veg biryani'],
    defaultUnit: '1 plate (290g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 185 },
      { baseKey: 'paneer_cheese', grams: 75 },
      { baseKey: 'peas_cooked', grams: 20 },
      { baseKey: 'ghee', grams: 8, isOil: true },
    ],
  },
  {
    slug: 'moong-dal-khichdi',
    name: 'Moong Dal Khichdi (With Ghee)',
    category: 'Rice, Biryani & Bowls',
    aliases: ['khichdi', 'dal khichdi', 'pongal', 'kitchari'],
    defaultUnit: '1 bowl (200g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 115 },
      { baseKey: 'mung_cooked', grams: 80 },
      { baseKey: 'ghee', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'ven-pongal-home',
    name: 'Ven Pongal (Ghee Pepper Khichdi)',
    category: 'Rice, Biryani & Bowls',
    aliases: ['ven pongal', 'pongal', 'katte pongali'],
    defaultUnit: '1 bowl (190g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 110 },
      { baseKey: 'mung_cooked', grams: 70 },
      { baseKey: 'ghee', grams: 9, isOil: true },
    ],
  },
  {
    slug: 'curd-rice',
    name: 'Curd Rice (Perugu Annam / Dahi Chawal)',
    category: 'Rice, Biryani & Bowls',
    aliases: ['curd rice', 'perugu annam', 'dahi chawal', 'thayir sadam'],
    defaultUnit: '1 bowl (220g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 125 },
      { baseKey: 'yogurt_whole', grams: 90 },
      { baseKey: 'oil_veg', grams: 3, isOil: true },
    ],
  },
  {
    slug: 'lemon-rice-pulihora',
    name: 'Lemon Rice / Chitranna / Pulihora',
    category: 'Rice, Biryani & Bowls',
    aliases: ['lemon rice', 'pulihora', 'chitranna'],
    defaultUnit: '1 plate (185g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 170 },
      { baseKey: 'onion', grams: 10 },
      { baseKey: 'oil_veg', grams: 7, isOil: true },
    ],
  },
  {
    slug: 'tomato-rice',
    name: 'Tomato Bath / Tomato Rice',
    category: 'Rice, Biryani & Bowls',
    aliases: ['tomato rice', 'tomato bath'],
    defaultUnit: '1 plate (210g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 155 },
      { baseKey: 'tomato', grams: 35 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'egg-fried-rice',
    name: 'Home-Style Egg Fried Rice',
    category: 'Rice, Biryani & Bowls',
    aliases: ['egg fried rice', 'fried rice'],
    defaultUnit: '1 plate (240g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 155 },
      { baseKey: 'egg_raw', grams: 50 },
      { baseKey: 'peas_cooked', grams: 20 },
      { baseKey: 'carrot_raw', grams: 15 },
      { baseKey: 'oil_veg', grams: 7, isOil: true },
    ],
  },
  {
    slug: 'brown-rice-pulao',
    name: 'Brown Rice Veg Pulao',
    category: 'Rice, Biryani & Bowls',
    aliases: ['brown rice pulao', 'brown rice'],
    defaultUnit: '1 bowl (200g)',
    ingredients: [
      { baseKey: 'rice_brown_cooked', grams: 150 },
      { baseKey: 'peas_cooked', grams: 25 },
      { baseKey: 'carrot_raw', grams: 20 },
      { baseKey: 'oil_olive', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'quinoa-veg-pulao',
    name: 'Quinoa Vegetable Pulao',
    category: 'Rice, Biryani & Bowls',
    aliases: ['quinoa pulao', 'quinoa upma'],
    defaultUnit: '1 bowl (190g)',
    ingredients: [
      { baseKey: 'quinoa_cooked', grams: 145 },
      { baseKey: 'peas_cooked', grams: 25 },
      { baseKey: 'carrot_raw', grams: 15 },
      { baseKey: 'oil_olive', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'chicken-rice-bowl',
    name: 'Grilled Chicken & Cooked Rice Meal Bowl',
    category: 'Rice, Biryani & Bowls',
    aliases: ['chicken rice bowl', 'chicken and rice', 'bodybuilder meal'],
    defaultUnit: '1 bowl (380g)',
    ingredients: [
      { baseKey: 'chicken_cooked', grams: 120 },
      { baseKey: 'rice_white_cooked', grams: 200 },
      { baseKey: 'broccoli_cooked', grams: 60 },
      { baseKey: 'oil_olive', grams: 4, isOil: true },
    ],
  },

  // 6. Flatbreads & South Indian Tiffin (18)
  {
    slug: 'roti-phulka-plain',
    name: 'Roti / Whole Wheat Phulka (No Ghee)',
    category: 'Flatbreads & Tiffin',
    aliases: ['roti', 'chapati', 'chappathi', 'phulka', 'pulka', 'wheat roti'],
    defaultUnit: '1 roti / phulka',
    extraServings: [{ name: '2 rotis', grams: 64 }],
    ingredients: [
      { baseKey: 'wheat_flour', grams: 25 },
      { baseKey: 'water', grams: 7 },
    ],
  },
  {
    slug: 'roti-ghee-phulka',
    name: 'Roti / Phulka With Ghee',
    category: 'Flatbreads & Tiffin',
    aliases: ['ghee roti', 'ghee phulka', 'chapati ghee'],
    defaultUnit: '1 roti',
    ingredients: [
      { baseKey: 'wheat_flour', grams: 25 },
      { baseKey: 'water', grams: 7 },
      { baseKey: 'ghee', grams: 3, isOil: true },
    ],
  },
  {
    slug: 'plain-paratha',
    name: 'Whole Wheat Plain Paratha',
    category: 'Flatbreads & Tiffin',
    aliases: ['paratha', 'parantha', 'plain paratha'],
    defaultUnit: '1 paratha',
    ingredients: [
      { baseKey: 'wheat_flour', grams: 45 },
      { baseKey: 'water', grams: 18 },
      { baseKey: 'ghee', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'aloo-paratha',
    name: 'Aloo Paratha (Potato Stuffed Flatbread)',
    category: 'Flatbreads & Tiffin',
    aliases: ['aloo paratha', 'alu paratha'],
    defaultUnit: '1 paratha',
    ingredients: [
      { baseKey: 'wheat_flour', grams: 45 },
      { baseKey: 'water', grams: 18 },
      { baseKey: 'potato_cooked', grams: 50 },
      { baseKey: 'ghee', grams: 7, isOil: true },
    ],
  },
  {
    slug: 'paneer-paratha',
    name: 'Paneer Paratha (High-Protein Flatbread)',
    category: 'Flatbreads & Tiffin',
    aliases: ['paneer paratha'],
    defaultUnit: '1 paratha',
    ingredients: [
      { baseKey: 'wheat_flour', grams: 45 },
      { baseKey: 'water', grams: 18 },
      { baseKey: 'paneer_cheese', grams: 45 },
      { baseKey: 'ghee', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'gobi-paratha',
    name: 'Gobi Paratha (Cauliflower Stuffed Flatbread)',
    category: 'Flatbreads & Tiffin',
    aliases: ['gobi paratha'],
    defaultUnit: '1 paratha',
    ingredients: [
      { baseKey: 'wheat_flour', grams: 45 },
      { baseKey: 'water', grams: 18 },
      { baseKey: 'cauliflower_cooked', grams: 45 },
      { baseKey: 'ghee', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'egg-paratha-roll',
    name: 'Egg Kathi Roll / Chapati Egg Wrap',
    category: 'Flatbreads & Tiffin',
    aliases: ['egg roll', 'kathi roll', 'chapati roll'],
    defaultUnit: '1 roll',
    ingredients: [
      { baseKey: 'wheat_flour', grams: 40 },
      { baseKey: 'water', grams: 16 },
      { baseKey: 'egg_raw', grams: 50 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'steamed-idli',
    name: 'Steamed Idli (Rice & Urad Dal, 2 Pcs)',
    category: 'Flatbreads & Tiffin',
    aliases: ['idli', 'idly', 'steamed idli', 'idlis'],
    defaultUnit: '2 idlis',
    ingredients: [
      { baseKey: 'rice_flour', grams: 25 },
      { baseKey: 'urad_cooked', grams: 25 },
      { baseKey: 'water', grams: 40 },
    ],
  },
  {
    slug: 'ghee-idli',
    name: 'Ghee Podi Idli (2 Pcs)',
    category: 'Flatbreads & Tiffin',
    aliases: ['ghee idli', 'podi idli'],
    defaultUnit: '2 idlis',
    ingredients: [
      { baseKey: 'rice_flour', grams: 25 },
      { baseKey: 'urad_cooked', grams: 25 },
      { baseKey: 'water', grams: 40 },
      { baseKey: 'ghee', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'plain-dosa',
    name: 'Plain Dosa (Minapattu Crispy Crepe)',
    category: 'Flatbreads & Tiffin',
    aliases: ['dosa', 'plain dosa', 'dosai', 'minapattu', 'attu'],
    defaultUnit: '1 dosa',
    ingredients: [
      { baseKey: 'rice_flour', grams: 30 },
      { baseKey: 'urad_cooked', grams: 25 },
      { baseKey: 'water', grams: 45 },
      { baseKey: 'oil_veg', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'ghee-roast-dosa',
    name: 'Ghee Roast Dosa (Neyyi Dosa)',
    category: 'Flatbreads & Tiffin',
    aliases: ['ghee dosa', 'ghee roast', 'neyyi dosa'],
    defaultUnit: '1 dosa',
    ingredients: [
      { baseKey: 'rice_flour', grams: 30 },
      { baseKey: 'urad_cooked', grams: 25 },
      { baseKey: 'water', grams: 45 },
      { baseKey: 'ghee', grams: 8, isOil: true },
    ],
  },
  {
    slug: 'masala-dosa',
    name: 'Masala Dosa (Potato Stuffed Dosa)',
    category: 'Flatbreads & Tiffin',
    aliases: ['masala dosa', 'aloo dosa'],
    defaultUnit: '1 masala dosa',
    ingredients: [
      { baseKey: 'rice_flour', grams: 30 },
      { baseKey: 'urad_cooked', grams: 25 },
      { baseKey: 'water', grams: 45 },
      { baseKey: 'potato_cooked', grams: 65 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 7, isOil: true },
    ],
  },
  {
    slug: 'egg-dosa',
    name: 'Egg Dosa (Guddu Dosa)',
    category: 'Flatbreads & Tiffin',
    aliases: ['egg dosa', 'guddu dosa', 'anda dosa'],
    defaultUnit: '1 egg dosa',
    ingredients: [
      { baseKey: 'rice_flour', grams: 30 },
      { baseKey: 'urad_cooked', grams: 25 },
      { baseKey: 'water', grams: 45 },
      { baseKey: 'egg_raw', grams: 50 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'pesarattu',
    name: 'Pesarattu (Green Moong Dosa)',
    category: 'Flatbreads & Tiffin',
    aliases: ['pesarattu', 'moong dosa', 'green gram dosa'],
    defaultUnit: '1 pesarattu',
    ingredients: [
      { baseKey: 'mung_cooked', grams: 80 },
      { baseKey: 'water', grams: 15 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'rava-dosa',
    name: 'Rava Dosa (Semolina Crispy Dosa)',
    category: 'Flatbreads & Tiffin',
    aliases: ['rava dosa', 'suji dosa'],
    defaultUnit: '1 dosa',
    ingredients: [
      { baseKey: 'semolina', grams: 30 },
      { baseKey: 'rice_flour', grams: 15 },
      { baseKey: 'water', grams: 50 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'onion-uttapam',
    name: 'Onion Tomato Uttapam',
    category: 'Flatbreads & Tiffin',
    aliases: ['uttapam', 'oothappam', 'dibba roti'],
    defaultUnit: '1 uttapam',
    ingredients: [
      { baseKey: 'rice_flour', grams: 35 },
      { baseKey: 'urad_cooked', grams: 25 },
      { baseKey: 'water', grams: 45 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'tomato', grams: 20 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'medu-vada-home',
    name: 'Appam / Pan-Seared Urad Vada (2 Pcs)',
    category: 'Flatbreads & Tiffin',
    aliases: ['vada', 'garelu', 'medu vada'],
    defaultUnit: '2 vadas',
    ingredients: [
      { baseKey: 'urad_cooked', grams: 75 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_veg', grams: 12, isOil: true },
    ],
  },
  {
    slug: 'coconut-chutney-side',
    name: 'Fresh Coconut Chutney (Kobbari Pachadi)',
    category: 'Flatbreads & Tiffin',
    aliases: ['coconut chutney', 'kobbari chutney', 'nariyal chutney'],
    defaultUnit: '2 tbsp (45g)',
    ingredients: [
      { baseKey: 'coconut_raw', grams: 24 },
      { baseKey: 'chickpeas_cooked', grams: 12 },
      { baseKey: 'water', grams: 35 },
      { baseKey: 'oil_veg', grams: 1.5, isOil: true },
    ],
  },

  // 7. Sandwiches, Wraps, Pasta & Bowls (15)
  {
    slug: 'chicken-wheat-sandwich',
    name: 'Grilled Chicken Whole Wheat Sandwich',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['chicken sandwich', 'grilled chicken sandwich'],
    defaultUnit: '1 sandwich',
    ingredients: [
      { baseKey: 'bread_wheat', grams: 60 },
      { baseKey: 'chicken_cooked', grams: 80 },
      { baseKey: 'yogurt_greek', grams: 20 },
      { baseKey: 'butter', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'egg-mayo-yogurt-sandwich',
    name: 'Boiled Egg Yogurt Wheat Sandwich',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['egg sandwich', 'boiled egg sandwich'],
    defaultUnit: '1 sandwich',
    ingredients: [
      { baseKey: 'bread_wheat', grams: 60 },
      { baseKey: 'egg_raw', grams: 100 },
      { baseKey: 'yogurt_greek', grams: 20 },
      { baseKey: 'oil_olive', grams: 3, isOil: true },
    ],
  },
  {
    slug: 'grilled-cheese-toast',
    name: 'Grilled Cheddar Cheese Sandwich',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['cheese sandwich', 'grilled cheese', 'cheese toast'],
    defaultUnit: '1 sandwich',
    ingredients: [
      { baseKey: 'bread_white', grams: 56 },
      { baseKey: 'cheddar', grams: 35 },
      { baseKey: 'butter', grams: 8, isOil: true },
    ],
  },
  {
    slug: 'paneer-tikka-sandwich',
    name: 'Paneer Tikka Grilled Wheat Sandwich',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['paneer sandwich', 'veg paneer toast'],
    defaultUnit: '1 sandwich',
    ingredients: [
      { baseKey: 'bread_wheat', grams: 60 },
      { baseKey: 'paneer_cheese', grams: 60 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'butter', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'pb-banana-toast',
    name: 'Peanut Butter & Banana Wheat Toast',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['peanut butter toast', 'pb banana'],
    defaultUnit: '2 slices toast',
    ingredients: [
      { baseKey: 'bread_wheat', grams: 60 },
      { baseKey: 'peanut_butter', grams: 24 },
      { baseKey: 'banana', grams: 90 },
    ],
  },
  {
    slug: 'chicken-kathi-roll',
    name: 'Home-Style Chicken Wheat Wrap',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['chicken wrap', 'chicken roll', 'chicken frankie'],
    defaultUnit: '1 wrap',
    ingredients: [
      { baseKey: 'wheat_flour', grams: 45 },
      { baseKey: 'water', grams: 18 },
      { baseKey: 'chicken_cooked', grams: 90 },
      { baseKey: 'cheddar', grams: 12 },
      { baseKey: 'mayo', grams: 8 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'oil_veg', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'tomato-basil-pasta',
    name: 'Home-Style Tomato Olive Oil Pasta',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['tomato pasta', 'red sauce pasta', 'arrabbiata'],
    defaultUnit: '1 bowl (260g)',
    ingredients: [
      { baseKey: 'pasta_cooked', grams: 180 },
      { baseKey: 'tomato', grams: 65 },
      { baseKey: 'onion', grams: 15 },
      { baseKey: 'oil_olive', grams: 7, isOil: true },
    ],
  },
  {
    slug: 'chicken-pasta-home',
    name: 'High-Protein Chicken Pasta',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['chicken pasta', 'creamy chicken pasta'],
    defaultUnit: '1 bowl (290g)',
    ingredients: [
      { baseKey: 'pasta_cooked', grams: 165 },
      { baseKey: 'chicken_cooked', grams: 95 },
      { baseKey: 'tomato', grams: 30 },
      { baseKey: 'oil_olive', grams: 6, isOil: true },
    ],
  },
  {
    slug: 'spinach-cheddar-pasta',
    name: 'Spinach & Cheese Baked Pasta',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['spinach pasta', 'cheese pasta'],
    defaultUnit: '1 bowl (250g)',
    ingredients: [
      { baseKey: 'pasta_cooked', grams: 170 },
      { baseKey: 'spinach_cooked', grams: 50 },
      { baseKey: 'cheddar', grams: 25 },
      { baseKey: 'oil_olive', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'salmon-quinoa-bowl',
    name: 'Salmon Quinoa & Spinach Power Bowl',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['salmon bowl', 'quinoa salmon'],
    defaultUnit: '1 bowl (320g)',
    ingredients: [
      { baseKey: 'salmon', grams: 120 },
      { baseKey: 'quinoa_cooked', grams: 140 },
      { baseKey: 'spinach_cooked', grams: 50 },
      { baseKey: 'oil_olive', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'burrito-bean-rice-bowl',
    name: 'Kidney Bean & Rice Home Burrito Bowl',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['burrito bowl', 'rajma rice bowl'],
    defaultUnit: '1 bowl (310g)',
    ingredients: [
      { baseKey: 'rice_white_cooked', grams: 160 },
      { baseKey: 'rajma_cooked', grams: 100 },
      { baseKey: 'tomato', grams: 35 },
      { baseKey: 'cheddar', grams: 15 },
    ],
  },
  {
    slug: 'greek-yogurt-apple-bowl',
    name: 'Greek Yogurt Apple Almond Bowl',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['yogurt bowl', 'protein yogurt bowl'],
    defaultUnit: '1 bowl (310g)',
    ingredients: [
      { baseKey: 'yogurt_greek', grams: 200 },
      { baseKey: 'apple', grams: 95 },
      { baseKey: 'almonds', grams: 14 },
      { baseKey: 'honey', grams: 7 },
    ],
  },
  {
    slug: 'chickpea-cucumber-salad',
    name: 'Kabul Chana Cucumber Salad (No Mayo)',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['chickpea salad', 'chana salad'],
    defaultUnit: '1 bowl (220g)',
    ingredients: [
      { baseKey: 'chickpeas_cooked', grams: 120 },
      { baseKey: 'cucumber_raw', grams: 60 },
      { baseKey: 'tomato', grams: 35 },
      { baseKey: 'oil_olive', grams: 5, isOil: true },
    ],
  },
  {
    slug: 'paneer-salad-bowl',
    name: 'High-Protein Paneer Cucumber Salad',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['paneer salad'],
    defaultUnit: '1 bowl (200g)',
    ingredients: [
      { baseKey: 'paneer_cheese', grams: 90 },
      { baseKey: 'cucumber_raw', grams: 65 },
      { baseKey: 'tomato', grams: 40 },
      { baseKey: 'oil_olive', grams: 4, isOil: true },
    ],
  },
  {
    slug: 'beef-rice-power-bowl',
    name: 'Lean Ground Beef & Rice Bowl',
    category: 'Sandwiches, Pasta & Bowls',
    aliases: ['beef rice bowl', 'ground beef bowl'],
    defaultUnit: '1 bowl (320g)',
    ingredients: [
      { baseKey: 'beef_ground', grams: 120 },
      { baseKey: 'rice_white_cooked', grams: 170 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'oil_olive', grams: 4, isOil: true },
    ],
  },

  // 8. Smoothies, Snacks, Raita & Beverages (15)
  {
    slug: 'banana-whey-shake',
    name: 'Banana Whey Protein Smoothie',
    category: 'Smoothies & Drinks',
    aliases: ['protein shake', 'banana shake', 'whey shake'],
    defaultUnit: '1 glass (360ml)',
    ingredients: [
      { baseKey: 'milk_whole', grams: 240 },
      { baseKey: 'banana', grams: 100 },
      { baseKey: 'whey', grams: 30 },
    ],
  },
  {
    slug: 'pb-banana-mass-smoothie',
    name: 'Peanut Butter Banana Oats Smoothie',
    category: 'Smoothies & Drinks',
    aliases: ['peanut butter smoothie', 'mass gainer smoothie', 'oats smoothie'],
    defaultUnit: '1 glass (410ml)',
    ingredients: [
      { baseKey: 'milk_whole', grams: 250 },
      { baseKey: 'water', grams: 30 },
      { baseKey: 'banana', grams: 110 },
      { baseKey: 'oats_dry', grams: 30 },
      { baseKey: 'peanut_butter', grams: 20 },
    ],
  },
  {
    slug: 'mango-lassi-home',
    name: 'Home-Style Mango Lassi',
    category: 'Smoothies & Drinks',
    aliases: ['mango lassi', 'mango yogurt drink'],
    defaultUnit: '1 glass (300ml)',
    ingredients: [
      { baseKey: 'yogurt_whole', grams: 160 },
      { baseKey: 'mango', grams: 100 },
      { baseKey: 'milk_whole', grams: 40 },
      { baseKey: 'honey', grams: 8 },
    ],
  },
  {
    slug: 'sweet-lassi-punjabi',
    name: 'Sweet Punjabi Lassi (Plain Curd Drink)',
    category: 'Smoothies & Drinks',
    aliases: ['lassi', 'sweet lassi', 'dahi lassi'],
    defaultUnit: '1 glass (260ml)',
    ingredients: [
      { baseKey: 'yogurt_whole', grams: 180 },
      { baseKey: 'milk_whole', grams: 60 },
      { baseKey: 'sugar', grams: 15 },
    ],
  },
  {
    slug: 'chaas-majjiga',
    name: 'Spiced Buttermilk (Chaas / Majjiga)',
    category: 'Smoothies & Drinks',
    aliases: ['chaas', 'majjiga', 'buttermilk', 'neer mor'],
    defaultUnit: '1 glass (250ml)',
    ingredients: [{ baseKey: 'yogurt_whole', grams: 75 }],
  },
  {
    slug: 'cucumber-raita',
    name: 'Kheera Raita / Cucumber Curd Dip',
    category: 'Smoothies & Drinks',
    aliases: ['raita', 'cucumber raita', 'kheera raita', 'perugu pachadi'],
    defaultUnit: '1 katori (150g)',
    ingredients: [
      { baseKey: 'yogurt_whole', grams: 110 },
      { baseKey: 'cucumber_raw', grams: 40 },
    ],
  },
  {
    slug: 'boondi-onion-raita',
    name: 'Onion Tomato Home Raita',
    category: 'Smoothies & Drinks',
    aliases: ['onion raita', 'biryani raita', 'perugu chutney'],
    defaultUnit: '1 katori (140g)',
    ingredients: [
      { baseKey: 'yogurt_whole', grams: 110 },
      { baseKey: 'onion', grams: 20 },
      { baseKey: 'tomato', grams: 10 },
    ],
  },
  {
    slug: 'curd-plain-serving',
    name: 'Plain Home Curd / Dahi (Perugu)',
    category: 'Smoothies & Drinks',
    aliases: ['curd', 'dahi', 'perugu', 'plain yogurt', 'thayir', '1 cup curd'],
    defaultUnit: '1 cup (200g)',
    extraServings: [{ name: '1 katori curd', grams: 150 }],
    ingredients: [{ baseKey: 'yogurt_whole', grams: 200 }],
  },
  {
    slug: 'badam-milk-home',
    name: 'Warm Almond Milk (Badam Doodh)',
    category: 'Smoothies & Drinks',
    aliases: ['badam milk', 'almond milk indian', 'badam paalu'],
    defaultUnit: '1 cup (250ml)',
    ingredients: [
      { baseKey: 'milk_whole', grams: 230 },
      { baseKey: 'almonds', grams: 14 },
      { baseKey: 'sugar', grams: 8 },
    ],
  },
  {
    slug: 'banana-milkshake',
    name: 'Classic Banana Milkshake',
    category: 'Smoothies & Drinks',
    aliases: ['banana milkshake', 'kela shake'],
    defaultUnit: '1 glass (340ml)',
    ingredients: [
      { baseKey: 'milk_whole', grams: 230 },
      { baseKey: 'banana', grams: 110 },
      { baseKey: 'honey', grams: 7 },
    ],
  },
  {
    slug: 'apple-peanut-butter-snack',
    name: 'Sliced Apple With Peanut Butter',
    category: 'Smoothies & Drinks',
    aliases: ['apple peanut butter', 'fruit snack'],
    defaultUnit: '1 serving (170g)',
    ingredients: [
      { baseKey: 'apple', grams: 150 },
      { baseKey: 'peanut_butter', grams: 20 },
    ],
  },
  {
    slug: 'sprouted-moong-chaat',
    name: 'Boiled Moong Salad / Chaat',
    category: 'Smoothies & Drinks',
    aliases: ['moong chaat', 'pesalu', 'protein chaat'],
    defaultUnit: '1 bowl (150g)',
    ingredients: [
      { baseKey: 'mung_cooked', grams: 100 },
      { baseKey: 'onion', grams: 25 },
      { baseKey: 'tomato', grams: 25 },
    ],
  },
  {
    slug: 'almond-banana-greek-snack',
    name: 'Greek Yogurt Banana & Almonds',
    category: 'Smoothies & Drinks',
    aliases: ['yogurt banana almonds'],
    defaultUnit: '1 bowl (230g)',
    ingredients: [
      { baseKey: 'yogurt_greek', grams: 150 },
      { baseKey: 'banana', grams: 65 },
      { baseKey: 'almonds', grams: 14 },
    ],
  },
  {
    slug: 'milk-honey-bedtime',
    name: 'Warm Milk With Honey',
    category: 'Smoothies & Drinks',
    aliases: ['warm milk', 'paalu', 'doodh honey'],
    defaultUnit: '1 cup (245ml)',
    ingredients: [
      { baseKey: 'milk_whole', grams: 240 },
      { baseKey: 'honey', grams: 7 },
    ],
  },
  {
    slug: 'tofu-spinach-protein-smoothie',
    name: 'Green Banana Whey & Spinach Smoothie',
    category: 'Smoothies & Drinks',
    aliases: ['green smoothie', 'spinach smoothie'],
    defaultUnit: '1 glass (350ml)',
    ingredients: [
      { baseKey: 'milk_whole', grams: 220 },
      { baseKey: 'banana', grams: 90 },
      { baseKey: 'spinach_cooked', grams: 30 },
      { baseKey: 'whey', grams: 25 },
    ],
  },
];

function deterministicTemplateUuid(index: number): string {
  return `22000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`;
}

function inferBaseDishDiet(ingredients: IngredientSpec[]): {
  diet_type: GlobalDishDiet;
  halal_ok: boolean;
  kosher_ok: boolean;
  allergens: string[];
} {
  const keys = new Set(ingredients.map((i) => i.baseKey));
  const hasMeatFish =
    keys.has('chicken_cooked') ||
    keys.has('chicken_thigh') ||
    keys.has('salmon') ||
    keys.has('tuna') ||
    keys.has('shrimp') ||
    keys.has('beef_ground') ||
    keys.has('beef_steak') ||
    keys.has('pork_loin') ||
    keys.has('turkey_breast') ||
    keys.has('cod_cooked');
  const hasPork = keys.has('pork_loin');
  const hasShellfish = keys.has('shrimp');
  const hasMeatOnly =
    keys.has('chicken_cooked') ||
    keys.has('chicken_thigh') ||
    keys.has('beef_ground') ||
    keys.has('beef_steak') ||
    keys.has('pork_loin') ||
    keys.has('turkey_breast');
  const hasEgg = keys.has('egg_raw') || keys.has('egg_white');
  const hasDairy =
    keys.has('ghee') ||
    keys.has('butter') ||
    keys.has('yogurt_whole') ||
    keys.has('yogurt_greek') ||
    keys.has('paneer_cheese') ||
    keys.has('milk_whole') ||
    keys.has('whey') ||
    keys.has('cheddar') ||
    keys.has('heavy_cream') ||
    keys.has('mozzarella') ||
    keys.has('parmesan');

  const allergens = new Set<string>();
  if (hasDairy) allergens.add('dairy');
  if (hasEgg) allergens.add('eggs');
  if (keys.has('peanut_butter')) allergens.add('peanuts');
  if (keys.has('almonds')) allergens.add('tree_nuts');
  if (
    keys.has('wheat_flour') ||
    keys.has('all_purpose_flour') ||
    keys.has('semolina') ||
    keys.has('bread_wheat') ||
    keys.has('bread_white') ||
    keys.has('pasta_cooked') ||
    keys.has('couscous_cooked') ||
    keys.has('bulgur_cooked') ||
    keys.has('pita_bread') ||
    keys.has('french_bread') ||
    keys.has('tortilla_flour') ||
    keys.has('egg_noodles_cooked')
  ) {
    allergens.add('gluten');
  }
  if (keys.has('tofu') || keys.has('soy_sauce') || keys.has('edamame') || keys.has('miso')) {
    allergens.add('soy');
  }
  if (keys.has('salmon') || keys.has('tuna') || keys.has('cod_cooked')) allergens.add('fish');
  if (keys.has('shrimp')) allergens.add('shellfish');
  if (keys.has('tahini') || keys.has('sesame_oil')) allergens.add('sesame');

  const diet_type: GlobalDishDiet = hasMeatFish
    ? 'non_veg'
    : hasEgg
      ? 'eggetarian'
      : hasDairy || keys.has('honey')
        ? 'veg'
        : 'vegan';

  return {
    diet_type,
    halal_ok: !hasPork,
    kosher_ok: !hasPork && !hasShellfish && !(hasMeatOnly && hasDairy),
    allergens: Array.from(allergens),
  };
}

function inferBaseDishCuisinesAndSlots(bp: DishBlueprint): {
  cuisines: string[];
  meal_slots: GlobalDishMealSlot[];
} {
  const txt = `${bp.name} ${bp.category} ${bp.aliases.join(' ')}`.toLowerCase();
  const cuisines = new Set<string>();
  if (
    /roti|phulka|chapati|dal|rajma|chana|paneer|idli|dosa|biryani|poha|upma|sambar|paratha|khichdi|curd|dahi|pappu|perugu|bhindi|aloo|baingan|halwa|lassi|chaas|chawal|uttapam/i.test(
      txt,
    )
  ) {
    cuisines.add('south_asian');
    if (/idli|dosa|sambar|uttapam|upma|pappu|perugu|curd rice/i.test(txt)) {
      cuisines.add('andhra');
      cuisines.add('tamil');
      cuisines.add('karnataka');
    } else if (/roti|paratha|rajma|paneer|dal|chole|aloo|lassi/i.test(txt)) {
      cuisines.add('north_indian');
    }
  } else {
    cuisines.add('western');
    cuisines.add('american');
  }

  const slots = new Set<GlobalDishMealSlot>();
  if (/breakfast|egg|omelette|oats|idli|dosa|poha|upma|toast|pancake|smoothie/i.test(txt)) {
    slots.add('breakfast');
  }
  if (/smoothie|milk|lassi|chaas|bowl|salad|sandwich/i.test(txt)) {
    slots.add('snack');
  }
  if (!/smoothie/i.test(txt) && !/lassi|chaas|warm milk/i.test(txt)) {
    slots.add('lunch');
    slots.add('dinner');
  }
  if (slots.size === 0) slots.add('lunch');

  return { cuisines: Array.from(cuisines), meal_slots: Array.from(slots) };
}

export function runBuildDishTemplates(
  foodsPath: string = path.resolve('data/foods.usda.json'),
  outPath: string = path.resolve('data/dishes.templates.json'),
) {
  const foods = JSON.parse(fs.readFileSync(foodsPath, 'utf8')) as ImportedUsdaFood[];
  const byFdc = new Map<number, ImportedUsdaFood>(foods.map((f) => [f.fdc_id, f]));

  // Verify egg_white or resolve by name dynamically if FDC ID differs
  const eggWhiteFallback = foods.find((f) => /^Egg, white, raw, fresh$/i.test(f.name));
  if (eggWhiteFallback) {
    BASE_FDC_MAP.egg_white = eggWhiteFallback.fdc_id;
  }

  type UnifiedBlueprint = DishBlueprint &
    Partial<
      Omit<
        (typeof GLOBAL_NEW_DISH_BLUEPRINTS)[number],
        'slug' | 'name' | 'category' | 'aliases' | 'defaultUnit' | 'extraServings' | 'ingredients'
      >
    >;
  const merged = [...DISH_BLUEPRINTS, ...GLOBAL_NEW_DISH_BLUEPRINTS, ...INDIAN_400_DISH_BLUEPRINTS];
  const seenSlugs = new Set<string>();
  const allBlueprints: UnifiedBlueprint[] = merged.filter((b) => {
    if (seenSlugs.has(b.slug)) return false;
    seenSlugs.add(b.slug);
    return true;
  });

  const templates: DishTemplate[] = allBlueprints.map((bp, idx) => {
    const resolvedIngredients: DishTemplateIngredient[] = bp.ingredients.map((spec) => {
      const fdcId = BASE_FDC_MAP[spec.baseKey];
      const food = fdcId ? byFdc.get(fdcId) : undefined;
      if (!food) {
        throw new Error(
          `Missing USDA base ingredient "${spec.baseKey}" (${fdcId}) for "${bp.slug}"`,
        );
      }
      return {
        foodId: food.id,
        fdcId: food.fdc_id,
        name: food.name,
        grams: spec.grams,
        ...(spec.isOil ? { isOil: true } : {}),
      };
    });

    const yieldFactor = (bp as { yieldFactor?: number }).yieldFactor ?? 1;
    const totalGrams =
      Math.round(resolvedIngredients.reduce((acc, ing) => acc + ing.grams, 0) * yieldFactor * 10) /
      10;
    const oilIng = resolvedIngredients.find((ing) => ing.isOil);
    const defaultPortionGrams = bp.defaultUnit === '120g serving' ? 120 : totalGrams;
    const inferredDiet = inferBaseDishDiet(bp.ingredients);
    const inferredMeta = inferBaseDishCuisinesAndSlots(bp);

    return {
      id: deterministicTemplateUuid(idx),
      name: bp.name,
      category: bp.category,
      cuisines: bp.cuisines ?? inferredMeta.cuisines,
      diet_type: bp.diet_type ?? inferredDiet.diet_type,
      halal_ok: bp.halal_ok ?? inferredDiet.halal_ok,
      kosher_ok: bp.kosher_ok ?? inferredDiet.kosher_ok,
      allergens: bp.allergens ?? inferredDiet.allergens,
      meal_slots: bp.meal_slots ?? inferredMeta.meal_slots,
      aliases: bp.aliases,
      cooking_state: 'cooked',
      default_portion_grams: defaultPortionGrams,
      default_unit: bp.defaultUnit,
      servings: [
        { name: bp.defaultUnit, grams: defaultPortionGrams },
        ...(bp.extraServings ?? []),
        { name: '100g portion', grams: 100 },
      ],
      assumed_oil_grams: oilIng?.grams ?? 0,
      yield_factor: yieldFactor,
      oil_food_id: oilIng?.foodId ?? null,
      oil_name: oilIng?.name ?? null,
      ingredients: resolvedIngredients,
      trust_level: 'recipe',
      needs_dietitian_review: true,
      source: 'dish_template',
    };
  });

  fs.writeFileSync(outPath, JSON.stringify(templates, null, 2), 'utf8');
  console.log(`✅ Built ${templates.length} global + regional USDA dish templates -> ${outPath}`);
  return templates;
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('build-dish-templates.ts')
) {
  runBuildDishTemplates();
}

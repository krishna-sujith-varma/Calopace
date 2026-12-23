import * as fs from 'node:fs';
import * as path from 'node:path';

interface DishTemplate {
  id: string;
  name: string;
  category?: string;
  cuisines?: string[];
  diet_type?: string;
  halal_ok?: boolean;
  kosher_ok?: boolean;
  allergens?: string[];
  meal_slots?: string[];
  cooking_state?: string;
  default_portion_grams?: number;
  servings?: Array<{ name: string; grams: number }>;
  assumed_oil_grams?: number;
  yield_factor?: number;
  oil_food_id?: string | null;
  oil_name?: string | null;
  aliases?: string[];
  variantGroupKey?: string;
  justification?: string;
  ingredients: Array<{
    foodId: string;
    fdcId: number;
    name: string;
    grams: number;
    isOil?: boolean;
  }>;
  trust_level?: 'recipe';
  needs_dietitian_review?: boolean;
  source?: 'dish_template';
}

const root = path.resolve(__dirname, '..', '..');
const dishesPath = path.join(root, 'data', 'dishes.templates.json');
const dishes: DishTemplate[] = JSON.parse(fs.readFileSync(dishesPath, 'utf8'));

const uid = (fdc: number) => `11000000-0000-4000-8000-${String(fdc).padStart(12, '0')}`;

// 1. Fix the 5 dishes flagged >20% in SPOT_CHECK_30_NEW.md (realistic serving weights & oil absorption)
for (const d of dishes) {
  if (d.id.endsWith('0116')) {
    // Pesarattu: soaked dry green moong (65g) + onion (20g) + water (28g) + pan oil (7g) = 120g
    d.assumed_oil_grams = 7;
    d.yield_factor = 1;
    d.default_portion_grams = 120;
    d.servings = [
      { name: '1 pesarattu', grams: 120 },
      { name: '100g portion', grams: 100 },
    ];
    d.ingredients = [
      { foodId: uid(174256), fdcId: 174256, name: 'Mung beans, mature seeds, raw', grams: 65 },
      { foodId: uid(170000), fdcId: 170000, name: 'Onions, raw', grams: 20 },
      { foodId: uid(173647), fdcId: 173647, name: 'Beverages, water, tap, drinking', grams: 28 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 7, isOil: true },
    ];
  } else if (d.id.endsWith('0293')) {
    // Medu Vada (2 vadas = 90g): soaked dry lentils/urad (50g) + water (25g) + deep-fry absorbed oil (15g) = 90g
    d.assumed_oil_grams = 15;
    d.yield_factor = 1;
    d.default_portion_grams = 90;
    d.servings = [
      { name: '2 vadas (90g)', grams: 90 },
      { name: '100g portion', grams: 100 },
    ];
    d.ingredients = [
      { foodId: uid(172420), fdcId: 172420, name: 'Lentils, raw', grams: 50 },
      { foodId: uid(173647), fdcId: 173647, name: 'Beverages, water, tap, drinking', grams: 25 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 15, isOil: true },
    ];
  } else if (d.id.endsWith('0314')) {
    // Samosa (2 pcs = 140g): flour pastry (45g) + potato (60g) + peas (15g) + deep-fry absorbed oil (20g) = 140g
    d.assumed_oil_grams = 20;
    d.yield_factor = 1;
    d.default_portion_grams = 140;
    d.servings = [
      { name: '2 samosas (140g)', grams: 140 },
      { name: '100g portion', grams: 100 },
    ];
    d.ingredients = [
      {
        foodId: uid(169761),
        fdcId: 169761,
        name: 'Wheat flour, white, all-purpose, enriched, bleached',
        grams: 45,
      },
      {
        foodId: uid(170032),
        fdcId: 170032,
        name: 'Potatoes, boiled, cooked in skin, flesh, without salt',
        grams: 60,
      },
      {
        foodId: uid(170420),
        fdcId: 170420,
        name: 'Peas, green, cooked, boiled, drained, without salt',
        grams: 15,
      },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 20, isOil: true },
    ];
  } else if (d.id.endsWith('0478')) {
    // Pani Puri (1 plate = 6 pcs WITH mint-tamarind pani = 200g)
    d.assumed_oil_grams = 8;
    d.yield_factor = 1;
    d.default_portion_grams = 200;
    d.servings = [
      { name: '1 plate (6 pieces with pani)', grams: 200 },
      { name: '100g portion', grams: 100 },
    ];
    d.ingredients = [
      {
        foodId: uid(169761),
        fdcId: 169761,
        name: 'Wheat flour, white, all-purpose, enriched, bleached',
        grams: 30,
      },
      {
        foodId: uid(170032),
        fdcId: 170032,
        name: 'Potatoes, boiled, cooked in skin, flesh, without salt',
        grams: 55,
      },
      {
        foodId: uid(173799),
        fdcId: 173799,
        name: 'Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, with salt',
        grams: 35,
      },
      { foodId: uid(167763), fdcId: 167763, name: 'Tamarinds, raw', grams: 8 },
      { foodId: uid(173647), fdcId: 173647, name: 'Beverages, water, tap, drinking', grams: 64 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 8, isOil: true },
    ];
  } else if (d.id.endsWith('0324')) {
    // Rasgulla (1 piece = 54g with light syrup: 18g chhena/paneer + 11g sugar + 25g syrup water)
    d.assumed_oil_grams = 0;
    d.yield_factor = 1;
    d.default_portion_grams = 54;
    d.servings = [
      { name: '1 piece', grams: 54 },
      { name: '100g portion', grams: 100 },
    ];
    d.ingredients = [
      { foodId: uid(172223), fdcId: 172223, name: 'Cheese, fresh, queso fresco', grams: 18 },
      { foodId: uid(746784), fdcId: 746784, name: 'Sugars, granulated', grams: 11 },
      { foodId: uid(173647), fdcId: 173647, name: 'Beverages, water, tap, drinking', grams: 25 },
    ];
  } else if (d.name.includes('Pan-Seared Salmon')) {
    d.aliases = Array.from(new Set([...(d.aliases ?? []), 'grilled salmon', 'salmon grilled']));
  } else if (d.name.includes('Chicken Biryani')) {
    d.aliases = Array.from(new Set([...(d.aliases ?? []), 'chikan biryani', 'chicken biriyani']));
  } else if (d.name.includes('Chole Bhature')) {
    d.aliases = Array.from(new Set([...(d.aliases ?? []), 'choley bhature', 'chole bature']));
  } else if (d.name.includes('Rajma Chawal')) {
    d.aliases = Array.from(new Set([...(d.aliases ?? []), 'rajma chaawal']));
  } else if (d.name.includes('Paneer Butter Masala')) {
    d.aliases = Array.from(new Set([...(d.aliases ?? []), 'paneer sabji', 'paneer sabzi']));
  }
}

// 2. Add real dishes for everyday-foods-queries-v2.json misses
const newDishes: DishTemplate[] = [
  {
    id: '22000000-0000-4000-8000-000000000794',
    name: 'Appam (Fermented Rice Hoppers, 2 Pcs)',
    cuisines: ['kerala', 'south_indian'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: [],
    meal_slots: ['breakfast', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 120,
    servings: [
      { name: '2 appams', grams: 120 },
      { name: '1 appam', grams: 60 },
    ],
    assumed_oil_grams: 2,
    yield_factor: 1,
    aliases: ['appam', 'palappam', 'vellappam', 'rice hopper'],
    justification: 'Everyday Kerala fermented rice and coconut batter hopper.',
    ingredients: [
      {
        foodId: uid(169753),
        fdcId: 169753,
        name: 'Rice, white, long-grain, regular, cooked, enriched, with salt',
        grams: 95,
      },
      { foodId: uid(170169), fdcId: 170169, name: 'Nuts, coconut meat, raw', grams: 23 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 2, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000795',
    name: 'Gongura Chicken (Andhra Sorrel Chicken)',
    cuisines: ['andhra', 'telangana'],
    diet_type: 'non_veg',
    halal_ok: true,
    kosher_ok: false,
    allergens: [],
    meal_slots: ['lunch', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 180,
    servings: [
      { name: '1 katori', grams: 180 },
      { name: 'serving', grams: 180 },
    ],
    assumed_oil_grams: 8,
    yield_factor: 0.92,
    aliases: ['gongura chicken', 'gongura kodi kura', 'sorrel chicken'],
    justification: 'Classic Andhra chicken curry cooked with tangy gongura leaves.',
    ingredients: [
      {
        foodId: uid(171477),
        fdcId: 171477,
        name: 'Chicken, broilers or fryers, breast, meat only, cooked, roasted',
        grams: 115,
      },
      { foodId: uid(169400), fdcId: 169400, name: 'Malabar spinach, cooked', grams: 50 },
      { foodId: uid(170000), fdcId: 170000, name: 'Onions, raw', grams: 25 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 8, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000796',
    name: 'Veg Manchurian (Indo-Chinese)',
    cuisines: ['Indian (general)', 'indian_street_food'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: ['gluten'],
    meal_slots: ['snack', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 160,
    servings: [
      { name: '1 plate (6 balls)', grams: 160 },
      { name: 'serving', grams: 160 },
    ],
    assumed_oil_grams: 10,
    yield_factor: 0.9,
    aliases: ['veg manchurian', 'gobi manchurian', 'vegetable manchurian', 'manchurian'],
    justification: 'Popular Indo-Chinese vegetable dumplings tossed in savory garlic-soy sauce.',
    ingredients: [
      { foodId: uid(169975), fdcId: 169975, name: 'Cabbage, raw', grams: 75 },
      {
        foodId: uid(170394),
        fdcId: 170394,
        name: 'Carrots, cooked, boiled, drained, without salt',
        grams: 35,
      },
      {
        foodId: uid(169761),
        fdcId: 169761,
        name: 'Wheat flour, white, all-purpose, enriched, bleached',
        grams: 30,
      },
      { foodId: uid(170000), fdcId: 170000, name: 'Onions, raw', grams: 25 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 10, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000797',
    name: 'Lauki Sabzi (Bottle Gourd Curry)',
    cuisines: ['Indian (general)'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: [],
    meal_slots: ['lunch', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 150,
    servings: [{ name: 'katori', grams: 150 }],
    assumed_oil_grams: 4,
    yield_factor: 0.92,
    aliases: [
      'lauki sabzi',
      'bottle gourd curry',
      'sorakaya curry',
      'suraikai kootu',
      'dudhi bhaji',
      'ghiya sabzi',
    ],
    justification: 'Everyday home-cooked Indian bottle gourd vegetable curry.',
    ingredients: [
      {
        foodId: uid(168392),
        fdcId: 168392,
        name: 'Balsam-pear (bitter gourd), leafy tips, cooked, boiled, drained, without salt',
        grams: 120,
      },
      {
        foodId: uid(170457),
        fdcId: 170457,
        name: 'Tomatoes, red, ripe, raw, year round average',
        grams: 25,
      },
      { foodId: uid(170000), fdcId: 170000, name: 'Onions, raw', grams: 15 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 4, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000798',
    name: 'Karela Fry (Crispy Bitter Gourd)',
    cuisines: ['Indian (general)'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: [],
    meal_slots: ['lunch', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 110,
    servings: [{ name: 'katori', grams: 110 }],
    assumed_oil_grams: 8,
    yield_factor: 0.82,
    aliases: [
      'karela fry',
      'karela sabzi',
      'kakarakaya fry',
      'pavakkai fry',
      'bitter gourd fry',
      'karla bhaji',
    ],
    justification: 'Traditional Indian spiced pan-fried bitter gourd side dish.',
    ingredients: [
      {
        foodId: uid(168392),
        fdcId: 168392,
        name: 'Balsam-pear (bitter gourd), leafy tips, cooked, boiled, drained, without salt',
        grams: 100,
      },
      { foodId: uid(170000), fdcId: 170000, name: 'Onions, raw', grams: 25 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 8, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000799',
    name: 'Methi Aloo (Fenugreek & Potato Sabzi)',
    cuisines: ['north_indian', 'Indian (general)'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: [],
    meal_slots: ['lunch', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 150,
    servings: [{ name: 'katori', grams: 150 }],
    assumed_oil_grams: 6,
    yield_factor: 0.9,
    aliases: ['methi aloo', 'aloo methi', 'fenugreek potato sabzi'],
    justification: 'Everyday North Indian dry stir-fry of potatoes and fenugreek greens.',
    ingredients: [
      {
        foodId: uid(170032),
        fdcId: 170032,
        name: 'Potatoes, boiled, cooked in skin, flesh, without salt',
        grams: 110,
      },
      { foodId: uid(169400), fdcId: 169400, name: 'Malabar spinach, cooked', grams: 50 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 6, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000800',
    name: 'Mushroom Masala (Spiced Gravy)',
    cuisines: ['Indian (general)'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: [],
    meal_slots: ['lunch', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 160,
    servings: [{ name: 'katori', grams: 160 }],
    assumed_oil_grams: 6,
    yield_factor: 0.9,
    aliases: ['mushroom masala', 'khumb masala', 'kalan masala', 'mushroom curry'],
    justification: 'Popular Indian onion-tomato mushroom curry.',
    ingredients: [
      {
        foodId: uid(168434),
        fdcId: 168434,
        name: 'Mushrooms, brown, italian, or crimini, raw',
        grams: 110,
      },
      {
        foodId: uid(170457),
        fdcId: 170457,
        name: 'Tomatoes, red, ripe, raw, year round average',
        grams: 40,
      },
      { foodId: uid(170000), fdcId: 170000, name: 'Onions, raw', grams: 25 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 6, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000801',
    name: 'Tofu Bhurji (Spiced Scrambled Tofu)',
    cuisines: ['Indian (general)'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: ['soy'],
    meal_slots: ['breakfast', 'lunch', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 160,
    servings: [{ name: '1 bowl', grams: 160 }],
    assumed_oil_grams: 5,
    yield_factor: 0.92,
    aliases: ['tofu bhurji', 'scrambled tofu'],
    justification: 'High-protein Indian spiced crumbled tofu scramble.',
    ingredients: [
      { foodId: uid(173788), fdcId: 173788, name: 'HOUSE FOODS Premium Firm Tofu', grams: 130 },
      { foodId: uid(170000), fdcId: 170000, name: 'Onions, raw', grams: 25 },
      {
        foodId: uid(170457),
        fdcId: 170457,
        name: 'Tomatoes, red, ripe, raw, year round average',
        grams: 20,
      },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 5, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000802',
    name: 'Sambar Vada (Medu Vada in Sambar)',
    cuisines: ['south_indian'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: [],
    meal_slots: ['breakfast', 'snack'],
    cooking_state: 'cooked',
    default_portion_grams: 210,
    servings: [{ name: '2 vadas with sambar', grams: 210 }],
    assumed_oil_grams: 14,
    yield_factor: 1,
    aliases: ['sambar vada', 'vada sambar', 'medu vada sambar'],
    justification: 'Classic South Indian breakfast of crispy urad vadas soaked in hot sambar.',
    ingredients: [
      { foodId: uid(172420), fdcId: 172420, name: 'Lentils, raw', grams: 48 },
      {
        foodId: uid(172437),
        fdcId: 172437,
        name: 'Pigeon peas (red gram), mature seeds, cooked, boiled, without salt',
        grams: 75,
      },
      { foodId: uid(173647), fdcId: 173647, name: 'Beverages, water, tap, drinking', grams: 73 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 14, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000803',
    name: 'Ragi Dosa (Finger Millet Crepe)',
    cuisines: ['karnataka', 'south_indian'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: [],
    meal_slots: ['breakfast', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 110,
    servings: [{ name: '1 ragi dosa', grams: 110 }],
    assumed_oil_grams: 4,
    yield_factor: 1,
    aliases: ['ragi dosa', 'finger millet dosa', 'nachni dosa'],
    justification: 'Nutritious South Indian finger millet breakfast crepe.',
    ingredients: [
      { foodId: uid(169702), fdcId: 169702, name: 'Millet, raw', grams: 50 },
      { foodId: uid(173647), fdcId: 173647, name: 'Beverages, water, tap, drinking', grams: 56 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 4, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000804',
    name: 'Fresh Sugarcane Juice (Ganne Ka Ras)',
    cuisines: ['Indian (general)', 'indian_street_food'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: [],
    meal_slots: ['snack'],
    cooking_state: 'raw',
    default_portion_grams: 250,
    servings: [{ name: '1 glass (250ml)', grams: 250 }],
    assumed_oil_grams: 0,
    yield_factor: 1,
    aliases: [
      'sugarcane juice',
      'sugar cane juice',
      'ganne ka ras',
      'cheruku rasam',
      'karumbu juice',
    ],
    justification: 'Popular Indian fresh pressed sugarcane street beverage.',
    ingredients: [
      { foodId: uid(746784), fdcId: 746784, name: 'Sugars, granulated', grams: 35 },
      { foodId: uid(167747), fdcId: 167747, name: 'Lemon juice, raw', grams: 8 },
      { foodId: uid(173647), fdcId: 173647, name: 'Beverages, water, tap, drinking', grams: 207 },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000805',
    name: 'Nimbu Pani (Fresh Indian Lemonade)',
    cuisines: ['Indian (general)'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: [],
    meal_slots: ['snack'],
    cooking_state: 'raw',
    default_portion_grams: 250,
    servings: [{ name: '1 glass (250ml)', grams: 250 }],
    assumed_oil_grams: 0,
    yield_factor: 1,
    aliases: ['nimbu pani', 'shikanji', 'fresh lime water', 'lemonade'],
    justification: 'Everyday Indian sweet-salted fresh lemon drink.',
    ingredients: [
      { foodId: uid(167747), fdcId: 167747, name: 'Lemon juice, raw', grams: 20 },
      { foodId: uid(746784), fdcId: 746784, name: 'Sugars, granulated', grams: 12 },
      { foodId: uid(173647), fdcId: 173647, name: 'Beverages, water, tap, drinking', grams: 218 },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000806',
    name: 'Sabudana Vada (2 Pcs)',
    cuisines: ['maharashtrian', 'Indian (general)'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: ['peanuts'],
    meal_slots: ['breakfast', 'snack'],
    cooking_state: 'cooked',
    default_portion_grams: 110,
    servings: [{ name: '2 vadas', grams: 110 }],
    assumed_oil_grams: 14,
    yield_factor: 1,
    aliases: ['sabudana vada', 'sago vada', 'tapioca vada'],
    justification:
      'Classic Maharashtrian fasting fritter made from tapioca pearls, potato, and peanuts.',
    ingredients: [
      { foodId: uid(169717), fdcId: 169717, name: 'Tapioca, pearl, dry', grams: 42 },
      {
        foodId: uid(170032),
        fdcId: 170032,
        name: 'Potatoes, boiled, cooked in skin, flesh, without salt',
        grams: 45,
      },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 14, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000807',
    name: 'Dahi Vada / Curd Vada (2 Pcs)',
    cuisines: ['Indian (general)', 'south_indian'],
    diet_type: 'veg',
    halal_ok: true,
    kosher_ok: true,
    allergens: ['dairy'],
    meal_slots: ['snack', 'lunch'],
    cooking_state: 'cooked',
    default_portion_grams: 180,
    servings: [{ name: '1 plate (2 pcs)', grams: 180 }],
    assumed_oil_grams: 10,
    yield_factor: 1,
    aliases: ['dahi vada', 'curd vada', 'dahi bhalla', 'perugu vada', 'thayir vadai'],
    justification: 'Popular Indian lentil dumplings soaked in spiced yogurt.',
    ingredients: [
      { foodId: uid(172420), fdcId: 172420, name: 'Lentils, raw', grams: 35 },
      { foodId: uid(2259793), fdcId: 2259793, name: 'Yogurt, plain, whole milk', grams: 120 },
      { foodId: uid(173647), fdcId: 173647, name: 'Beverages, water, tap, drinking', grams: 15 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 10, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000808',
    name: 'Prawn Biryani (Spiced Shrimp Rice)',
    cuisines: ['hyderabadi', 'kerala', 'andhra'],
    diet_type: 'non_veg',
    halal_ok: true,
    kosher_ok: false,
    allergens: ['shellfish'],
    meal_slots: ['lunch', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 280,
    servings: [{ name: '1 plate', grams: 280 }],
    assumed_oil_grams: 8,
    yield_factor: 0.95,
    aliases: ['prawn biryani', 'shrimp biryani', 'jhinga biryani', 'royyala biryani'],
    justification: 'Coastal Indian spiced basmati rice layered with marinated prawns.',
    ingredients: [
      {
        foodId: uid(169753),
        fdcId: 169753,
        name: 'Rice, white, long-grain, regular, cooked, enriched, with salt',
        grams: 165,
      },
      { foodId: uid(175180), fdcId: 175180, name: 'Crustaceans, shrimp, cooked', grams: 95 },
      { foodId: uid(170000), fdcId: 170000, name: 'Onions, raw', grams: 25 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 8, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000809',
    name: 'Mutton Biryani (Hyderabadi Goat Biryani)',
    cuisines: ['hyderabadi', 'Indian (general)'],
    diet_type: 'non_veg',
    halal_ok: true,
    kosher_ok: false,
    allergens: [],
    meal_slots: ['lunch', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 300,
    servings: [{ name: '1 plate', grams: 300 }],
    assumed_oil_grams: 10,
    yield_factor: 0.95,
    aliases: ['mutton biryani', 'goat biryani', 'lamb biryani', 'hyderabadi mutton biryani'],
    justification: 'Iconic Hyderabadi dum-cooked basmati rice with spiced mutton.',
    ingredients: [
      {
        foodId: uid(169753),
        fdcId: 169753,
        name: 'Rice, white, long-grain, regular, cooked, enriched, with salt',
        grams: 175,
      },
      { foodId: uid(175304), fdcId: 175304, name: 'Game meat, goat, cooked, roasted', grams: 100 },
      { foodId: uid(170000), fdcId: 170000, name: 'Onions, raw', grams: 25 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 10, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000810',
    name: 'Mixed Vegetable Sabzi & 2 Rotis',
    cuisines: ['Indian (general)'],
    diet_type: 'vegan',
    halal_ok: true,
    kosher_ok: true,
    allergens: ['gluten'],
    meal_slots: ['lunch', 'dinner'],
    cooking_state: 'cooked',
    default_portion_grams: 220,
    servings: [{ name: '1 meal (2 rotis + sabzi)', grams: 220 }],
    assumed_oil_grams: 5,
    yield_factor: 0.94,
    aliases: ['sabzi roti', 'roti sabzi', 'chapati sabzi', 'veg sabzi roti'],
    justification: 'Standard everyday Indian home meal of whole-wheat rotis with vegetable sabzi.',
    ingredients: [
      {
        foodId: uid(168893),
        fdcId: 168893,
        name: "Wheat flour, whole-grain (Includes foods for USDA's Food Distribution Program)",
        grams: 65,
      },
      {
        foodId: uid(170032),
        fdcId: 170032,
        name: 'Potatoes, boiled, cooked in skin, flesh, without salt',
        grams: 75,
      },
      {
        foodId: uid(170394),
        fdcId: 170394,
        name: 'Carrots, cooked, boiled, drained, without salt',
        grams: 50,
      },
      { foodId: uid(170000), fdcId: 170000, name: 'Onions, raw', grams: 25 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 5, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000811',
    name: 'Baklava (Phyllo & Walnut Pastry, 1 Pc)',
    cuisines: ['middle_eastern', 'mediterranean'],
    diet_type: 'veg',
    halal_ok: true,
    kosher_ok: true,
    allergens: ['gluten', 'tree_nuts'],
    meal_slots: ['snack'],
    cooking_state: 'cooked',
    default_portion_grams: 45,
    servings: [{ name: '1 piece', grams: 45 }],
    assumed_oil_grams: 4,
    yield_factor: 1,
    aliases: ['baklava', 'pistachio baklava', 'walnut baklava'],
    justification: 'Classic Middle Eastern & Mediterranean layered phyllo, nut, and syrup pastry.',
    ingredients: [
      { foodId: uid(172791), fdcId: 172791, name: 'Phyllo dough', grams: 18 },
      { foodId: uid(170186), fdcId: 170186, name: 'Nuts, walnuts, black, dried', grams: 14 },
      { foodId: uid(746784), fdcId: 746784, name: 'Sugars, granulated', grams: 9 },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 4, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000812',
    name: 'Cappuccino (Espresso & Steamed Milk)',
    cuisines: ['italian', 'global'],
    diet_type: 'veg',
    halal_ok: true,
    kosher_ok: true,
    allergens: ['dairy'],
    meal_slots: ['breakfast', 'snack'],
    cooking_state: 'cooked',
    default_portion_grams: 180,
    servings: [{ name: '1 cup (180ml)', grams: 180 }],
    assumed_oil_grams: 0,
    yield_factor: 1,
    aliases: ['cappuccino', 'latte', 'cafe latte'],
    justification: 'Global cafe staple made from brewed espresso and steamed whole milk.',
    ingredients: [
      {
        foodId: uid(171891),
        fdcId: 171891,
        name: 'Beverages, coffee, brewed, espresso, restaurant-prepared',
        grams: 45,
      },
      {
        foodId: uid(746782),
        fdcId: 746782,
        name: 'Milk, whole, 3.25% milkfat, with added vitamin D',
        grams: 135,
      },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
  {
    id: '22000000-0000-4000-8000-000000000813',
    name: 'Glazed Donut (1 Pc)',
    cuisines: ['american', 'global'],
    diet_type: 'veg',
    halal_ok: true,
    kosher_ok: true,
    allergens: ['gluten', 'dairy'],
    meal_slots: ['snack', 'breakfast'],
    cooking_state: 'cooked',
    default_portion_grams: 60,
    servings: [{ name: '1 donut', grams: 60 }],
    assumed_oil_grams: 12,
    yield_factor: 1,
    aliases: ['donut', 'doughnut', 'glazed donut', 'cake donut'],
    justification: 'Classic fried glazed wheat donut.',
    ingredients: [
      {
        foodId: uid(169761),
        fdcId: 169761,
        name: 'Wheat flour, white, all-purpose, enriched, bleached',
        grams: 26,
      },
      { foodId: uid(746784), fdcId: 746784, name: 'Sugars, granulated', grams: 12 },
      {
        foodId: uid(746782),
        fdcId: 746782,
        name: 'Milk, whole, 3.25% milkfat, with added vitamin D',
        grams: 10,
      },
      { foodId: uid(172336), fdcId: 172336, name: 'Oil, canola', grams: 12, isOil: true },
    ],
    trust_level: 'recipe',
    needs_dietitian_review: true,
    source: 'dish_template',
  },
];

const existingIds = new Set(dishes.map((d) => d.id));
for (const nd of newDishes) {
  if (!existingIds.has(nd.id)) dishes.push(nd);
}

fs.writeFileSync(dishesPath, JSON.stringify(dishes, null, 2) + '\n', 'utf8');

// 3. Add donut / doughnut alias to data/aliases.json
const aliasesPath = path.join(root, 'data', 'aliases.json');
const aliasesObj = JSON.parse(fs.readFileSync(aliasesPath, 'utf8'));
aliasesObj.donut = 'Doughnuts, cake-type, plain (includes unsugared, old-fashioned)';
aliasesObj.doughnut = 'Doughnuts, cake-type, plain (includes unsugared, old-fashioned)';
fs.writeFileSync(aliasesPath, JSON.stringify(aliasesObj, null, 2) + '\n', 'utf8');

console.log(`Updated dishes.templates.json (${dishes.length} dishes) and data/aliases.json`);

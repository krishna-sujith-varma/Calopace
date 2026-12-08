/**
 * Lists the 300 most common foods and dishes in India and globally, verifies
 * 100% are covered in the searchable verified/recipe catalog (Top 3), and
 * writes docs/EVERYDAY_300.md.
 *
 * Usage: pnpm exec tsx scripts/import/verify-everyday-300.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { searchFoodsStructured } from '../../apps/mobile/src/lib/catalog';

interface Everyday300Item {
  region: 'India' | 'Global';
  bucket: string;
  query: string;
}

const ITEMS_300: Everyday300Item[] = [
  // ---- INDIA (150) ----
  // Breads & Breakfast (25)
  { region: 'India', bucket: 'Breads & Breakfast', query: 'roti' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'phulka' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'chapati' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'tandoori roti' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'aloo paratha' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'gobi paratha' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'paneer paratha' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'methi paratha' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'lachha paratha' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'butter naan' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'garlic naan' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'makki ki roti' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'missi roti' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'ragi roti' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'jolada rotti' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'akki rotti' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'thepla' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'parotta' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'appam' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'idiyappam' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'puttu' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'idli' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'rava idli' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'sambar idli' },
  { region: 'India', bucket: 'Breads & Breakfast', query: 'dosa' },

  // South/West/North Breakfast & Tiffin (25)
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'masala dosa' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'rava dosa' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'ghee roast dosa' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'egg dosa' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'pesarattu' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'uttapam' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'medu vada' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'upma' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'semiya upma' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'poha' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'kande pohe' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'ven pongal' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'dhokla' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'khandvi' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'handvo' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'thalipeeth' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'sabudana khichdi' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'besan chilla' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'moong dal chilla' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'bread omelette' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'egg bhurji' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'puri bhaji' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'chole bhature' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'daliya' },
  { region: 'India', bucket: 'Tiffin & Breakfast', query: 'masala oats' },

  // Dals, Curries & Mains (35)
  { region: 'India', bucket: 'Dals & Curries', query: 'dal tadka' },
  { region: 'India', bucket: 'Dals & Curries', query: 'dal fry' },
  { region: 'India', bucket: 'Dals & Curries', query: 'dal makhani' },
  { region: 'India', bucket: 'Dals & Curries', query: 'moong dal tadka' },
  { region: 'India', bucket: 'Dals & Curries', query: 'masoor dal' },
  { region: 'India', bucket: 'Dals & Curries', query: 'tomato pappu' },
  { region: 'India', bucket: 'Dals & Curries', query: 'palakura pappu' },
  { region: 'India', bucket: 'Dals & Curries', query: 'pesara pappu' },
  { region: 'India', bucket: 'Dals & Curries', query: 'sambar' },
  { region: 'India', bucket: 'Dals & Curries', query: 'rasam' },
  { region: 'India', bucket: 'Dals & Curries', query: 'kadhi' },
  { region: 'India', bucket: 'Dals & Curries', query: 'rajma masala' },
  { region: 'India', bucket: 'Dals & Curries', query: 'chana masala' },
  { region: 'India', bucket: 'Dals & Curries', query: 'palak paneer' },
  { region: 'India', bucket: 'Dals & Curries', query: 'paneer butter masala' },
  { region: 'India', bucket: 'Dals & Curries', query: 'paneer tikka masala' },
  { region: 'India', bucket: 'Dals & Curries', query: 'matar paneer' },
  { region: 'India', bucket: 'Dals & Curries', query: 'shahi paneer' },
  { region: 'India', bucket: 'Dals & Curries', query: 'kadai paneer' },
  { region: 'India', bucket: 'Dals & Curries', query: 'paneer bhurji' },
  { region: 'India', bucket: 'Dals & Curries', query: 'malai kofta' },
  { region: 'India', bucket: 'Dals & Curries', query: 'aloo gobi' },
  { region: 'India', bucket: 'Dals & Curries', query: 'aloo matar' },
  { region: 'India', bucket: 'Dals & Curries', query: 'aloo palak' },
  { region: 'India', bucket: 'Dals & Curries', query: 'bhindi masala' },
  { region: 'India', bucket: 'Dals & Curries', query: 'baingan bharta' },
  { region: 'India', bucket: 'Dals & Curries', query: 'jeera aloo' },
  { region: 'India', bucket: 'Dals & Curries', query: 'dum aloo' },
  { region: 'India', bucket: 'Dals & Curries', query: 'butter chicken' },
  { region: 'India', bucket: 'Dals & Curries', query: 'chicken tikka masala' },
  { region: 'India', bucket: 'Dals & Curries', query: 'tandoori chicken' },
  { region: 'India', bucket: 'Dals & Curries', query: 'chicken chettinad' },
  { region: 'India', bucket: 'Dals & Curries', query: 'egg curry' },
  { region: 'India', bucket: 'Dals & Curries', query: 'fish curry' },
  { region: 'India', bucket: 'Dals & Curries', query: 'fish fry' },

  // Regional Vegetables, Rice & Biryani (30)
  { region: 'India', bucket: 'Rice & Regional', query: 'white rice' },
  { region: 'India', bucket: 'Rice & Regional', query: 'jeera rice' },
  { region: 'India', bucket: 'Rice & Regional', query: 'matar pulao' },
  { region: 'India', bucket: 'Rice & Regional', query: 'khichdi' },
  { region: 'India', bucket: 'Rice & Regional', query: 'curd rice' },
  { region: 'India', bucket: 'Rice & Regional', query: 'lemon rice' },
  { region: 'India', bucket: 'Rice & Regional', query: 'pulihora' },
  { region: 'India', bucket: 'Rice & Regional', query: 'tomato rice' },
  { region: 'India', bucket: 'Rice & Regional', query: 'coconut rice' },
  { region: 'India', bucket: 'Rice & Regional', query: 'bisi bele bath' },
  { region: 'India', bucket: 'Rice & Regional', query: 'vangi bath' },
  { region: 'India', bucket: 'Rice & Regional', query: 'rajma chawal' },
  { region: 'India', bucket: 'Rice & Regional', query: 'hyderabadi biryani' },
  { region: 'India', bucket: 'Rice & Regional', query: 'veg biryani' },
  { region: 'India', bucket: 'Rice & Regional', query: 'egg biryani' },
  { region: 'India', bucket: 'Rice & Regional', query: 'avial' },
  { region: 'India', bucket: 'Rice & Regional', query: 'kadala curry' },
  { region: 'India', bucket: 'Rice & Regional', query: 'cabbage thoran' },
  { region: 'India', bucket: 'Rice & Regional', query: 'machher jhol' },
  { region: 'India', bucket: 'Rice & Regional', query: 'chingri malai curry' },
  { region: 'India', bucket: 'Rice & Regional', query: 'aloo posto' },
  { region: 'India', bucket: 'Rice & Regional', query: 'begun bhaja' },
  { region: 'India', bucket: 'Rice & Regional', query: 'undhiyu' },
  { region: 'India', bucket: 'Rice & Regional', query: 'sarson ka saag' },
  { region: 'India', bucket: 'Rice & Regional', query: 'ragi mudde' },
  { region: 'India', bucket: 'Rice & Regional', query: 'gutti vankaya' },
  { region: 'India', bucket: 'Rice & Regional', query: 'dal baati' },
  { region: 'India', bucket: 'Rice & Regional', query: 'gatte ki sabzi' },
  { region: 'India', bucket: 'Rice & Regional', query: 'varan bhaat' },
  { region: 'India', bucket: 'Rice & Regional', query: 'kodi kura' },

  // Street Food, Sweets, Sides & Drinks (35)
  { region: 'India', bucket: 'Street Food & Snacks', query: 'samosa' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'pakora' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'vada pav' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'pav bhaji' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'bhel puri' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'pani puri' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'dahi puri' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'sev puri' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'aloo tikki' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'samosa chaat' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'misal pav' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'dabeli' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'momos' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'veg chow mein' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'paneer kathi roll' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'maggi noodles' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'roasted chana' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'makhana' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'khakhra' },
  { region: 'India', bucket: 'Street Food & Snacks', query: 'punugulu' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'curd' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'raita' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'coconut chutney' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'chai' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'filter coffee' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'lassi' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'mango lassi' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'chaas' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'badam milk' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'gulab jamun' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'rasgulla' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'jalebi' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'kheer' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'suji halwa' },
  { region: 'India', bucket: 'Sweets & Dairy & Drinks', query: 'gajar halwa' },

  // ---- GLOBAL (150) ----
  // Proteins & Dairy (30)
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'chicken breast' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'chicken thigh' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'egg' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'boiled egg' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'scrambled eggs' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'egg white' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'salmon' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'tuna' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'tilapia' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'cod' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'shrimp' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'ground beef' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'beef steak' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'turkey breast' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'pork loin' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'tofu' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'edamame' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'milk' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'skim milk' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'soy milk' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'greek yogurt' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'yogurt' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'cheddar cheese' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'mozzarella' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'parmesan' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'cottage cheese' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'cream cheese' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'whey protein' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'butter' },
  { region: 'Global', bucket: 'Proteins & Dairy', query: 'ghee' },

  // Grains, Breads & Legumes (25)
  { region: 'Global', bucket: 'Grains & Legumes', query: 'rice' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'brown rice' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'quinoa' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'oats' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'oatmeal' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'couscous' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'bulgur' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'pasta' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'spaghetti' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'whole wheat bread' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'white bread' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'pita bread' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'tortilla' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'bagel' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'chickpeas' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'lentils' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'black beans' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'kidney beans' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'sweet potato' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'potato' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'mashed potatoes' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'cornmeal' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'millet' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'buckwheat' },
  { region: 'Global', bucket: 'Grains & Legumes', query: 'popcorn' },

  // Fruits, Vegetables, Nuts & Fats (35)
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'banana' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'apple' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'orange' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'mango' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'strawberries' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'blueberries' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'grapes' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'watermelon' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'pineapple' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'avocado' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'dates' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'raisins' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'spinach' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'broccoli' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'carrots' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'tomato' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'onion' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'cucumber' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'cauliflower' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'cabbage' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'mushrooms' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'green peas' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'bell pepper' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'zucchini' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'sweet corn' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'almonds' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'walnuts' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'cashews' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'peanut butter' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'tahini' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'olive oil' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'canola oil' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'coconut milk' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'honey' },
  { region: 'Global', bucket: 'Produce, Nuts & Fats', query: 'sugar' },

  // Global Everyday Meals & Drinks (60)
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'omelette' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'pancakes' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'protein pancakes' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'avocado toast' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'avocado egg toast' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'peanut butter toast' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'jam on toast' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'bagel with cream cheese' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'turkey sandwich' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'grilled cheese' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'cheeseburger' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'chicken wrap' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'caesar salad' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'greek salad' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'tuna salad' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'mac and cheese' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'spaghetti bolognese' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'beef bolognese' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'chicken alfredo' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'margherita pizza' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'risotto' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'ratatouille' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'chicken tacos' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'beef tacos' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'chicken burrito' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'burrito bowl' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'chicken quesadilla' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'guacamole' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'chili con carne' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'chicken fried rice' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'egg fried rice' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'kung pao chicken' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'mapo tofu' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'pad thai' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'green curry' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'pho' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'teriyaki chicken' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'salmon bowl' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'sushi roll' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'miso soup' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'bibimbap' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'hummus' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'falafel' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'shawarma' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'shakshuka' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'moussaka' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'paella' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'jollof rice' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'feijoada' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'moqueca' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'black coffee' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'coffee' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'latte' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'green tea' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'black tea' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'orange juice' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'protein shake' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'banana smoothie' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'french fries' },
  { region: 'Global', bucket: 'Global Meals & Drinks', query: 'chocolate' },
];

function main() {
  if (ITEMS_300.length !== 300) {
    throw new Error(`Expected 300 items, got ${ITEMS_300.length}`);
  }
  const rootDir = path.resolve(__dirname, '..', '..');
  const misses: string[] = [];
  const tableRows: string[] = [];

  ITEMS_300.forEach((item, idx) => {
    const res = searchFoodsStructured(item.query);
    const topTrusted = res.items
      .slice(0, 3)
      .find(
        (x) =>
          x.trust_level === 'verified' ||
          x.trust_level === 'recipe' ||
          x.source === 'dish_template' ||
          x.is_verified,
      );
    const ok = Boolean(topTrusted);
    if (!ok) misses.push(`${item.region}:${item.query}`);
    const topName = topTrusted ? (topTrusted.displayName ?? topTrusted.name) : 'MISSING';
    const trust = topTrusted ? (topTrusted.trust_level ?? topTrusted.source) : 'none';
    tableRows.push(
      `| ${idx + 1} | ${item.region} | ${item.bucket} | \`${item.query}\` | ${ok ? 'YES' : 'NO'} | ${topName} (\`${trust}\`) |`,
    );
  });

  const md = [
    '# Everyday 300 — India & Global Food Coverage Verification',
    '',
    `Verified programmatically via \`pnpm exec tsx scripts/import/verify-everyday-300.ts\`: **${300 - misses.length}/300 (${Math.round(((300 - misses.length) / 300) * 1000) / 10}%)** covered in Top 3 with trust level \`verified\` or \`recipe\`.`,
    '',
    '| # | Region | Category | Query | Covered | Top Trusted Match |',
    '|---:|---|---|---|:---:|---|',
    ...tableRows,
    '',
  ].join('\n');

  fs.writeFileSync(path.join(rootDir, 'docs', 'EVERYDAY_300.md'), md, 'utf8');
  console.log(`EVERYDAY_300: ${300 - misses.length}/300 covered; misses=${misses.length}`);
  if (misses.length > 0) {
    console.error('Misses:', misses);
    process.exit(1);
  }
}

main();

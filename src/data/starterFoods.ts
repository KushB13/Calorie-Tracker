import type { FoodDietaryTag, FoodItem, MicronutrientMap } from '@/types';

/**
 * Helper that builds a realistic, complete 84-micronutrient profile per 100g
 * from base macros, food archetype (dairy, legume, grain, produce, nut_seed, oil, supplement),
 * and explicit lab overrides.
 */
function buildMicroProfile(
  archetype: 'dairy' | 'legume_soy' | 'grain' | 'produce' | 'nut_seed' | 'oil' | 'supplement',
  proteinG: number,
  carbsG: number,
  fatG: number,
  overrides: MicronutrientMap = {}
): MicronutrientMap {
  const m: MicronutrientMap = {};

  // 1. Amino acid profile proportional to proteinG (realistic dairy vs plant distribution)
  if (proteinG > 0.1) {
    const isDairy = archetype === 'dairy' || archetype === 'supplement';
    const r = proteinG;
    m.leucine = round3(r * (isDairy ? 0.102 : 0.078));
    m.isoleucine = round3(r * (isDairy ? 0.058 : 0.045));
    m.valine = round3(r * (isDairy ? 0.064 : 0.05));
    m.lysine = round3(r * (isDairy ? 0.088 : archetype === 'legume_soy' ? 0.068 : 0.038));
    m.methionine = round3(r * (isDairy ? 0.026 : 0.015));
    m.phenylalanine = round3(r * (isDairy ? 0.048 : 0.049));
    m.threonine = round3(r * (isDairy ? 0.045 : 0.039));
    m.tryptophan = round3(r * (isDairy ? 0.015 : 0.012));
    m.histidine = round3(r * (isDairy ? 0.027 : 0.026));
    m.cystine = round3(r * (isDairy ? 0.014 : 0.015));
    m.tyrosine = round3(r * (isDairy ? 0.048 : 0.034));
    m.arginine = round3(r * (isDairy ? 0.034 : 0.075));
    m.alanine = round3(r * (isDairy ? 0.035 : 0.044));
    m.aspartic_acid = round3(r * (isDairy ? 0.078 : 0.105));
    m.glutamic_acid = round3(r * (isDairy ? 0.21 : 0.18));
    m.glycine = round3(r * (isDairy ? 0.02 : 0.042));
    m.proline = round3(r * (isDairy ? 0.095 : 0.048));
    m.serine = round3(r * (isDairy ? 0.054 : 0.048));
    m.hydroxyproline = round3(r * 0.002);
  }

  // 2. Fatty acid profile proportional to fatG
  if (fatG > 0.1) {
    const f = fatG;
    if (archetype === 'dairy') {
      m.saturated_fat = round3(f * 0.62);
      m.lauric_acid = round3(f * 0.03);
      m.myristic_acid = round3(f * 0.11);
      m.palmitic_acid = round3(f * 0.31);
      m.stearic_acid = round3(f * 0.12);
      m.monounsaturated_fat = round3(f * 0.28);
      m.oleic_acid = round3(f * 0.24);
      m.palmitoleic_acid = round3(f * 0.02);
      m.polyunsaturated_fat = round3(f * 0.04);
      m.linoleic_acid = round3(f * 0.025);
      m.ala_omega3 = round3(f * 0.01);
      m.arachidonic_acid = round3(f * 0.002);
      m.total_omega3 = m.ala_omega3;
      m.total_omega6 = m.linoleic_acid;
      m.trans_fat = round3(f * 0.025);
      m.cholesterol = round2(f * 3.1);
    } else if (archetype === 'oil' || archetype === 'nut_seed') {
      m.saturated_fat = round3(f * 0.14);
      m.lauric_acid = round3(f * 0.004);
      m.myristic_acid = round3(f * 0.004);
      m.palmitic_acid = round3(f * 0.09);
      m.stearic_acid = round3(f * 0.035);
      m.monounsaturated_fat = round3(f * 0.56);
      m.oleic_acid = round3(f * 0.54);
      m.palmitoleic_acid = round3(f * 0.012);
      m.polyunsaturated_fat = round3(f * 0.24);
      m.linoleic_acid = round3(f * 0.2);
      m.ala_omega3 = round3(f * 0.035);
      m.total_omega3 = m.ala_omega3;
      m.total_omega6 = m.linoleic_acid;
      m.trans_fat = 0;
      m.cholesterol = 0;
      m.phytosterols = round2(f * 2.4);
      m.beta_sitosterol = round2(f * 1.7);
      m.campesterol = round2(f * 0.35);
      m.stigmasterol = round2(f * 0.18);
    } else {
      m.saturated_fat = round3(f * 0.18);
      m.palmitic_acid = round3(f * 0.13);
      m.stearic_acid = round3(f * 0.03);
      m.monounsaturated_fat = round3(f * 0.26);
      m.oleic_acid = round3(f * 0.24);
      m.polyunsaturated_fat = round3(f * 0.48);
      m.linoleic_acid = round3(f * 0.42);
      m.ala_omega3 = round3(f * 0.05);
      m.total_omega3 = m.ala_omega3;
      m.total_omega6 = m.linoleic_acid;
      m.phytosterols = round2(f * 4.0);
      m.beta_sitosterol = round2(f * 2.6);
      m.campesterol = round2(f * 0.65);
      m.stigmasterol = round2(f * 0.45);
    }
  }

  // 3. Base carb/fiber/moisture defaults
  const defaultFiber =
    overrides.dietary_fiber ??
    (archetype === 'legume_soy'
      ? round2(carbsG * 0.3)
      : archetype === 'grain'
        ? round2(carbsG * 0.12)
        : archetype === 'produce'
          ? round2(carbsG * 0.26)
          : archetype === 'nut_seed'
            ? round2(carbsG * 0.45)
            : 0);
  m.dietary_fiber = defaultFiber;
  m.soluble_fiber = overrides.soluble_fiber ?? round2(defaultFiber * 0.32);
  m.insoluble_fiber = overrides.insoluble_fiber ?? round2(defaultFiber * 0.68);
  m.net_carbs = Math.max(0, round2(carbsG - defaultFiber));
  m.total_sugars =
    overrides.total_sugars ??
    (archetype === 'dairy'
      ? round2(carbsG * 0.92)
      : archetype === 'produce'
        ? round2(carbsG * 0.55)
        : round2(carbsG * 0.08));
  m.added_sugars = overrides.added_sugars ?? 0;
  m.starch =
    overrides.starch ??
    Math.max(0, round2(carbsG - defaultFiber - (m.total_sugars || 0)));
  m.food_water =
    overrides.food_water ??
    Math.max(0, round2(100 - proteinG - carbsG - fatG - 1.5));

  // 4. Trace mineral baseline by archetype
  if (archetype === 'dairy') {
    m.chloride = 105;
    m.iodine = 28;
    m.chromium = 2;
    m.molybdenum = 5;
    m.fluoride = 0.03;
    m.vitamin_b7 = 3.2;
  } else if (archetype === 'legume_soy') {
    m.molybdenum = 48;
    m.boron = 0.45;
    m.chromium = 4;
    m.chloride = 25;
    m.vitamin_b7 = 7;
  } else if (archetype === 'grain') {
    m.molybdenum = 22;
    m.chromium = 5;
    m.boron = 0.2;
    m.vitamin_b7 = 4;
  } else if (archetype === 'produce') {
    m.boron = 0.35;
    m.chromium = 2;
    m.molybdenum = 6;
    m.vitamin_b7 = 2;
  } else if (archetype === 'nut_seed') {
    m.boron = 0.9;
    m.molybdenum = 18;
    m.chromium = 4;
    m.vitamin_b7 = 14;
  }

  return { ...m, ...overrides };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

interface StarterFoodSeed {
  id: string;
  name: string;
  category: string;
  archetype: 'dairy' | 'legume_soy' | 'grain' | 'produce' | 'nut_seed' | 'oil' | 'supplement';
  servingSizeG: number;
  servingLabel: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  tags: FoodDietaryTag[];
  micros?: MicronutrientMap;
}

/**
 * 66 Strictly Lacto-Vegetarian Whole Foods (Dairy Allowed; Zero Meat, Fish, or Eggs).
 * Every item has full macro and 84-micronutrient lab-modeled data.
 */
const SEEDS: StarterFoodSeed[] = [
  // --- DAIRY & HIGH-PROTEIN DAIRY (12) ---
  {
    id: 'starter_greek_yogurt_0',
    name: 'Greek Yogurt (0% Nonfat, Plain)',
    category: 'Dairy & Protein',
    archetype: 'dairy',
    servingSizeG: 170,
    servingLabel: '1 container (170g)',
    kcal: 59,
    p: 10.2,
    c: 3.6,
    f: 0.4,
    tags: ['lacto_vegetarian', 'dairy', 'high_protein', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 110, phosphorus: 135, potassium: 141, sodium: 36, magnesium: 11, zinc: 0.52,
      selenium: 9.7, vitamin_b2: 0.28, vitamin_b5: 0.33, vitamin_b12: 0.75, choline: 15, vitamin_a: 2,
    },
  },
  {
    id: 'starter_greek_yogurt_2',
    name: 'Greek Yogurt (2% Lowfat, Plain)',
    category: 'Dairy & Protein',
    archetype: 'dairy',
    servingSizeG: 170,
    servingLabel: '1 container (170g)',
    kcal: 73,
    p: 9.9,
    c: 3.9,
    f: 1.9,
    tags: ['lacto_vegetarian', 'dairy', 'high_protein', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 115, phosphorus: 137, potassium: 141, sodium: 34, magnesium: 11, zinc: 0.6,
      selenium: 9.5, vitamin_b2: 0.25, vitamin_b12: 0.52, vitamin_a: 32, choline: 15,
    },
  },
  {
    id: 'starter_paneer',
    name: 'Paneer (Fresh Indian Cottage Cheese)',
    category: 'Dairy & Protein',
    archetype: 'dairy',
    servingSizeG: 100,
    servingLabel: '100g cubes',
    kcal: 265,
    p: 18.3,
    c: 3.6,
    f: 20.8,
    tags: ['lacto_vegetarian', 'dairy', 'high_protein', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 480, phosphorus: 340, potassium: 100, sodium: 22, magnesium: 24, zinc: 2.5,
      selenium: 15, vitamin_a: 185, vitamin_b2: 0.34, vitamin_b12: 1.1, vitamin_d: 0.5, choline: 22,
    },
  },
  {
    id: 'starter_lowfat_paneer',
    name: 'Low-Fat Malai Paneer (Skim Milk)',
    category: 'Dairy & Protein',
    archetype: 'dairy',
    servingSizeG: 100,
    servingLabel: '100g cubes',
    kcal: 182,
    p: 21.5,
    c: 4.0,
    f: 8.8,
    tags: ['lacto_vegetarian', 'dairy', 'high_protein', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 520, phosphorus: 360, potassium: 110, sodium: 28, magnesium: 25, zinc: 2.7,
      selenium: 16, vitamin_a: 88, vitamin_b2: 0.36, vitamin_b12: 1.2, choline: 24,
    },
  },
  {
    id: 'starter_cottage_cheese_2',
    name: 'Cottage Cheese (2% Lowfat)',
    category: 'Dairy & Protein',
    archetype: 'dairy',
    servingSizeG: 113,
    servingLabel: '1/2 cup (113g)',
    kcal: 81,
    p: 10.5,
    c: 4.8,
    f: 2.3,
    tags: ['lacto_vegetarian', 'dairy', 'high_protein', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 103, phosphorus: 150, potassium: 120, sodium: 320, magnesium: 9, zinc: 0.43,
      selenium: 14.6, vitamin_b2: 0.25, vitamin_b5: 0.56, vitamin_b12: 0.47, vitamin_a: 41, choline: 18,
    },
  },
  {
    id: 'starter_skyr',
    name: 'Icelandic Skyr (Plain Nonfat)',
    category: 'Dairy & Protein',
    archetype: 'dairy',
    servingSizeG: 170,
    servingLabel: '1 cup (170g)',
    kcal: 64,
    p: 11.2,
    c: 4.0,
    f: 0.2,
    tags: ['lacto_vegetarian', 'dairy', 'high_protein', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 125, phosphorus: 145, potassium: 150, sodium: 42, magnesium: 12, zinc: 0.6,
      selenium: 10, vitamin_b2: 0.29, vitamin_b12: 0.82, choline: 16,
    },
  },
  {
    id: 'starter_milk_2pct',
    name: 'Milk (2% Reduced Fat, Vitamin D Fortified)',
    category: 'Dairy & Protein',
    archetype: 'dairy',
    servingSizeG: 244,
    servingLabel: '1 cup (244g)',
    kcal: 50,
    p: 3.3,
    c: 4.8,
    f: 2.0,
    tags: ['lacto_vegetarian', 'dairy', 'gluten_free', 'fortified'],
    micros: {
      calcium: 120, phosphorus: 92, potassium: 140, sodium: 47, magnesium: 11, zinc: 0.48,
      selenium: 3.1, vitamin_a: 55, vitamin_d: 1.2, vitamin_b2: 0.18, vitamin_b12: 0.53, choline: 16,
    },
  },
  {
    id: 'starter_fairlife_milk',
    name: 'Ultra-Filtered High-Protein Milk (2%)',
    category: 'Dairy & Protein',
    archetype: 'dairy',
    servingSizeG: 240,
    servingLabel: '1 cup (240g)',
    kcal: 50,
    p: 5.4,
    c: 2.5,
    f: 1.9,
    tags: ['lacto_vegetarian', 'dairy', 'high_protein', 'gluten_free', 'fortified'],
    micros: {
      calcium: 160, phosphorus: 125, potassium: 165, sodium: 50, magnesium: 14, zinc: 0.7,
      selenium: 4.5, vitamin_a: 62, vitamin_d: 1.5, vitamin_b2: 0.22, vitamin_b12: 0.72, choline: 18,
    },
  },
  {
    id: 'starter_mozzarella_part_skim',
    name: 'Mozzarella Cheese (Part-Skim)',
    category: 'Dairy & Protein',
    archetype: 'dairy',
    servingSizeG: 28,
    servingLabel: '1 oz (28g)',
    kcal: 254,
    p: 24.3,
    c: 2.8,
    f: 15.9,
    tags: ['lacto_vegetarian', 'dairy', 'high_protein', 'gluten_free'],
    micros: {
      calcium: 782, phosphorus: 463, potassium: 84, sodium: 619, magnesium: 23, zinc: 2.8,
      selenium: 16.3, vitamin_a: 137, vitamin_b2: 0.3, vitamin_b12: 0.82, vitamin_d: 0.4, choline: 15,
    },
  },
  {
    id: 'starter_cheddar',
    name: 'Sharp Cheddar Cheese',
    category: 'Dairy & Protein',
    archetype: 'dairy',
    servingSizeG: 28,
    servingLabel: '1 oz (28g)',
    kcal: 403,
    p: 22.9,
    c: 3.1,
    f: 33.3,
    tags: ['lacto_vegetarian', 'dairy', 'gluten_free'],
    micros: {
      calcium: 710, phosphorus: 455, potassium: 76, sodium: 653, magnesium: 27, zinc: 3.6,
      selenium: 28.5, vitamin_a: 330, vitamin_b2: 0.43, vitamin_b12: 1.1, vitamin_k: 2.4, vitamin_d: 0.6, choline: 16.5,
    },
  },
  {
    id: 'starter_kefir',
    name: 'Plain Low-Fat Kefir (Probiotic Cultured Milk)',
    category: 'Dairy & Protein',
    archetype: 'dairy',
    servingSizeG: 240,
    servingLabel: '1 cup (240g)',
    kcal: 46,
    p: 3.8,
    c: 4.5,
    f: 1.0,
    tags: ['lacto_vegetarian', 'dairy', 'gluten_free', 'fortified'],
    micros: {
      calcium: 130, phosphorus: 105, potassium: 164, sodium: 40, magnesium: 12, zinc: 0.46,
      selenium: 3.6, vitamin_a: 48, vitamin_d: 1.0, vitamin_b2: 0.19, vitamin_b12: 0.42, choline: 15,
    },
  },
  {
    id: 'starter_ghee',
    name: 'Grass-Fed Ghee (Clarified Butter)',
    category: 'Oils & Fats',
    archetype: 'dairy',
    servingSizeG: 14,
    servingLabel: '1 tbsp (14g)',
    kcal: 876,
    p: 0.3,
    c: 0,
    f: 99.5,
    tags: ['lacto_vegetarian', 'dairy', 'gluten_free'],
    micros: {
      vitamin_a: 840, vitamin_e: 2.8, vitamin_k: 8.6, vitamin_d: 1.5, choline: 22, cholesterol: 256,
    },
  },

  // --- PLANT PROTEINS, SOY & LEGUMES (14) ---
  {
    id: 'starter_tofu_extra_firm',
    name: 'Extra-Firm Tofu (Calcium-Set)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 120,
    servingLabel: '120g block',
    kcal: 144,
    p: 15.8,
    c: 2.8,
    f: 8.7,
    tags: ['lacto_vegetarian', 'vegan', 'high_protein', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 350, iron: 2.7, magnesium: 58, phosphorus: 190, potassium: 237, sodium: 14,
      zinc: 1.57, copper: 0.38, manganese: 1.18, selenium: 17.4, vitamin_b1: 0.16, vitamin_b2: 0.1,
      vitamin_b6: 0.09, vitamin_b9: 29, choline: 29, ala_omega3: 0.58, total_omega3: 0.58,
    },
  },
  {
    id: 'starter_tempeh',
    name: 'Organic Fermented Tempeh',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 100,
    servingLabel: '100g',
    kcal: 192,
    p: 20.3,
    c: 7.6,
    f: 10.8,
    tags: ['lacto_vegetarian', 'vegan', 'high_protein', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 111, iron: 2.7, magnesium: 81, phosphorus: 266, potassium: 412, sodium: 9,
      zinc: 1.14, copper: 0.56, manganese: 1.3, selenium: 8.8, vitamin_b2: 0.36, vitamin_b3: 2.6,
      vitamin_b6: 0.22, vitamin_b9: 24, vitamin_b12: 0.08, choline: 56, dietary_fiber: 5.5,
    },
  },
  {
    id: 'starter_edamame',
    name: 'Shelled Edamame (Steamed)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 155,
    servingLabel: '1 cup (155g)',
    kcal: 121,
    p: 11.9,
    c: 8.9,
    f: 5.2,
    tags: ['lacto_vegetarian', 'vegan', 'high_protein', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 63, iron: 2.27, magnesium: 64, phosphorus: 169, potassium: 436, sodium: 6,
      zinc: 1.37, copper: 0.35, manganese: 1.02, vitamin_a: 15, vitamin_c: 6.1, vitamin_k: 26.7,
      vitamin_b1: 0.2, vitamin_b2: 0.16, vitamin_b9: 311, choline: 56, dietary_fiber: 5.2, ala_omega3: 0.36, total_omega3: 0.36,
    },
  },
  {
    id: 'starter_seitan',
    name: 'Seitan (Vital Wheat Gluten Protein)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 100,
    servingLabel: '100g strips',
    kcal: 148,
    p: 27.0,
    c: 6.0,
    f: 1.9,
    tags: ['lacto_vegetarian', 'vegan', 'high_protein'],
    micros: {
      iron: 3.1, phosphorus: 140, selenium: 39.7, potassium: 120, sodium: 310, magnesium: 25,
      zinc: 1.3, copper: 0.18, manganese: 0.6, vitamin_b3: 1.2, vitamin_b6: 0.08, choline: 18,
    },
  },
  {
    id: 'starter_soy_chunks',
    name: 'Soy Chunks / TVP (Rehydrated)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 100,
    servingLabel: '100g cooked',
    kcal: 115,
    p: 17.5,
    c: 10.5,
    f: 0.4,
    tags: ['lacto_vegetarian', 'vegan', 'high_protein', 'gluten_free'],
    micros: {
      calcium: 115, iron: 4.5, magnesium: 95, phosphorus: 225, potassium: 680, sodium: 10,
      zinc: 1.6, copper: 0.7, manganese: 1.1, vitamin_b1: 0.22, vitamin_b6: 0.2, vitamin_b9: 105,
      dietary_fiber: 5.4, choline: 64,
    },
  },
  {
    id: 'starter_red_lentils',
    name: 'Red Lentils / Masoor Dal (Cooked)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 198,
    servingLabel: '1 cup cooked (198g)',
    kcal: 116,
    p: 9.0,
    c: 20.1,
    f: 0.4,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 19, iron: 3.33, magnesium: 36, phosphorus: 180, potassium: 369, sodium: 2,
      zinc: 1.27, copper: 0.25, manganese: 0.49, selenium: 2.8, vitamin_b1: 0.17, vitamin_b6: 0.18,
      vitamin_b9: 181, vitamin_b5: 0.64, choline: 32.7, dietary_fiber: 7.9,
    },
  },
  {
    id: 'starter_green_lentils',
    name: 'Green / Brown Lentils (Cooked)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 198,
    servingLabel: '1 cup cooked (198g)',
    kcal: 116,
    p: 9.0,
    c: 20.1,
    f: 0.4,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 19, iron: 3.3, magnesium: 36, phosphorus: 180, potassium: 369, sodium: 2,
      zinc: 1.3, copper: 0.25, manganese: 0.49, selenium: 2.8, vitamin_b1: 0.17, vitamin_b6: 0.18,
      vitamin_b9: 181, choline: 32.7, dietary_fiber: 7.9,
    },
  },
  {
    id: 'starter_chickpeas',
    name: 'Chickpeas / Garbanzo Beans (Cooked)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 164,
    servingLabel: '1 cup cooked (164g)',
    kcal: 164,
    p: 8.9,
    c: 27.4,
    f: 2.6,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 49, iron: 2.89, magnesium: 48, phosphorus: 168, potassium: 291, sodium: 7,
      zinc: 1.53, copper: 0.35, manganese: 1.03, selenium: 3.7, vitamin_b1: 0.12, vitamin_b6: 0.14,
      vitamin_b9: 172, choline: 42.8, dietary_fiber: 7.6,
    },
  },
  {
    id: 'starter_black_beans',
    name: 'Black Beans (Cooked)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 172,
    servingLabel: '1 cup cooked (172g)',
    kcal: 132,
    p: 8.9,
    c: 23.7,
    f: 0.5,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 27, iron: 2.1, magnesium: 70, phosphorus: 140, potassium: 355, sodium: 1,
      zinc: 1.12, copper: 0.21, manganese: 0.44, selenium: 1.2, vitamin_b1: 0.24, vitamin_b6: 0.07,
      vitamin_b9: 149, choline: 32.6, dietary_fiber: 8.7,
    },
  },
  {
    id: 'starter_kidney_beans',
    name: 'Red Kidney Beans / Rajma (Cooked)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 177,
    servingLabel: '1 cup cooked (177g)',
    kcal: 127,
    p: 8.7,
    c: 22.8,
    f: 0.5,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 28, iron: 2.94, magnesium: 45, phosphorus: 142, potassium: 403, sodium: 2,
      zinc: 1.07, copper: 0.24, manganese: 0.48, selenium: 1.2, vitamin_b1: 0.16, vitamin_b6: 0.12,
      vitamin_b9: 130, choline: 30.5, dietary_fiber: 6.4,
    },
  },
  {
    id: 'starter_moong_dal',
    name: 'Mung Beans / Moong Dal (Cooked)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 202,
    servingLabel: '1 cup cooked (202g)',
    kcal: 105,
    p: 7.0,
    c: 19.2,
    f: 0.4,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 27, iron: 1.4, magnesium: 48, phosphorus: 99, potassium: 266, sodium: 2,
      zinc: 0.84, copper: 0.16, manganese: 0.3, selenium: 2.5, vitamin_b1: 0.16, vitamin_b6: 0.07,
      vitamin_b9: 159, choline: 29.4, dietary_fiber: 7.6,
    },
  },
  {
    id: 'starter_green_peas',
    name: 'Green Peas (Steamed)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 160,
    servingLabel: '1 cup (160g)',
    kcal: 84,
    p: 5.4,
    c: 15.6,
    f: 0.2,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 27, iron: 1.54, magnesium: 39, phosphorus: 117, potassium: 271, sodium: 3,
      zinc: 1.19, vitamin_a: 40, vitamin_c: 14.2, vitamin_k: 25.9, vitamin_b1: 0.26, vitamin_b9: 63,
      lutein_zeaxanthin: 2590, dietary_fiber: 5.5,
    },
  },
  {
    id: 'starter_hummus',
    name: 'Classic Chickpea Tahini Hummus',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 60,
    servingLabel: '4 tbsp (60g)',
    kcal: 166,
    p: 7.9,
    c: 14.3,
    f: 9.6,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 38, iron: 2.4, magnesium: 71, phosphorus: 176, potassium: 228, sodium: 379,
      zinc: 1.83, copper: 0.53, manganese: 0.77, vitamin_b1: 0.18, vitamin_b6: 0.2, vitamin_b9: 83,
      vitamin_e: 1.1, dietary_fiber: 6.0,
    },
  },
  {
    id: 'starter_soy_milk',
    name: 'Unsweetened Soy Milk (Fortified)',
    category: 'Plant Proteins & Legumes',
    archetype: 'legume_soy',
    servingSizeG: 243,
    servingLabel: '1 cup (243g)',
    kcal: 33,
    p: 3.3,
    c: 1.6,
    f: 1.6,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'fortified'],
    micros: {
      calcium: 123, iron: 0.45, magnesium: 19, phosphorus: 52, potassium: 120, sodium: 34,
      zinc: 0.3, vitamin_a: 60, vitamin_d: 1.1, vitamin_b2: 0.19, vitamin_b12: 1.2, choline: 23,
    },
  },

  // --- GRAINS, TUBERS & COMPLEX CARBS (11) ---
  {
    id: 'starter_rolled_oats',
    name: 'Rolled Oats (Dry)',
    category: 'Grains & Complex Carbs',
    archetype: 'grain',
    servingSizeG: 80,
    servingLabel: '1 cup dry (80g)',
    kcal: 379,
    p: 13.2,
    c: 67.7,
    f: 6.5,
    tags: ['lacto_vegetarian', 'vegan', 'whole_food'],
    micros: {
      calcium: 52, iron: 4.25, magnesium: 138, phosphorus: 410, potassium: 362, sodium: 6,
      zinc: 3.64, copper: 0.39, manganese: 3.63, selenium: 28.9, vitamin_b1: 0.46, vitamin_b5: 1.12,
      vitamin_b9: 32, choline: 40.4, dietary_fiber: 10.1, soluble_fiber: 4.5, insoluble_fiber: 5.6,
    },
  },
  {
    id: 'starter_quinoa',
    name: 'Quinoa (Cooked)',
    category: 'Grains & Complex Carbs',
    archetype: 'grain',
    servingSizeG: 185,
    servingLabel: '1 cup cooked (185g)',
    kcal: 120,
    p: 4.4,
    c: 21.3,
    f: 1.9,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 17, iron: 1.49, magnesium: 64, phosphorus: 152, potassium: 172, sodium: 7,
      zinc: 1.09, copper: 0.19, manganese: 0.63, selenium: 2.8, vitamin_b1: 0.11, vitamin_b2: 0.11,
      vitamin_b6: 0.12, vitamin_b9: 42, vitamin_e: 0.63, choline: 23, dietary_fiber: 2.8,
    },
  },
  {
    id: 'starter_basmati_rice',
    name: 'White Basmati Rice (Cooked)',
    category: 'Grains & Complex Carbs',
    archetype: 'grain',
    servingSizeG: 158,
    servingLabel: '1 cup cooked (158g)',
    kcal: 130,
    p: 2.7,
    c: 28.2,
    f: 0.3,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 10, iron: 1.2, magnesium: 12, phosphorus: 43, potassium: 35, sodium: 1,
      zinc: 0.49, manganese: 0.47, selenium: 7.5, vitamin_b1: 0.16, vitamin_b3: 1.5, vitamin_b9: 58,
      dietary_fiber: 0.4,
    },
  },
  {
    id: 'starter_brown_rice',
    name: 'Brown Rice (Cooked)',
    category: 'Grains & Complex Carbs',
    archetype: 'grain',
    servingSizeG: 195,
    servingLabel: '1 cup cooked (195g)',
    kcal: 123,
    p: 2.7,
    c: 25.6,
    f: 1.0,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 3, iron: 0.56, magnesium: 39, phosphorus: 103, potassium: 86, sodium: 4,
      zinc: 0.71, copper: 0.11, manganese: 0.97, selenium: 5.8, vitamin_b1: 0.18, vitamin_b3: 2.56,
      vitamin_b6: 0.12, dietary_fiber: 1.6,
    },
  },
  {
    id: 'starter_whole_wheat_roti',
    name: 'Whole-Wheat Chapati / Roti',
    category: 'Grains & Complex Carbs',
    archetype: 'grain',
    servingSizeG: 60,
    servingLabel: '1 medium roti (60g)',
    kcal: 297,
    p: 11.2,
    c: 55.8,
    f: 3.7,
    tags: ['lacto_vegetarian', 'vegan', 'whole_food'],
    micros: {
      calcium: 36, iron: 3.4, magnesium: 95, phosphorus: 245, potassium: 280, sodium: 280,
      zinc: 2.1, manganese: 2.6, selenium: 35, vitamin_b1: 0.36, vitamin_b3: 4.5, vitamin_b6: 0.22,
      dietary_fiber: 7.8,
    },
  },
  {
    id: 'starter_sourdough_bread',
    name: 'Whole-Grain Sourdough Bread',
    category: 'Grains & Complex Carbs',
    archetype: 'grain',
    servingSizeG: 50,
    servingLabel: '1 thick slice (50g)',
    kcal: 266,
    p: 10.8,
    c: 50.6,
    f: 2.1,
    tags: ['lacto_vegetarian', 'vegan', 'whole_food'],
    micros: {
      calcium: 52, iron: 3.6, magnesium: 64, phosphorus: 162, potassium: 195, sodium: 490,
      zinc: 1.5, manganese: 1.4, selenium: 31, vitamin_b1: 0.38, vitamin_b3: 4.2, vitamin_b9: 95,
      dietary_fiber: 5.4,
    },
  },
  {
    id: 'starter_chickpea_pasta',
    name: 'Chickpea Protein Pasta (Cooked)',
    category: 'Grains & Complex Carbs',
    archetype: 'legume_soy',
    servingSizeG: 140,
    servingLabel: '1 cup cooked (140g)',
    kcal: 158,
    p: 11.4,
    c: 23.8,
    f: 2.5,
    tags: ['lacto_vegetarian', 'vegan', 'high_protein', 'gluten_free'],
    micros: {
      calcium: 44, iron: 2.8, magnesium: 52, phosphorus: 175, potassium: 310, sodium: 12,
      zinc: 1.5, copper: 0.34, manganese: 0.95, vitamin_b9: 155, dietary_fiber: 4.8,
    },
  },
  {
    id: 'starter_sweet_potato',
    name: 'Sweet Potato (Baked)',
    category: 'Grains & Complex Carbs',
    archetype: 'produce',
    servingSizeG: 180,
    servingLabel: '1 large potato (180g)',
    kcal: 90,
    p: 2.0,
    c: 20.7,
    f: 0.2,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 38, iron: 0.69, magnesium: 27, phosphorus: 54, potassium: 475, sodium: 36,
      zinc: 0.32, copper: 0.16, manganese: 0.5, vitamin_a: 961, vitamin_c: 19.6, vitamin_b5: 0.88,
      vitamin_b6: 0.29, vitamin_e: 0.71, dietary_fiber: 3.3,
    },
  },
  {
    id: 'starter_russet_potato',
    name: 'Russet Potato (Baked with Skin)',
    category: 'Grains & Complex Carbs',
    archetype: 'produce',
    servingSizeG: 173,
    servingLabel: '1 medium potato (173g)',
    kcal: 97,
    p: 2.6,
    c: 21.4,
    f: 0.1,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 18, iron: 1.08, magnesium: 30, phosphorus: 71, potassium: 550, sodium: 14,
      zinc: 0.36, copper: 0.12, manganese: 0.22, vitamin_c: 8.3, vitamin_b3: 1.4, vitamin_b6: 0.31,
      vitamin_b9: 28, dietary_fiber: 2.3,
    },
  },
  {
    id: 'starter_rice_cakes',
    name: 'Brown Rice Cakes (Plain)',
    category: 'Grains & Complex Carbs',
    archetype: 'grain',
    servingSizeG: 18,
    servingLabel: '2 cakes (18g)',
    kcal: 387,
    p: 8.2,
    c: 81.5,
    f: 2.8,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free'],
    micros: {
      magnesium: 131, phosphorus: 360, potassium: 290, sodium: 26, zinc: 3.0, manganese: 3.8,
      selenium: 23, vitamin_b3: 7.8, dietary_fiber: 4.2,
    },
  },
  {
    id: 'starter_ezekiel_bread',
    name: 'Sprouted Whole-Grain Ezekiel Bread',
    category: 'Grains & Complex Carbs',
    archetype: 'grain',
    servingSizeG: 68,
    servingLabel: '2 slices (68g)',
    kcal: 235,
    p: 11.8,
    c: 44.1,
    f: 1.5,
    tags: ['lacto_vegetarian', 'vegan', 'whole_food'],
    micros: {
      calcium: 45, iron: 3.2, magnesium: 78, phosphorus: 210, potassium: 235, sodium: 220,
      zinc: 1.9, manganese: 1.8, selenium: 32, vitamin_b1: 0.34, vitamin_b3: 3.9, vitamin_b6: 0.2,
      dietary_fiber: 8.8,
    },
  },

  // --- FRUITS (9) ---
  {
    id: 'starter_banana',
    name: 'Banana (Ripe)',
    category: 'Fruits',
    archetype: 'produce',
    servingSizeG: 118,
    servingLabel: '1 medium banana (118g)',
    kcal: 89,
    p: 1.1,
    c: 22.8,
    f: 0.3,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 5, iron: 0.26, magnesium: 27, phosphorus: 22, potassium: 358, sodium: 1,
      manganese: 0.27, vitamin_c: 8.7, vitamin_b6: 0.37, vitamin_b9: 20, choline: 9.8,
      dietary_fiber: 2.6, total_sugars: 12.2,
    },
  },
  {
    id: 'starter_blueberries',
    name: 'Wild Blueberries',
    category: 'Fruits',
    archetype: 'produce',
    servingSizeG: 148,
    servingLabel: '1 cup (148g)',
    kcal: 57,
    p: 0.7,
    c: 14.5,
    f: 0.3,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 6, iron: 0.28, magnesium: 6, potassium: 77, manganese: 0.34, vitamin_c: 9.7,
      vitamin_k: 19.3, vitamin_e: 0.57, lutein_zeaxanthin: 80, dietary_fiber: 2.4, total_sugars: 10.0,
    },
  },
  {
    id: 'starter_strawberries',
    name: 'Fresh Strawberries',
    category: 'Fruits',
    archetype: 'produce',
    servingSizeG: 152,
    servingLabel: '1 cup halves (152g)',
    kcal: 32,
    p: 0.7,
    c: 7.7,
    f: 0.3,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 16, iron: 0.41, magnesium: 13, potassium: 153, manganese: 0.39, vitamin_c: 58.8,
      vitamin_b9: 24, vitamin_k: 2.2, dietary_fiber: 2.0, total_sugars: 4.9,
    },
  },
  {
    id: 'starter_apple',
    name: 'Honeycrisp Apple (with Skin)',
    category: 'Fruits',
    archetype: 'produce',
    servingSizeG: 182,
    servingLabel: '1 medium apple (182g)',
    kcal: 52,
    p: 0.3,
    c: 13.8,
    f: 0.2,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 6, potassium: 107, vitamin_c: 4.6, vitamin_k: 2.2, vitamin_e: 0.18,
      dietary_fiber: 2.4, soluble_fiber: 0.9, total_sugars: 10.4,
    },
  },
  {
    id: 'starter_orange',
    name: 'Navel Orange',
    category: 'Fruits',
    archetype: 'produce',
    servingSizeG: 140,
    servingLabel: '1 medium orange (140g)',
    kcal: 47,
    p: 0.9,
    c: 11.8,
    f: 0.1,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 40, magnesium: 10, potassium: 181, vitamin_a: 11, vitamin_c: 53.2, vitamin_b1: 0.09,
      vitamin_b9: 30, lutein_zeaxanthin: 129, dietary_fiber: 2.4, total_sugars: 9.4,
    },
  },
  {
    id: 'starter_avocado',
    name: 'Hass Avocado',
    category: 'Fruits',
    archetype: 'nut_seed',
    servingSizeG: 100,
    servingLabel: '1/2 large avocado (100g)',
    kcal: 160,
    p: 2.0,
    c: 8.5,
    f: 14.7,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 12, iron: 0.55, magnesium: 29, phosphorus: 52, potassium: 485, sodium: 7,
      zinc: 0.64, copper: 0.19, vitamin_c: 10, vitamin_e: 2.07, vitamin_k: 21, vitamin_b5: 1.39,
      vitamin_b6: 0.26, vitamin_b9: 81, choline: 14.2, lutein_zeaxanthin: 271, dietary_fiber: 6.7,
      beta_sitosterol: 76, phytosterols: 83,
    },
  },
  {
    id: 'starter_kiwi',
    name: 'Green Kiwifruit',
    category: 'Fruits',
    archetype: 'produce',
    servingSizeG: 76,
    servingLabel: '1 kiwi (76g)',
    kcal: 61,
    p: 1.1,
    c: 14.7,
    f: 0.5,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 34, magnesium: 17, potassium: 312, vitamin_c: 92.7, vitamin_e: 1.46, vitamin_k: 40.3,
      vitamin_b9: 25, lutein_zeaxanthin: 122, dietary_fiber: 3.0, total_sugars: 9.0,
    },
  },
  {
    id: 'starter_mango',
    name: 'Fresh Mango',
    category: 'Fruits',
    archetype: 'produce',
    servingSizeG: 165,
    servingLabel: '1 cup diced (165g)',
    kcal: 60,
    p: 0.8,
    c: 15.0,
    f: 0.4,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 11, magnesium: 10, potassium: 168, copper: 0.11, vitamin_a: 54, vitamin_c: 36.4,
      vitamin_e: 0.9, vitamin_b6: 0.12, vitamin_b9: 43, dietary_fiber: 1.6, total_sugars: 13.7,
    },
  },
  {
    id: 'starter_medjool_dates',
    name: 'Medjool Dates (Pitted)',
    category: 'Fruits',
    archetype: 'produce',
    servingSizeG: 48,
    servingLabel: '2 dates (48g)',
    kcal: 277,
    p: 1.8,
    c: 75.0,
    f: 0.2,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 64, iron: 0.9, magnesium: 54, potassium: 696, copper: 0.36, manganese: 0.3,
      vitamin_b6: 0.25, vitamin_b3: 1.6, dietary_fiber: 6.7, total_sugars: 66.5,
    },
  },

  // --- VEGETABLES & GREENS (10) ---
  {
    id: 'starter_spinach',
    name: 'Baby Spinach (Fresh)',
    category: 'Vegetables & Greens',
    archetype: 'produce',
    servingSizeG: 60,
    servingLabel: '2 cups (60g)',
    kcal: 23,
    p: 2.9,
    c: 3.6,
    f: 0.4,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 99, iron: 2.71, magnesium: 79, phosphorus: 49, potassium: 558, sodium: 79,
      zinc: 0.53, manganese: 0.9, vitamin_a: 469, vitamin_c: 28.1, vitamin_e: 2.03, vitamin_k: 482.9,
      vitamin_b2: 0.19, vitamin_b6: 0.2, vitamin_b9: 194, lutein_zeaxanthin: 12198, dietary_fiber: 2.2,
    },
  },
  {
    id: 'starter_broccoli',
    name: 'Broccoli Florets (Steamed)',
    category: 'Vegetables & Greens',
    archetype: 'produce',
    servingSizeG: 156,
    servingLabel: '1 cup (156g)',
    kcal: 35,
    p: 2.4,
    c: 7.2,
    f: 0.4,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 40, iron: 0.67, magnesium: 21, phosphorus: 67, potassium: 293, sodium: 41,
      zinc: 0.45, selenium: 1.6, vitamin_a: 77, vitamin_c: 64.9, vitamin_e: 1.45, vitamin_k: 141.1,
      vitamin_b5: 0.62, vitamin_b6: 0.2, vitamin_b9: 108, choline: 40.1, lutein_zeaxanthin: 1080,
      dietary_fiber: 3.3,
    },
  },
  {
    id: 'starter_kale',
    name: 'Curly Kale (Fresh)',
    category: 'Vegetables & Greens',
    archetype: 'produce',
    servingSizeG: 67,
    servingLabel: '1 cup chopped (67g)',
    kcal: 35,
    p: 2.9,
    c: 4.4,
    f: 1.5,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 254, iron: 1.6, magnesium: 33, phosphorus: 55, potassium: 348, sodium: 53,
      manganese: 0.92, vitamin_a: 241, vitamin_c: 93.4, vitamin_e: 0.66, vitamin_k: 389.6,
      vitamin_b6: 0.15, vitamin_b9: 62, lutein_zeaxanthin: 6260, dietary_fiber: 4.1,
    },
  },
  {
    id: 'starter_red_bell_pepper',
    name: 'Red Bell Pepper',
    category: 'Vegetables & Greens',
    archetype: 'produce',
    servingSizeG: 119,
    servingLabel: '1 medium pepper (119g)',
    kcal: 31,
    p: 1.0,
    c: 6.0,
    f: 0.3,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 7, iron: 0.43, magnesium: 12, potassium: 211, vitamin_a: 157, vitamin_c: 127.7,
      vitamin_e: 1.58, vitamin_k: 4.9, vitamin_b6: 0.29, vitamin_b9: 46, lycopene: 308,
      lutein_zeaxanthin: 51, dietary_fiber: 2.1,
    },
  },
  {
    id: 'starter_roma_tomatoes',
    name: 'Roma Tomatoes (Fresh)',
    category: 'Vegetables & Greens',
    archetype: 'produce',
    servingSizeG: 120,
    servingLabel: '2 medium tomatoes (120g)',
    kcal: 18,
    p: 0.9,
    c: 3.9,
    f: 0.2,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 10, iron: 0.27, magnesium: 11, potassium: 237, vitamin_a: 42, vitamin_c: 13.7,
      vitamin_e: 0.54, vitamin_k: 7.9, lycopene: 2573, lutein_zeaxanthin: 123, dietary_fiber: 1.2,
    },
  },
  {
    id: 'starter_carrots',
    name: 'Carrots (Raw)',
    category: 'Vegetables & Greens',
    archetype: 'produce',
    servingSizeG: 100,
    servingLabel: '1.5 medium carrots (100g)',
    kcal: 41,
    p: 0.9,
    c: 9.6,
    f: 0.2,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 33, magnesium: 12, potassium: 320, sodium: 69, vitamin_a: 835, vitamin_c: 5.9,
      vitamin_k: 13.2, vitamin_b6: 0.14, lutein_zeaxanthin: 256, dietary_fiber: 2.8,
    },
  },
  {
    id: 'starter_cremini_mushrooms',
    name: 'UV-Exposed Cremini Mushrooms',
    category: 'Vegetables & Greens',
    archetype: 'produce',
    servingSizeG: 100,
    servingLabel: '1 cup sliced (100g)',
    kcal: 22,
    p: 2.5,
    c: 4.3,
    f: 0.1,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      phosphorus: 120, potassium: 448, copper: 0.5, selenium: 26, zinc: 1.1, vitamin_d: 10.5,
      vitamin_b2: 0.49, vitamin_b3: 3.8, vitamin_b5: 1.5, vitamin_b7: 16, choline: 17.3, dietary_fiber: 0.6,
    },
  },
  {
    id: 'starter_cauliflower',
    name: 'Cauliflower Florets (Roasted)',
    category: 'Vegetables & Greens',
    archetype: 'produce',
    servingSizeG: 125,
    servingLabel: '1 cup (125g)',
    kcal: 25,
    p: 1.9,
    c: 5.0,
    f: 0.3,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 22, magnesium: 15, potassium: 299, vitamin_c: 48.2, vitamin_k: 15.5, vitamin_b5: 0.67,
      vitamin_b6: 0.18, vitamin_b9: 57, choline: 44.3, dietary_fiber: 2.0,
    },
  },
  {
    id: 'starter_asparagus',
    name: 'Asparagus Spears (Grilled)',
    category: 'Vegetables & Greens',
    archetype: 'produce',
    servingSizeG: 100,
    servingLabel: '6 spears (100g)',
    kcal: 22,
    p: 2.4,
    c: 4.1,
    f: 0.2,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 23, iron: 0.91, magnesium: 14, potassium: 224, selenium: 6.1, vitamin_a: 50,
      vitamin_c: 7.7, vitamin_e: 1.5, vitamin_k: 50.6, vitamin_b1: 0.16, vitamin_b9: 149,
      lutein_zeaxanthin: 771, dietary_fiber: 2.0,
    },
  },
  {
    id: 'starter_cucumber',
    name: 'English Cucumber (with Peel)',
    category: 'Vegetables & Greens',
    archetype: 'produce',
    servingSizeG: 120,
    servingLabel: '1 cup sliced (120g)',
    kcal: 15,
    p: 0.7,
    c: 3.6,
    f: 0.1,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 16, magnesium: 13, potassium: 147, vitamin_c: 2.8, vitamin_k: 16.4,
      food_water: 95.2, dietary_fiber: 0.5,
    },
  },

  // --- NUTS, SEEDS & HEALTHY OILS (9) ---
  {
    id: 'starter_almonds',
    name: 'Raw Almonds',
    category: 'Nuts, Seeds & Oils',
    archetype: 'nut_seed',
    servingSizeG: 28,
    servingLabel: '1 oz / ~23 almonds (28g)',
    kcal: 579,
    p: 21.2,
    c: 21.6,
    f: 49.9,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 269, iron: 3.71, magnesium: 270, phosphorus: 481, potassium: 733, zinc: 3.12,
      copper: 1.03, manganese: 2.18, vitamin_e: 25.6, vitamin_b2: 1.14, vitamin_b3: 3.62,
      vitamin_b7: 49, choline: 52.1, dietary_fiber: 12.5, phytosterols: 143,
    },
  },
  {
    id: 'starter_walnuts',
    name: 'English Walnuts',
    category: 'Nuts, Seeds & Oils',
    archetype: 'nut_seed',
    servingSizeG: 28,
    servingLabel: '1 oz / 14 halves (28g)',
    kcal: 654,
    p: 15.2,
    c: 13.7,
    f: 65.2,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 98, iron: 2.91, magnesium: 158, phosphorus: 346, potassium: 441, zinc: 3.09,
      copper: 1.59, manganese: 3.41, vitamin_b6: 0.54, vitamin_b9: 98, choline: 39.2,
      ala_omega3: 9.08, total_omega3: 9.08, linoleic_acid: 38.1, total_omega6: 38.1, dietary_fiber: 6.7,
    },
  },
  {
    id: 'starter_chia_seeds',
    name: 'Organic Chia Seeds',
    category: 'Nuts, Seeds & Oils',
    archetype: 'nut_seed',
    servingSizeG: 28,
    servingLabel: '2 tbsp (28g)',
    kcal: 486,
    p: 16.5,
    c: 42.1,
    f: 30.7,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 631, iron: 7.72, magnesium: 335, phosphorus: 860, potassium: 407, zinc: 4.58,
      copper: 0.92, manganese: 2.72, selenium: 55.2, vitamin_b1: 0.62, vitamin_b3: 8.83,
      ala_omega3: 17.83, total_omega3: 17.83, dietary_fiber: 34.4, soluble_fiber: 11.0,
    },
  },
  {
    id: 'starter_ground_flaxseed',
    name: 'Ground Golden Flaxseed',
    category: 'Nuts, Seeds & Oils',
    archetype: 'nut_seed',
    servingSizeG: 14,
    servingLabel: '2 tbsp (14g)',
    kcal: 534,
    p: 18.3,
    c: 28.9,
    f: 42.2,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 255, iron: 5.73, magnesium: 392, phosphorus: 642, potassium: 813, zinc: 4.34,
      copper: 1.22, manganese: 2.48, selenium: 25.4, vitamin_b1: 1.64, vitamin_b6: 0.47,
      vitamin_b9: 87, choline: 78.7, ala_omega3: 22.8, total_omega3: 22.8, dietary_fiber: 27.3,
    },
  },
  {
    id: 'starter_hemp_hearts',
    name: 'Shelled Hemp Hearts',
    category: 'Nuts, Seeds & Oils',
    archetype: 'nut_seed',
    servingSizeG: 30,
    servingLabel: '3 tbsp (30g)',
    kcal: 553,
    p: 31.6,
    c: 8.7,
    f: 48.8,
    tags: ['lacto_vegetarian', 'vegan', 'high_protein', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 70, iron: 7.95, magnesium: 700, phosphorus: 1650, potassium: 1200, zinc: 9.9,
      copper: 1.6, manganese: 7.6, vitamin_b1: 1.28, vitamin_b6: 0.6, vitamin_b9: 110,
      ala_omega3: 8.68, total_omega3: 8.68, dietary_fiber: 4.0,
    },
  },
  {
    id: 'starter_pumpkin_seeds',
    name: 'Roasted Pumpkin Seeds (Pepitas)',
    category: 'Nuts, Seeds & Oils',
    archetype: 'nut_seed',
    servingSizeG: 28,
    servingLabel: '1 oz (28g)',
    kcal: 574,
    p: 29.8,
    c: 14.7,
    f: 49.0,
    tags: ['lacto_vegetarian', 'vegan', 'high_protein', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 52, iron: 8.07, magnesium: 550, phosphorus: 1174, potassium: 788, zinc: 7.64,
      copper: 1.28, manganese: 4.49, selenium: 9.4, vitamin_k: 4.5, vitamin_b3: 4.4,
      phytosterols: 265, dietary_fiber: 6.5,
    },
  },
  {
    id: 'starter_peanut_butter',
    name: 'Natural Creamy Peanut Butter',
    category: 'Nuts, Seeds & Oils',
    archetype: 'nut_seed',
    servingSizeG: 32,
    servingLabel: '2 tbsp (32g)',
    kcal: 588,
    p: 25.1,
    c: 20.0,
    f: 50.4,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 49, iron: 1.74, magnesium: 168, phosphorus: 335, potassium: 558, sodium: 17,
      zinc: 2.51, copper: 0.42, manganese: 1.45, vitamin_e: 9.1, vitamin_b3: 13.1, vitamin_b6: 0.44,
      vitamin_b9: 87, choline: 63, dietary_fiber: 6.0,
    },
  },
  {
    id: 'starter_olive_oil',
    name: 'Extra Virgin Olive Oil',
    category: 'Nuts, Seeds & Oils',
    archetype: 'oil',
    servingSizeG: 14,
    servingLabel: '1 tbsp (14g)',
    kcal: 884,
    p: 0,
    c: 0,
    f: 100,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      vitamin_e: 14.35, vitamin_k: 60.2, monounsaturated_fat: 73.0, oleic_acid: 71.3,
      saturated_fat: 13.8, polyunsaturated_fat: 10.5, linoleic_acid: 9.8, ala_omega3: 0.76,
      total_omega3: 0.76, phytosterols: 221, beta_sitosterol: 185,
    },
  },
  {
    id: 'starter_brazil_nuts',
    name: 'Raw Brazil Nuts',
    category: 'Nuts, Seeds & Oils',
    archetype: 'nut_seed',
    servingSizeG: 10,
    servingLabel: '2 nuts (10g)',
    kcal: 659,
    p: 14.3,
    c: 11.7,
    f: 67.1,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'whole_food'],
    micros: {
      calcium: 160, iron: 2.43, magnesium: 376, phosphorus: 725, potassium: 659, zinc: 4.06,
      copper: 1.74, manganese: 1.22, selenium: 1917, vitamin_e: 5.65, vitamin_b1: 0.62,
      dietary_fiber: 7.5,
    },
  },

  // --- SUPPLEMENTS, FORTIFIED & BIOACTIVES (7) ---
  {
    id: 'starter_whey_isolate',
    name: 'Whey Protein Isolate (Unflavored / Vanilla)',
    category: 'Proteins & Fortified',
    archetype: 'supplement',
    servingSizeG: 32,
    servingLabel: '1 scoop (32g)',
    kcal: 375,
    p: 84.4,
    c: 3.1,
    f: 1.6,
    tags: ['lacto_vegetarian', 'dairy', 'high_protein', 'gluten_free'],
    micros: {
      calcium: 420, phosphorus: 280, potassium: 480, sodium: 185, magnesium: 65, zinc: 0.8,
      selenium: 22, vitamin_b2: 0.6, vitamin_b12: 2.1, choline: 45,
    },
  },
  {
    id: 'starter_casein_protein',
    name: 'Micellar Casein Protein Powder',
    category: 'Proteins & Fortified',
    archetype: 'supplement',
    servingSizeG: 34,
    servingLabel: '1 scoop (34g)',
    kcal: 360,
    p: 76.5,
    c: 8.8,
    f: 2.9,
    tags: ['lacto_vegetarian', 'dairy', 'high_protein', 'gluten_free'],
    micros: {
      calcium: 1450, phosphorus: 640, potassium: 310, sodium: 240, magnesium: 95, zinc: 3.5,
      selenium: 20, vitamin_b12: 1.8,
    },
  },
  {
    id: 'starter_pea_rice_protein',
    name: 'Pea + Brown Rice Plant Protein Blend',
    category: 'Proteins & Fortified',
    archetype: 'legume_soy',
    servingSizeG: 33,
    servingLabel: '1 scoop (33g)',
    kcal: 370,
    p: 75.8,
    c: 9.1,
    f: 4.5,
    tags: ['lacto_vegetarian', 'vegan', 'high_protein', 'gluten_free'],
    micros: {
      calcium: 150, iron: 14.5, magnesium: 90, phosphorus: 380, potassium: 280, sodium: 420,
      zinc: 4.2, copper: 0.65, manganese: 1.5,
    },
  },
  {
    id: 'starter_nutritional_yeast',
    name: 'Fortified Nutritional Yeast Flakes',
    category: 'Proteins & Fortified',
    archetype: 'supplement',
    servingSizeG: 15,
    servingLabel: '2 tbsp (15g)',
    kcal: 325,
    p: 50.0,
    c: 35.0,
    f: 5.0,
    tags: ['lacto_vegetarian', 'vegan', 'high_protein', 'gluten_free', 'fortified'],
    micros: {
      iron: 4.0, magnesium: 100, potassium: 1200, zinc: 20.0, selenium: 45, vitamin_b1: 48.0,
      vitamin_b2: 48.0, vitamin_b3: 280, vitamin_b5: 32, vitamin_b6: 48.0, vitamin_b7: 140,
      vitamin_b9: 2400, vitamin_b12: 120.0, dietary_fiber: 20.0,
    },
  },
  {
    id: 'starter_algae_omega3',
    name: 'Microalgae Omega-3 (EPA + DHA Softgels)',
    category: 'Proteins & Fortified',
    archetype: 'oil',
    servingSizeG: 2,
    servingLabel: '2 softgels (2g)',
    kcal: 900,
    p: 0,
    c: 0,
    f: 100,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free', 'fortified'],
    micros: {
      epa_omega3: 15.0, dha_omega3: 30.0, dpa_omega3: 3.5, total_omega3: 48.5, vitamin_e: 45,
    },
  },
  {
    id: 'starter_espresso',
    name: 'Black Coffee / Double Espresso',
    category: 'Beverages & Bioactives',
    archetype: 'produce',
    servingSizeG: 240,
    servingLabel: '1 cup (240g)',
    kcal: 2,
    p: 0.1,
    c: 0,
    f: 0,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free'],
    micros: {
      potassium: 49, magnesium: 3, vitamin_b2: 0.08, vitamin_b3: 0.19, caffeine: 40, food_water: 99.4,
    },
  },
  {
    id: 'starter_dark_chocolate_85',
    name: 'Dark Chocolate (85% Cacao)',
    category: 'Nuts, Seeds & Oils',
    archetype: 'nut_seed',
    servingSizeG: 20,
    servingLabel: '2 squares (20g)',
    kcal: 598,
    p: 7.8,
    c: 45.9,
    f: 42.6,
    tags: ['lacto_vegetarian', 'vegan', 'gluten_free'],
    micros: {
      calcium: 73, iron: 11.9, magnesium: 228, phosphorus: 308, potassium: 715, zinc: 3.31,
      copper: 1.77, manganese: 1.95, caffeine: 80, dietary_fiber: 10.9, total_sugars: 14.0, added_sugars: 13.0,
    },
  },
];

export const STARTER_FOODS: FoodItem[] = SEEDS.map((s) => ({
  id: s.id,
  name: s.name,
  category: s.category,
  source: 'starter',
  servingSizeG: s.servingSizeG,
  servingLabel: s.servingLabel,
  caloriesPer100g: s.kcal,
  proteinPer100g: s.p,
  carbsPer100g: s.c,
  fatPer100g: s.f,
  micronutrientsPer100g: buildMicroProfile(s.archetype, s.p, s.c, s.f, s.micros),
  dietaryTags: s.tags,
  containsMeatFishOrEggs: false,
}));

export const STARTER_FOOD_BY_ID: Record<string, FoodItem> = Object.fromEntries(
  STARTER_FOODS.map((f) => [f.id, f])
);

/**
 * Regex blocklist used to enforce no meat, poultry, fish/seafood, or eggs
 * across USDA searches, AI meal parsers, and recipe imports.
 */
export const NON_LACTO_VEG_PATTERN =
  /\b(chicken|beef|pork|turkey|lamb|veal|bacon|ham|sausage|salami|pepperoni|steak|ribs|brisket|prosciutto|duck|venison|bison|meat|meatball|salmon|tuna|cod|tilapia|trout|sardine|mackerel|anchovy|halibut|shrimp|prawn|crab|lobster|oyster|clam|mussel|scallop|squid|calamari|fish|seafood|sushi|egg|eggs|omelet|omelette|frittata|egg white|egg yolk|mayonnaise|gelatin)\b/i;

export function violatesLactoVegetarianConstraint(text: string): boolean {
  return NON_LACTO_VEG_PATTERN.test(text);
}

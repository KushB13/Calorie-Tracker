/**
 * Whether a food clashes with what someone said they can't eat. Setup saves groups ("tree_nuts",
 * "lactose") and Profile saves free text, while food names say "Almonds" or "Paneer" (LL-038).
 *
 * This reads names only, so it leans towards leaving a food out. It cannot see an ingredient that
 * nobody wrote down, so it must never be used to tell someone that a food is safe.
 */
interface AllergenGroup {
  /** What people call the allergy */
  saved: RegExp;
  /** Words in a food's name that usually mean it */
  foods: RegExp;
  /** Phrases that look like a match but aren't */
  except?: RegExp;
}

const words = (list: string) => new RegExp(`\\b(?:${list})(?:e?s)?\\b`, 'i');

const GROUPS: AllergenGroup[] = [
  {
    saved: /peanut|groundnut|(?<!tree )\bnuts?\b/,
    foods: words('peanut|groundnut|nut|satay|pad thai|trail mix|snickers|pb&j|pbj'),
  },
  {
    saved: /\bnuts?\b/,
    foods: words(
      'nut|almond|walnut|cashew|pecan|pistachio|hazelnut|macadamia|praline|marzipan|nutella|pesto|frangipane|baklava|granola|muesli|trail mix|korma'
    ),
  },
  {
    saved: /gluten|wheat|co?eliac/,
    foods: words(
      'gluten|wheat|barley|rye|oat|oatmeal|semolina|rava|sooji|couscous|bulgur|farro|spelt|seitan|malt|flour|bread|toast|sourdough|bagel|bun|roll|wrap|tortilla|burrito|quesadilla|sandwich|sub|burger|pizza|pasta|spaghetti|macaroni|lasagna|lasagne|penne|noodle|ramen|udon|dumpling|chapati|roti|naan|paratha|puri|poori|samosa|cereal|granola|muesli|cracker|biscuit|cookie|cake|pastry|pie|croissant|doughnut|donut|pancake|waffle|muffin|brownie|pretzel|breaded|crouton|soy sauce|beer'
    ),
    except: /\bgluten[- ]free\b/gi,
  },
  {
    saved: /\bsoya?\b/,
    foods: words('soy|soya|soybean|tofu|tempeh|edamame|miso|natto|tamari|teriyaki|tvp'),
  },
  {
    saved: /lactose|dairy|milk|casein|whey/,
    foods: words(
      'milk|buttermilk|milkshake|dairy|lactose|cheese|cheesecake|cheeseburger|cheddar|mozzarella|parmesan|feta|ricotta|brie|halloumi|gouda|yogurt|yoghurt|curd|paneer|butter|ghee|cream|creamy|whey|casein|kefir|skyr|quark|lassi|raita|malai|kheer|latte|cappuccino|mocha|custard|pizza|quesadilla|lasagna|lasagne|alfredo|chocolate|pudding|gelato'
    ),
    except:
      /\b(?:creamy )?(?:peanut|almond|cashew|nut|cocoa|seed) butter\b|\b(?:almond|soya?|oat|coconut|cashew|rice|hemp|pea) milk\b/gi,
  },
  {
    saved: /\begg/,
    foods: words('egg|omelet|omelette|frittata|quiche|mayo|mayonnaise|meringue|custard|carbonara|cake|pancake|waffle'),
  },
  {
    saved: /\bfish\b|seafood/,
    foods: words('fish|salmon|tuna|cod|tilapia|trout|sardine|mackerel|anchovy|anchovies|halibut|haddock|sushi|seafood|caesar'),
  },
  {
    saved: /shellfish|crustacean|seafood|shrimp|prawn/,
    foods: words('shellfish|shrimp|prawn|crab|lobster|oyster|clam|mussel|scallop|squid|calamari|seafood|paella'),
  },
  { saved: /sesame|tahini/, foods: words('sesame|tahini|hummus|houmous|halva|falafel') },
];

const plain = (text: string) => text.toLowerCase().replace(/_/g, ' ').trim();

/** "berries" also finds "blueberry", and "Tree nuts" also finds "tree nut". */
const stem = (text: string) => text.replace(/(?:ies|es|s)$/, '');

export function clashesWithAllergies(names: readonly string[], allergies: readonly string[]): boolean {
  return allergies.map(plain).filter(Boolean).some((allergy) => {
    const groups = GROUPS.filter((g) => g.saved.test(allergy));
    return names.some((name) => {
      const food = plain(name);
      return (
        food.includes(stem(allergy)) ||
        groups.some((g) => g.foods.test(g.except ? food.replace(g.except, ' ') : food))
      );
    });
  });
}

const items = (group, rows) =>
  Object.fromEntries(
    rows.map(([id, en, category, size]) => [
      id,
      {
        id,
        en,
        category,
        size,
        group,
        image: (group === 'cloths' ? 'assets/' : 'assets/art/') + group + '/' + id + '.webp',
      },
    ]),
  );
export const breads = items('breads', [
  ['shokupan', 'Milk bread'],
  ['wholewheat', 'Whole wheat'],
  ['brioche', 'Brioche'],
  ['sourdough', 'Sourdough'],
  ['bagel', 'Bagel'],
  ['baguette', 'Baguette'],
  ['croissant', 'Croissant'],
  ['heart', 'Heart toast'],
]);
export const spreads = items('spreads', [
  ['strawberry-jam', 'Strawberry jam', 'Sweet'],
  ['blueberry-jam', 'Blueberry jam', 'Sweet'],
  ['chocolate', 'Chocolate', 'Sweet'],
  ['honey', 'Honey', 'Sweet'],
  ['peanut-butter', 'Peanut butter', 'Sweet'],
  ['vanilla-cream', 'Vanilla cream', 'Sweet'],
  ['pistachio-cream', 'Pistachio cream', 'Sweet'],
  ['butter', 'Butter', 'Savoury'],
  ['garlic-butter', 'Garlic butter', 'Savoury'],
  ['cream-cheese', 'Cream cheese', 'Savoury'],
  ['guacamole', 'Avocado mash', 'Savoury'],
  ['pesto', 'Pesto', 'Savoury'],
  ['mayonnaise', 'Mayonnaise', 'Savoury'],
]);
export const toppings = items('toppings', [
  ['strawberry', 'Strawberry', 'Fruit', 81],
  ['blueberry', 'Blueberry', 'Fruit', 34],
  ['banana', 'Banana', 'Fruit', 71],
  ['raspberry', 'Raspberry', 'Fruit', 46],
  ['fig', 'Fig', 'Fruit', 76],
  ['kiwi', 'Kiwi', 'Fruit', 82],
  ['peach', 'Peach', 'Fruit', 94],
  ['mango', 'Mango', 'Fruit', 72],
  ['avocado', 'Avocado', 'Garden', 122],
  ['tomato', 'Tomato', 'Garden', 76],
  ['lettuce', 'Lettuce', 'Garden', 138],
  ['cucumber', 'Cucumber', 'Garden', 78],
  ['arugula', 'Arugula', 'Garden', 112],
  ['olive', 'Olive', 'Garden', 42],
  ['fried-egg', 'Fried egg', 'Deli', 222],
  ['soft-egg', 'Soft egg', 'Deli', 118],
  ['bacon', 'Bacon', 'Deli', 172],
  ['salmon', 'Smoked salmon', 'Deli', 147],
  ['ham', 'Ham', 'Deli', 150],
  ['chocolate-chip', 'Chocolate chips', 'Sweet', 43],
  ['marshmallow', 'Marshmallow', 'Sweet', 56],
  ['cookie', 'Cookie crumbs', 'Sweet', 57],
  ['ice-cream', 'Ice cream', 'Sweet', 126],
  ['cheese', 'Sliced cheese', 'Dairy', 209],
  ['soft-cheese', 'Soft cheese', 'Dairy', 94],
  ['cream', 'Whipped cream', 'Dairy', 83],
  ['mint', 'Mint', 'Garnish', 66],
  ['nuts', 'Nuts', 'Garnish', 45],
  ['petals', 'Petals', 'Garnish', 45],
]);
export const seasonings = items('seasonings', [
  ['pepper', 'Black pepper'],
  ['sesame', 'Sesame'],
  ['sugar', 'Icing sugar'],
  ['cinnamon', 'Cinnamon'],
  ['chili', 'Chilli flakes'],
  ['pistachio', 'Pistachio'],
  ['herbs', 'Dried herbs'],
  ['sprinkles', 'Sugar pearls'],
  ['rose', 'Rose petals'],
  ['cocoa', 'Cocoa'],
  ['honey-drizzle', 'Honey drizzle'],
  ['chocolate-drizzle', 'Chocolate drizzle'],
]);
export const plates = items('plates', [
  ['cream', 'Ivory ceramic'],
  ['blue-floral', 'Blue porcelain'],
  ['strawberry', 'Strawberry'],
  ['shell', 'Scalloped shell'],
  ['gold', 'Golden rim'],
  ['yellow-check', 'Butter gingham'],
  ['sage', 'Sage green'],
  ['wood', 'Wooden tray'],
]);
export const cloths = items('cloths', [
  ['linen', 'Natural linen'],
  ['blue', 'Blue gingham'],
  ['red', 'Red gingham'],
  ['floral', 'Petite flowers'],
  ['wood', 'Light birch'],
]);
export const drinks = items('drinks', [
  ['milk', 'Milk'],
  ['latte', 'Latte'],
  ['americano', 'Americano'],
  ['orange', 'Orange juice'],
  ['matcha', 'Matcha latte'],
  ['strawberry-milk', 'Strawberry shake'],
]);
export const props = items('props', [
  ['fork', 'Fork'],
  ['knife', 'Butter knife'],
  ['vase', 'Flowers'],
  ['note', 'Paper note'],
]);
export const recipes = [
  ['Strawberry Kiss', [['strawberry'], ['cream', 'vanilla-cream'], ['sugar']]],
  ['Paris Morning', [['brioche'], ['butter'], ['honey', 'honey-drizzle']]],
  ['Little Forest', [['avocado', 'guacamole'], ['fried-egg'], ['pepper']]],
  ['Summer Dream', [['peach'], ['cheese', 'soft-cheese', 'cream-cheese'], ['mint']]],
  ['Midnight Chocolate', [['chocolate', 'chocolate-drizzle'], ['banana'], ['cocoa']]],
  ['Golden Sunshine', [['butter'], ['honey', 'honey-drizzle'], ['banana']]],
];
export function usedIngredients(r) {
  return [
    ...new Set([
      r.bread,
      ...r.strokes.map((s) => s.id),
      ...r.toppings.map((t) => t.id),
      ...r.sprinkles.map((s) => s.id),
    ]),
  ];
}
export function stamps(r) {
  const used = new Set(usedIngredients(r));
  return recipes
    .filter(([, groups]) => groups.every((g) => g.some((i) => used.has(i))))
    .map(([name]) => name);
}
export const ingredientNames = Object.fromEntries(
  [breads, spreads, toppings, seasonings].flatMap((lib) =>
    Object.values(lib).map((i) => [i.id, i.en]),
  ),
);
export const levels = [
  'Soft & pale',
  'Lightly golden',
  'Golden & crisp',
  'Deep caramel',
  'Dark roast',
];
export const stages = [
  ['Bread', 'Choose your bread.', 'Pick a slice for your morning toast.'],
  ['Toast', 'Toast it.', 'Slide your bread into the toaster, set the dial and press the lever.'],
  ['Spread', 'Spread something lovely.', 'Choose a spread, then tap the toast.'],
  [
    'Toppings',
    'Make it yours.',
    'Choose a topping and tap the toast. Drag solid toppings to arrange.',
  ],
  ['Sprinkle', 'A little sprinkle.', 'Sweep to sprinkle, or choose a drizzle and tap the toast.'],
  ['Table', 'Set the table.', 'Choose tableware and drag your breakfast into place.'],
  ['Enjoy', 'Bon appétit, Sadong!', 'A little happiness, made by you.'],
];

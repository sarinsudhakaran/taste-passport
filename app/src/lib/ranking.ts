import type { Dish, Passport } from '../data/mock';

export type Mood = 'regulars' | 'surprise' | 'house';
type Rules = Pick<Passport, 'diet' | 'allergies'>;
type FoodItem = Pick<Dish, 'allergens' | 'diets'>;

export function allergyClashes(passport: Rules, dish: FoodItem) {
  return dish.allergens.filter((a) => passport.allergies.includes(a));
}

/** Why a diner's food rules block a dish, or '' when they can eat it. */
export function blockReason(passport: Rules, dish: FoodItem) {
  const clash = allergyClashes(passport, dish);
  if (clash.length) return `contains ${clash.join(', ')}`;
  if (passport.diet === '') return 'food rules not set';
  if (!dish.diets.includes(passport.diet)) return `not ${passport.diet}`;
  return '';
}

/** The food rule. A listed allergen or a diet clash always blocks, confirmed ingredients or not. */
export function canAddDish(passport: Rules, dish: FoodItem) {
  return blockReason(passport, dish) === '';
}

const spiceLevel = (s: string) => (({ mild: 0, medium: 1, 'very spicy': 2 }) as Record<string, number>)[s] ?? 1;

/**
 * Table picks: a meal for everyone at the table.
 * Food rules decide who a dish is for; fit (how many diners can eat it) ranks first.
 * The mood only re-sorts dishes that are already allowed.
 * If no single dish suits everyone, the picks are a mix that gives each diner at least one dish.
 */
export function tablePicks(diners: Passport[], menu: Dish[], mood: Mood = 'regulars', size = 5) {
  const known = new Set(diners.flatMap((p) => p.cuisines));
  const ranked = menu
    .map((dish, index) => {
      const fits = diners.filter((p) => canAddDish(p, dish));
      const blocked = diners.filter((p) => !fits.includes(p));
      const taste = fits.reduce(
        (n, p) => n + (p.spice ? 3 - Math.abs(spiceLevel(dish.spice) - spiceLevel(p.spice)) : 0) + (p.cuisines.includes(dish.cuisine) ? 4 : 0),
        0,
      );
      const isHouse = dish.traits.includes('house');
      const isNew = !known.has(dish.cuisine);
      const score = mood === 'house' ? taste + (isHouse ? 100 : 0) : mood === 'surprise' ? (isNew ? 100 : 0) : taste;

      const fan = fits.find((p) => p.cuisines.includes(dish.cuisine)) ?? fits.find((p) => p.spice === dish.spice);
      const why =
        mood === 'house' && isHouse
          ? 'House speciality'
          : mood === 'surprise' && isNew
            ? `Something new: ${dish.cuisine}`
            : fan
              ? fan.cuisines.includes(dish.cuisine)
                ? `${fan.name}’s regular: ${dish.cuisine}`
                : `${fan.name} likes it ${dish.spice}`
              : '';
      const who = !blocked.length
        ? diners.length > 1
          ? `Suits all ${diners.length} of you`
          : 'Fits your food rules'
        : `For ${fits.map((p) => p.name).join(', ')}`;
      return { dish, fits, blocked, score, index, reason: [why, who].filter(Boolean).join(' · ') };
    })
    .filter((x) => x.fits.length)
    .sort((a, b) => b.fits.length - a.fits.length || b.score - a.score || a.index - b.index);

  const unserved = diners.filter((p) => !ranked.some((r) => r.fits.includes(p)));
  const picks: typeof ranked = [];
  let uncovered = diners.filter((p) => !unserved.includes(p));
  while (uncovered.length) {
    const covers = (r: (typeof ranked)[number]) => r.fits.filter((p) => uncovered.includes(p)).length;
    const best = ranked.reduce((a, b) => (covers(b) > covers(a) ? b : a));
    picks.push(best);
    uncovered = uncovered.filter((p) => !best.fits.includes(p));
  }
  for (const r of ranked) if (picks.length < size && !picks.includes(r)) picks.push(r);
  picks.sort((a, b) => ranked.indexOf(a) - ranked.indexOf(b));

  const mix = diners.length > 1 && !ranked.some((r) => r.fits.length === diners.length);
  return { picks, mix, unserved };
}

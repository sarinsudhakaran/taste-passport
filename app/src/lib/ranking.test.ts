import { describe, expect, it } from 'vitest';
import { appHistory, menu, passports, type Dish, type Passport } from '../data/mock';
import { canAddDish, tablePicks, type Mood } from './ranking';

const [aarav, mira, kabir] = passports;
const moods: Mood[] = ['regulars', 'surprise', 'house'];

describe('food rules', () => {
  it('blocks a dish with a listed allergen', () => {
    const palakPaneer = menu.find((d) => d.id === 'd15')!;
    expect(canAddDish({ ...mira, allergies: ['dairy'] }, palakPaneer)).toBe(false);
  });

  it('blocks a dish outside the diet', () => {
    const butterChicken = menu.find((d) => d.id === 'd2')!;
    expect(canAddDish({ ...aarav, allergies: [], diet: 'vegan' }, butterChicken)).toBe(false);
  });

  it('leaves out app dishes the food rules block (edge case 19)', () => {
    const kept = appHistory.Zomato.filter((d) => canAddDish(mira, d)).map((d) => d.name);
    expect(kept).toEqual(['Masala dosa', 'Chilli garlic noodles']);
  });
});

describe('tablePicks', () => {
  it('never lists a diner against a dish their rules block, in any mood (edge case 12)', () => {
    for (const mood of moods)
      for (const pick of tablePicks([aarav, mira, kabir], menu, mood).picks)
        for (const p of pick.fits) {
          expect(pick.dish.allergens.some((a) => p.allergies.includes(a))).toBe(false);
          expect(pick.dish.diets).toContain(p.diet);
        }
  });

  it('never picks a dish nobody at the table can eat', () => {
    expect(tablePicks([mira], menu).picks.every((x) => canAddDish(mira, x.dish))).toBe(true);
  });

  it('re-sorts the picks when the mood changes', () => {
    const ids = (mood: Mood) => tablePicks([aarav], menu, mood).picks.map((x) => x.dish.id);
    expect(ids('house')).not.toEqual(ids('regulars'));
    expect(ids('surprise')).not.toEqual(ids('regulars'));
  });

  it('puts dishes that suit everyone first', () => {
    const { picks, mix } = tablePicks([aarav, mira, kabir], menu);
    expect(mix).toBe(false);
    expect(picks[0].fits).toHaveLength(3);
  });

  it('offers a mix with a dish for each diner when no dish suits everyone (edge case 9)', () => {
    const d = (id: string, allergens: string[]): Dish => ({ ...menu[3], id, name: id, allergens });
    const p = (name: string, allergy: string): Passport => ({ ...kabir, id: name, name, allergies: [allergy] });
    const table = [p('A', 'gluten'), p('B', 'tree nut'), p('C', 'peanut')];
    const { picks, mix, unserved } = tablePicks(table, [d('x', ['gluten', 'tree nut']), d('y', ['peanut', 'gluten']), d('z', ['tree nut', 'peanut'])]);
    expect(mix).toBe(true);
    expect(unserved).toEqual([]);
    for (const diner of table) expect(picks.some((x) => x.fits.includes(diner))).toBe(true);
  });

  it('reports a diner no dish can serve', () => {
    const jain: Passport = { ...kabir, diet: 'jain' };
    const { unserved } = tablePicks([jain], menu.filter((d) => !d.diets.includes('jain')));
    expect(unserved).toEqual([jain]);
  });
});

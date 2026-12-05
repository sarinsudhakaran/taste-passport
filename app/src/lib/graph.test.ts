import { describe, expect, it } from 'vitest';
import { signupOrders } from '../data/orders';
import { buildTasteGraph, dedupe, summarise, type Rules, type Tonight } from './graph';

const from = (...sources: string[]) => signupOrders.filter((o) => sources.includes(o.source));
const anything: Rules = { diet: 'non-veg', allergies: [] };
const tonight: Tonight = { restaurant: 'Tandoor Tales', area: 'Indiranagar', dishes: [{ name: 'Dal Tadka', flavours: ['Light'], rating: 'Loved it; Just right' }] };
const graph = (rules: Rules, orders = signupOrders, extra = {}) => buildTasteGraph({ name: 'Priya', passportNo: 'FP·3210', stamps: 1, rules, orders, ...extra });
const edge = (g: ReturnType<typeof graph>, a: string, b: string) => g.edges.find((e) => e[0] === a && e[1] === b)?.[2];

describe('what we found', () => {
  it('counts an order once when email has the receipt for an app order', () => {
    expect(dedupe(from('Zomato', 'Swiggy'))).toHaveLength(13);
    expect(summarise(signupOrders, anything).total).toBe(16); // 13 app orders + 3 only email knew about
  });

  it('lists favourites by how often they were ordered', () => {
    expect(summarise(signupOrders, anything).favourites.slice(0, 2)).toEqual(['Chicken Biryani', 'Masala Dosa']);
  });

  it('leaves out dishes the food rules block, by allergy and by diet (edge case 19)', () => {
    const peanut = summarise(signupOrders, { diet: 'non-veg', allergies: ['peanut'] });
    expect(peanut.leftOut).toEqual(['Mirchi Ka Salan']);
    const veg = summarise(signupOrders, { diet: 'veg', allergies: [] });
    expect(veg.favourites).not.toContain('Chicken Biryani');
    expect(veg.leftOut).toContain('Chicken Biryani');
  });
});

describe('buildTasteGraph', () => {
  it('starts with the person and the parts still to learn', () => {
    const g = graph(anything, []);
    expect(g.nodes.map((n) => n.label)).toEqual(['Person', 'Locked', 'Locked']);
    expect(g.aura).toBe('A blank page');
  });

  it('links what you ordered, what it tastes of, and what you like', () => {
    const g = graph(anything);
    expect(edge(g, 'you', 'dish-Chicken Biryani')).toBe('ORDERED ×4');
    expect(edge(g, 'dish-Chicken Biryani', 'flavour-Spicy')).toBe('TASTES');
    expect(edge(g, 'you', 'flavour-Spicy')).toBe('LIKES');
    expect(edge(g, 'you', 'place-Dum Darbar')).toBe('VISITED ×5');
    expect(g.aura).toBe('Spicy main character');
  });

  it('adds tonight: a loved dish, and the restaurant', () => {
    const g = graph(anything, signupOrders, { tonight });
    expect(edge(g, 'you', 'dish-Dal Tadka')).toBe('LOVED');
    expect(edge(g, 'you', 'place-Tandoor Tales')).toBe('VISITED ×1');
  });

  it('keeps an allergen dish away: it appears only as CONTAINS, never as ordered or liked', () => {
    const g = graph({ diet: 'non-veg', allergies: ['peanut'] });
    expect(edge(g, 'you', 'allergen-peanut')).toBe('AVOIDS');
    expect(edge(g, 'blocked-Mirchi Ka Salan', 'allergen-peanut')).toBe('CONTAINS');
    expect(g.edges.some((e) => e[0] === 'you' && e[1].includes('Mirchi'))).toBe(false);
    expect(g.queries.find((q) => q.key === 'love')!.show).not.toContain('blocked-Mirchi Ka Salan');
    expect(g.queries.find((q) => q.key === 'avoid')!.answer).toContain('Mirchi Ka Salan contains peanut');
  });

  it('leaves out anything the diner dropped at review', () => {
    const g = graph(anything, signupOrders, { dropped: ['Chicken Biryani', 'Spicy'] });
    expect(g.nodes.some((n) => n.caption === 'Chicken Biryani' || n.caption === 'Spicy')).toBe(false);
  });

  it('unlocks seafood once an order shows it', () => {
    const locked = (g: ReturnType<typeof graph>) => g.nodes.filter((n) => n.label === 'Locked').map((n) => n.caption);
    expect(locked(graph(anything, from('Zomato')))).toEqual(['Desserts ?', 'Seafood ?']);
    expect(locked(graph(anything))).toEqual(['Desserts ?']);
  });

  it('only links and queries nodes that exist', () => {
    for (const rules of [anything, { diet: 'veg', allergies: ['dairy', 'peanut'] }]) {
      const g = graph(rules, signupOrders, { tonight });
      const ids = new Set(g.nodes.map((n) => n.id));
      for (const [a, b] of g.edges) expect(ids.has(a) && ids.has(b)).toBe(true);
      for (const q of g.queries) for (const id of q.show ?? []) expect(ids.has(id)).toBe(true);
    }
  });
});

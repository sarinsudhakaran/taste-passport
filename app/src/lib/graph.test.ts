import { describe, expect, it } from 'vitest';
import { signupOrders } from '../data/orders';
import { buildGraph, pattern, toCypher } from './graph';

const from = (...sources: string[]) => signupOrders.filter((o) => sources.includes(o.source));
const edge = (g: ReturnType<typeof buildGraph>, a: string, type: string, b: string) => g.edges.find((e) => e.a === a && e.type === type && e.b === b);

describe('buildGraph', () => {
  it('starts with only the person', () => {
    const g = buildGraph('Priya', []);
    expect(g.nodes.map((n) => n.id)).toEqual(['you']);
    expect(g.edges).toEqual([]);
  });

  it('merges repeat orders into one dish node and counts them on the relationship', () => {
    const g = buildGraph('Priya', from('Zomato'));
    expect(g.nodes.filter((n) => n.label === 'Chicken biryani')).toHaveLength(1);
    expect(edge(g, 'you', 'ORDERED', 'dish-Chicken biryani')?.props).toEqual({ times: 3 });
    expect(edge(g, 'dish-Chicken biryani', 'OF_CUISINE', 'cuisine-Hyderabadi')).toBeTruthy();
    expect(edge(g, 'dish-Chicken biryani', 'SERVED_AT', 'place-Dum Darbar')).toBeTruthy();
  });

  it('counts an order once when Gmail has the receipt for an app order', () => {
    const apps = buildGraph('Priya', from('Zomato', 'Swiggy'));
    const all = buildGraph('Priya', from('Zomato', 'Swiggy', 'Gmail'));
    expect(apps.signals).toBe(13);
    expect(all.signals).toBe(16); // 13 app orders + 3 that only Gmail knew about
    expect(edge(all, 'you', 'ORDERED', 'dish-Chicken biryani')?.props).toEqual({ times: 4 });
    expect(all.nodes.find((n) => n.id === 'dish-Chicken biryani')?.source).toBe('Zomato, Gmail, Swiggy');
  });

  it('grows as sources are connected', () => {
    const sizes = [from('Zomato'), from('Zomato', 'Swiggy'), from('Zomato', 'Swiggy', 'Gmail')].map((o) => buildGraph('Priya', o).nodes.length);
    expect(sizes[0]).toBeLessThan(sizes[1]);
    expect(sizes[1]).toBeLessThan(sizes[2]);
  });

  it('derives liked cuisines and habits from the orders', () => {
    const g = buildGraph('Priya', signupOrders);
    expect(edge(g, 'you', 'LIKES', 'cuisine-Hyderabadi')?.props).toEqual({ orders: 5 });
    expect(edge(g, 'you', 'LIKES', 'cuisine-Coastal')).toBeUndefined();
    expect(g.nodes.filter((n) => n.category === 'habit').map((n) => n.label)).toEqual(['Loves heat', 'Late-night orders', 'Has a regular']);
    expect(edge(g, 'habit-regular', 'SEEN_IN', 'dish-Chicken biryani')).toBeTruthy();
  });

  it('never links to a node that is not in the graph', () => {
    const g = buildGraph('Priya', signupOrders);
    const ids = new Set(g.nodes.map((n) => n.id));
    for (const e of g.edges) expect(ids.has(e.a) && ids.has(e.b)).toBe(true);
  });
});

describe('Cypher', () => {
  const g = buildGraph("Priya D'Souza", from('Zomato'));

  it('reads a relationship as a pattern', () => {
    expect(pattern(g, edge(g, 'you', 'ORDERED', 'dish-Chicken biryani')!)).toBe("(Priya D'Souza)-[:ORDERED ×3]->(Chicken biryani)");
  });

  it('writes MERGE statements and escapes quotes', () => {
    const cypher = toCypher(g);
    expect(cypher).toContain("MERGE (:Person {name: 'Priya D\\'Souza'});");
    expect(cypher).toContain("MATCH (a:Person {name: 'Priya D\\'Souza'}), (b:Dish {name: 'Chicken biryani'}) MERGE (a)-[r:ORDERED]->(b) SET r += {times: 3};");
  });
});

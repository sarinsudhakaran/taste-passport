// The taste passport as a property graph, modelled the way Neo4j stores one (v3 design, screen G):
//   (:Person)-[:ORDERED ×n | :LOVED]->(:Dish)-[:TASTES]->(:Flavour)     (:Person)-[:LIKES]->(:Flavour)
//   (:Person)-[:VISITED ×n]->(:Restaurant)                              (:Person)-[:AVOIDS]->(:Allergen)<-[:CONTAINS]-(:Dish)
//   (:Person)-[:LEARNING]->(locked parts of your taste)
// It is built in the browser from mock orders; there is no database. Food rules come from the diner, never from an app.

export type Order = {
  id: string; source: string; dish: string; cuisine: string; restaurant: string; hour: number;
  flavours: string[]; allergens: string[]; diets: string[];
};
export type Rules = { diet: string; allergies: string[] };
export type Tonight = { restaurant: string; area: string; dishes: { name: string; flavours: string[]; rating?: string }[] };
export type Label = 'Person' | 'Dish' | 'Flavour' | 'Allergen' | 'Restaurant' | 'Locked';
export type GraphNode = { id: string; label: Label; caption: string; r: number; props: [string, string][] };
export type GraphEdge = [from: string, to: string, type: string];
export type Query = { key: string; label: string; cypher: string; show: string[] | null; answer: string };
export type TasteGraph = { nodes: GraphNode[]; edges: GraphEdge[]; queries: Query[]; aura: string; auraSub: string };

const times = (n: number) => `${n} ${n === 1 ? 'time' : 'times'}`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const count = <T,>(items: T[], key: (x: T) => string[]) => {
  const tally = new Map<string, number>();
  for (const item of items) for (const k of key(item)) tally.set(k, (tally.get(k) ?? 0) + 1);
  return [...tally.entries()].sort((a, b) => b[1] - a[1]);
};

/** The food rule: a listed allergen or a diet clash blocks a dish. */
export const isBlocked = (rules: Rules, o: Pick<Order, 'allergens' | 'diets'>) =>
  o.allergens.some((a) => rules.allergies.includes(a)) || (rules.diet !== '' && !o.diets.includes(rules.diet));

/** The same order can arrive from the app and from its email receipt. Count it once. */
export function dedupe(orders: Order[]) {
  const byId = new Map<string, Order & { sources: string[] }>();
  for (const o of orders) {
    const seen = byId.get(o.id);
    if (seen) seen.sources.push(o.source);
    else byId.set(o.id, { ...o, sources: [o.source] });
  }
  return [...byId.values()];
}

/** What "Review what we found" shows: favourites and tastes the diner can keep or leave out. Blocked dishes never get in. */
export function summarise(orders: Order[], rules: Rules) {
  const unique = dedupe(orders);
  const allowed = unique.filter((o) => !isBlocked(rules, o));
  const tastes = count(allowed, (o) => o.flavours).filter(([, n]) => n >= 2).slice(0, 4).map(([f]) => f);
  if (allowed.filter((o) => o.hour >= 22 || o.hour < 4).length >= 3) tastes.push('Late-night orders');
  return {
    total: unique.length,
    favourites: count(allowed, (o) => [o.dish]).slice(0, 5).map(([d]) => d),
    tastes,
    leftOut: [...new Set(unique.filter((o) => isBlocked(rules, o)).map((o) => o.dish))],
  };
}

export function buildTasteGraph(input: { name: string; passportNo: string; stamps: number; rules: Rules; orders: Order[]; tonight?: Tonight; dropped?: string[] }): TasteGraph {
  const { name, rules, tonight } = input;
  const dropped = new Set(input.dropped ?? []);
  const unique = dedupe(input.orders);
  const allowed = unique.filter((o) => !isBlocked(rules, o) && !dropped.has(o.dish));
  const tonightDishes = tonight?.dishes ?? [];
  const loved = (d: { rating?: string }) => !!d.rating?.startsWith('Loved');

  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const add = (node: GraphNode) => (nodes.some((n) => n.id === node.id) ? null : nodes.push(node));
  const link = (a: string, b: string, type: string) => {
    if (nodes.some((n) => n.id === a) && nodes.some((n) => n.id === b) && !edges.some((e) => e[0] === a && e[1] === b)) edges.push([a, b, type]);
  };

  add({ id: 'you', label: 'Person', caption: name, r: 30, props: [['name', name], ['passport', input.passportNo], ['stamps', String(input.stamps)], ['diet', rules.diet || 'not set']] });

  // Dishes: tonight's first (loved ones lead), then the most-ordered favourites. Four keeps the graph readable on a phone.
  const orderCounts = new Map(count(allowed, (o) => [o.dish]));
  const dishNames = [...new Set([...[...tonightDishes].sort((a, b) => Number(loved(b)) - Number(loved(a))).slice(0, 2).map((d) => d.name), ...orderCounts.keys()])].slice(0, 4);
  const flavoursOf = (dish: string) => tonightDishes.find((d) => d.name === dish)?.flavours ?? allowed.find((o) => o.dish === dish)?.flavours ?? [];
  for (const dish of dishNames) {
    const eaten = tonightDishes.find((d) => d.name === dish);
    const n = (orderCounts.get(dish) ?? 0) + (eaten ? 1 : 0);
    const from = [...new Set(allowed.filter((o) => o.dish === dish).flatMap((o) => o.sources))];
    const props: [string, string][] = [['name', dish], ['ordered', times(n)]];
    if (eaten?.rating) props.push(['your rating', eaten.rating.replace('; ', ' · ')]);
    props.push(['from', [...(eaten ? ['tonight'] : []), ...from].join(', ')]);
    add({ id: `dish-${dish}`, label: 'Dish', caption: dish, r: Math.min(27, 22 + n), props });
    link('you', `dish-${dish}`, eaten && loved(eaten) ? 'LOVED' : `ORDERED ×${n}`);
  }

  // Flavours: signals come from orders and from tonight (a loved dish counts double).
  const signals = new Map<string, number>();
  const bump = (f: string, n: number) => !dropped.has(f) && signals.set(f, (signals.get(f) ?? 0) + n);
  allowed.forEach((o) => o.flavours.forEach((f) => bump(f, 1)));
  tonightDishes.forEach((d) => d.flavours.forEach((f) => bump(f, loved(d) ? 2 : 1)));
  const flavours = [...signals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  for (const [f, n] of flavours) {
    const strength = n >= 6 ? 'strong' : n >= 3 ? 'medium' : 'still learning';
    add({ id: `flavour-${f}`, label: 'Flavour', caption: f, r: n >= 6 ? 24 : 22, props: [['name', f], ['strength', `${strength} · ${n} ${n === 1 ? 'signal' : 'signals'}`], ['from', 'orders and ratings']] });
    link('you', `flavour-${f}`, 'LIKES');
    for (const dish of dishNames) if (flavoursOf(dish).includes(f)) link(`dish-${dish}`, `flavour-${f}`, 'TASTES');
  }

  // Restaurants: tonight's, and the place ordered from most.
  const places = new Map(count(allowed, (o) => [o.restaurant]));
  const placeNames = [...new Set([...(tonight ? [tonight.restaurant] : []), ...places.keys()])].slice(0, 2);
  for (const place of placeNames) {
    const n = (places.get(place) ?? 0) + (tonight?.restaurant === place ? 1 : 0);
    add({ id: `place-${place}`, label: 'Restaurant', caption: place, r: 26, props: [['name', place], ['visits', String(n)], ...(tonight?.restaurant === place ? ([['area', tonight.area]] as [string, string][]) : [])] });
    link('you', `place-${place}`, `VISITED ×${n}`);
  }

  // Allergens are hard blocks set by the diner. A dish from an app that contains one is shown only as "kept away".
  const kept: string[] = [];
  for (const allergen of rules.allergies.slice(0, 2)) {
    add({ id: `allergen-${allergen}`, label: 'Allergen', caption: cap(allergen), r: 23, props: [['name', cap(allergen)], ['severity', 'hard block'], ['set by', 'you, never by an app']] });
    link('you', `allergen-${allergen}`, 'AVOIDS');
    const culprit = unique.find((o) => o.allergens.includes(allergen));
    if (culprit) {
      add({ id: `blocked-${culprit.dish}`, label: 'Dish', caption: culprit.dish, r: 21, props: [['name', culprit.dish], ['shown to you', 'never'], ['contains', allergen]] });
      link(`blocked-${culprit.dish}`, `allergen-${allergen}`, 'CONTAINS');
      kept.push(`blocked-${culprit.dish}`);
    }
  }

  // Parts of your taste the passport has no signal on yet.
  const tasted = [...allowed.flatMap((o) => o.flavours), ...tonightDishes.flatMap((d) => d.flavours)];
  const locked: [string, string, boolean][] = [
    ['Desserts', 'rate 1 dessert', tasted.includes('Sweet')],
    ['Seafood', 'order 1 seafood dish', allowed.some((o) => o.allergens.some((a) => a === 'fish' || a === 'shellfish'))],
  ];
  for (const [what, unlock, known] of locked) {
    if (known) continue;
    add({ id: `locked-${what}`, label: 'Locked', caption: `${what} ?`, r: 24, props: [['name', what], ['status', 'locked'], ['unlock', unlock]] });
    link('you', `locked-${what}`, 'LEARNING');
  }

  // Saved questions, each shown as the Cypher that answers it.
  const ids = (label: Label) => nodes.filter((n) => n.label === label && !kept.includes(n.id)).map((n) => n.id);
  const me = `(:Person {name:'${name.replace(/'/g, "\\'")}'})`;
  const liked = flavours.map(([f]) => f);
  const queries: Query[] = [
    { key: 'all', label: 'Everything', cypher: 'MATCH (n)-[r]->(m)\nRETURN n, r, m', show: null, answer: 'Everything your passport knows, and how it connects. Drag things around; it springs back.' },
  ];
  if (dishNames.length || liked.length)
    queries.push({ key: 'love', label: 'What I love', cypher: `MATCH ${me}\n -[:LOVED|ORDERED|LIKES]->(n) RETURN n`, show: ['you', ...ids('Dish'), ...ids('Flavour')], answer: liked.length ? `${list(liked)}. That is your whole personality at dinner.` : 'Your dishes so far. Flavours appear as you order and rate.' });
  const why = dishNames.map((d) => ({ d, f: flavoursOf(d).filter((f) => liked.includes(f)) })).sort((a, b) => b.f.length - a.f.length)[0];
  if (why?.f.length)
    queries.push({ key: 'why', label: `Why ${why.d}?`, cypher: `MATCH p=${me}-[:LIKES]->\n (:Flavour)<-[:TASTES]-(:Dish {name:'${why.d}'})\nRETURN p`, show: ['you', `dish-${why.d}`, ...why.f.map((f) => `flavour-${f}`)], answer: `It tastes ${list(why.f.map((f) => f.toLowerCase()))}, ${why.f.length === 1 ? 'a flavour' : 'flavours'} you like. That is why it keeps showing up for you.` });
  if (ids('Allergen').length) {
    const culprit = nodes.find((n) => kept.includes(n.id));
    queries.push({ key: 'avoid', label: 'Kept away', cypher: `MATCH ${me}-[:AVOIDS]->(a)\n <-[:CONTAINS]-(d:Dish) RETURN a, d`, show: ['you', ...ids('Allergen'), ...kept], answer: culprit ? `${culprit.caption} contains ${culprit.props[2][1]}, so it is never picked or added for you. Non-negotiable.` : `Anything with ${list(rules.allergies)} is never picked or added for you. Non-negotiable.` });
  }
  if (ids('Locked').length)
    queries.push({ key: 'locked', label: 'Still learning', cypher: `MATCH ${me}-[:LEARNING]->(x)\nRETURN x`, show: ['you', ...ids('Locked')], answer: `${ids('Locked').length === 1 ? 'One part' : 'Two parts'} of your taste ${ids('Locked').length === 1 ? 'is' : 'are'} still a mystery. ${locked.filter(([, , known]) => !known).map(([, unlock]) => cap(unlock)).join(' or ')} to unlock.` });

  return {
    nodes, edges, queries,
    aura: liked.length ? `${liked[0]} main character` : 'A blank page',
    auraSub: [...flavours.map(([f, n]) => `${f} ${n}`), ...rules.allergies.map((a) => `${a} blocked`)].join(' · ').toUpperCase() || 'ORDER AND RATE TO FILL IT IN',
  };
}

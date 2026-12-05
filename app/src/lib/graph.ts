// The taste passport as a property graph, modelled the way Neo4j would store it:
//   (:Person)-[:ORDERED {times}]->(:Dish)-[:OF_CUISINE]->(:Cuisine)
//   (:Dish)-[:SERVED_AT]->(:Restaurant)
//   (:Person)-[:LIKES {orders}]->(:Cuisine)      (:Person)-[:HAS_HABIT]->(:Habit)-[:SEEN_IN]->(:Dish)
// It lives in memory here; toCypher() writes the same graph as MERGE statements for a real Neo4j database.

export type Order = { id: string; source: string; dish: string; cuisine: string; restaurant: string; spice: 'mild' | 'medium' | 'very spicy'; hour: number };
export type Category = 'you' | 'dish' | 'cuisine' | 'place' | 'habit';
export type GraphNode = { id: string; label: string; category: Category; note: string; source: string };
export type GraphEdge = { a: string; b: string; type?: string; props?: Record<string, number> };
export type Graph = { nodes: GraphNode[]; edges: GraphEdge[]; signals: number };

const neoLabel: Record<Category, string> = { you: 'Person', dish: 'Dish', cuisine: 'Cuisine', place: 'Restaurant', habit: 'Habit' };
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function buildGraph(name: string, orders: Order[]): Graph {
  // The same order can arrive twice: from the app, and from its receipt in Gmail. Count it once.
  const byId = new Map<string, Order & { sources: string[] }>();
  for (const o of orders) {
    const seen = byId.get(o.id);
    if (seen) seen.sources.push(o.source);
    else byId.set(o.id, { ...o, sources: [o.source] });
  }
  const unique = [...byId.values()];

  const nodes = new Map<string, GraphNode & { times: number; sources: Set<string> }>();
  const edges = new Map<string, GraphEdge>();
  // MERGE: create the node or relationship if it is new, otherwise update it.
  const mergeNode = (id: string, label: string, category: Category, sources: string[]) => {
    const node = nodes.get(id) ?? { id, label, category, note: '', source: '', times: 0, sources: new Set<string>() };
    node.times += 1;
    sources.forEach((s) => node.sources.add(s));
    nodes.set(id, node);
    return node;
  };
  const mergeEdge = (a: string, b: string, type: string, count?: string) => {
    const key = `${a}|${type}|${b}`;
    const edge = edges.get(key) ?? { a, b, type };
    if (count) edge.props = { [count]: (edge.props?.[count] ?? 0) + 1 };
    edges.set(key, edge);
  };

  nodes.set('you', { id: 'you', label: name, category: 'you', note: '', source: '', times: 0, sources: new Set() });
  for (const o of unique) {
    const dish = `dish-${o.dish}`;
    const cuisine = `cuisine-${o.cuisine}`;
    const place = `place-${o.restaurant}`;
    mergeNode(dish, o.dish, 'dish', o.sources);
    mergeNode(cuisine, o.cuisine, 'cuisine', o.sources);
    mergeNode(place, o.restaurant, 'place', o.sources);
    mergeEdge('you', dish, 'ORDERED', 'times');
    mergeEdge(dish, cuisine, 'OF_CUISINE');
    mergeEdge(dish, place, 'SERVED_AT');
  }

  // Derived taste: cuisines that make up a fifth or more of all orders, and habits the orders show.
  const total = unique.length;
  const habit = (key: string, label: string, note: string, dish?: string) => {
    const node = mergeNode(`habit-${key}`, label, 'habit', []);
    node.note = note;
    mergeEdge('you', node.id, 'HAS_HABIT');
    if (dish) mergeEdge(node.id, dish, 'SEEN_IN');
  };
  for (const node of [...nodes.values()]) if (node.category === 'cuisine' && node.times / total >= 0.2) edges.set(`you|LIKES|${node.id}`, { a: 'you', b: node.id, type: 'LIKES', props: { orders: node.times } });
  if (total) {
    const hot = unique.filter((o) => o.spice === 'very spicy').length;
    const late = unique.filter((o) => o.hour >= 22 || o.hour < 4).length;
    const regular = [...nodes.values()].filter((n) => n.category === 'dish').sort((a, b) => b.times - a.times)[0];
    if (hot / total >= 0.4) habit('heat', 'Loves heat', `${hot} of your ${plural(total, 'order')} were very spicy.`);
    if (late >= 3) habit('late', 'Late-night orders', `${plural(late, 'order')} placed after 10 pm.`);
    if (regular && regular.times >= 3) habit('regular', 'Has a regular', `You keep coming back to ${regular.label}.`, regular.id);
  }

  for (const node of nodes.values()) {
    const from = [...node.sources].join(', ');
    node.source = node.category === 'you' ? 'Your passport' : node.category === 'habit' ? 'Worked out from your orders' : from;
    if (node.category === 'you') node.note = total ? `Built from ${plural(total, 'order')}.` : 'Connect a source to start your passport.';
    if (node.category === 'dish') node.note = `Ordered ${plural(node.times, 'time')}.`;
    if (node.category === 'cuisine') node.note = `${plural(node.times, 'order')} of ${node.label} food.`;
    if (node.category === 'place') node.note = `${plural(node.times, 'order')} from here.`;
  }
  return { nodes: [...nodes.values()].map(({ id, label, category, note, source }) => ({ id, label, category, note, source })), edges: [...edges.values()], signals: total };
}

/** How one relationship reads in Cypher pattern form, e.g. (Priya)-[:ORDERED ×4]->(Masala dosa). */
export function pattern(graph: Pick<Graph, 'nodes'>, e: GraphEdge) {
  const label = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id;
  const count = e.props ? ` ×${Object.values(e.props)[0]}` : '';
  return `(${label(e.a)})-[:${e.type}${count}]->(${label(e.b)})`;
}

/** The same graph as Cypher, ready to run against a Neo4j database. */
export function toCypher(graph: Graph) {
  const quote = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  const ref = (id: string) => {
    const n = graph.nodes.find((x) => x.id === id)!;
    return `(:${neoLabel[n.category]} {name: ${quote(n.label)}})`;
  };
  const lines = graph.nodes.map((n) => `MERGE (:${neoLabel[n.category]} {name: ${quote(n.label)}});`);
  for (const e of graph.edges) {
    const set = e.props ? ` SET r += {${Object.entries(e.props).map(([k, v]) => `${k}: ${v}`).join(', ')}}` : '';
    lines.push(`MATCH (a${ref(e.a).slice(1)}, (b${ref(e.b).slice(1)} MERGE (a)-[r:${e.type}]->(b)${set};`);
  }
  return lines.join('\n');
}

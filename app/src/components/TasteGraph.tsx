import { useEffect, useMemo, useRef, useState } from 'react';
import type { Dish, Passport } from '../data/mock';
import { pattern, type GraphEdge, type GraphNode } from '../lib/graph';

type Placed = GraphNode & { x: number; y: number; vx: number; vy: number };
const W = 320, H = 440, CX = 160, CY = 220;
const clampX = (x: number) => Math.max(62, Math.min(W - 62, x));
const clampY = (y: number) => Math.max(24, Math.min(H - 36, y));

/** A force-directed view of a node-and-relationship graph. New nodes pop in near the centre; old ones keep their place. */
export function GraphView({ graph, compact = false }: { graph: { nodes: GraphNode[]; edges: GraphEdge[] }; compact?: boolean }) {
  const [nodes, setNodes] = useState<Placed[]>([]);
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState('you');
  const [iteration, setIteration] = useState(0);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<string | null>(null);
  const nodesRef = useRef<Placed[]>([]);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const next = graph.nodes.map((n, i) => {
      const old = nodesRef.current.find((x) => x.id === n.id);
      const angle = i * 2.4;
      const reach = still ? 60 + (i % 3) * 40 : 30;
      return { ...n, x: old?.x ?? (n.id === 'you' ? CX : clampX(CX + Math.cos(angle) * reach)), y: old?.y ?? (n.id === 'you' ? CY : clampY(CY + Math.sin(angle) * reach)), vx: 0, vy: 0 };
    });
    nodesRef.current = next;
    setNodes(next);
    setIteration((x) => x + 1);
  }, [graph, still]);

  useEffect(() => {
    if (still) return;
    let frame = 0, calm = 0;
    const tick = () => {
      const next = nodesRef.current.map((n) => ({ ...n }));
      for (let i = 0; i < next.length; i++)
        for (let j = i + 1; j < next.length; j++) {
          const a = next[i], b = next[j];
          const dx = b.x - a.x || 0.1, dy = b.y - a.y || 0.1;
          const d = Math.max(10, Math.hypot(dx, dy));
          const force = 1500 / (d * d);
          a.vx -= (dx / d) * force; a.vy -= (dy / d) * force;
          b.vx += (dx / d) * force; b.vy += (dy / d) * force;
        }
      graph.edges.forEach((e) => {
        const a = next.find((n) => n.id === e.a), b = next.find((n) => n.id === e.b);
        if (!a || !b) return;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.max(1, Math.hypot(dx, dy));
        const f = (d - 80) * 0.012;
        a.vx += (dx / d) * f; a.vy += (dy / d) * f;
        b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
      });
      let energy = 0;
      next.forEach((n) => {
        if (drag.current === n.id) return void (n.vx = n.vy = 0);
        n.vx = (n.vx + (CX - n.x) * 0.002) * 0.82;
        n.vy = (n.vy + (CY - n.y) * 0.002) * 0.82;
        n.x = clampX(n.x + n.vx);
        n.y = clampY(n.y + n.vy);
        energy = Math.max(energy, Math.abs(n.vx) + Math.abs(n.vy));
      });
      nodesRef.current = next;
      setNodes(next);
      calm = energy < 0.06 ? calm + 1 : 0;
      if (calm < 20) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [graph.edges, iteration, still]);

  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const m = svg.current?.getScreenCTM();
    if (!drag.current || !svg.current || !m) return;
    const p = svg.current.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const pos = p.matrixTransform(m.inverse());
    const next = nodesRef.current.map((n) => (n.id === drag.current ? { ...n, x: clampX(pos.x), y: clampY(pos.y), vx: 0, vy: 0 } : n));
    nodesRef.current = next;
    setNodes(next);
  };
  const drop = () => {
    drag.current = null;
    setIteration((x) => x + 1);
  };
  const rearrange = () => {
    const next = nodesRef.current.map((n, i) => ({ ...n, x: 50 + ((i * 89) % 220), y: 40 + ((i * 137) % 350), vx: 0, vy: 0 }));
    nodesRef.current = next;
    setNodes(next);
    setIteration((x) => x + 1);
  };

  const shown = (n: GraphNode) => filter === 'all' || n.category === 'you' || n.category === filter;
  const active = nodes.find((n) => n.id === selected) || nodes[0];
  // With a couple of dozen nodes, naming every one is unreadable: name the big picture, and the neighbourhood of whatever is tapped.
  const near = (n: GraphNode) => selected !== 'you' && graph.edges.some((e) => (e.a === selected && e.b === n.id) || (e.b === selected && e.a === n.id));
  const named = (n: GraphNode) => n.id === 'you' || n.id === selected || near(n) || filter === n.category || (filter === 'all' && (n.category === 'cuisine' || n.category === 'habit' || nodes.length <= 12));
  const links = active ? graph.edges.filter((e) => e.type && (e.a === active.id || e.b === active.id)) : [];
  return (
    <>
      {!compact && <div className="chips graph-filters">
        {['all', 'cuisine', 'dish', 'place', 'habit'].map((f) => (
          <button key={f} className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>}
      <div className="graph">
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Interactive taste graph. Use the node buttons below for keyboard access." onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}>
          {graph.edges.map((e) => {
            const a = nodes.find((n) => n.id === e.a), b = nodes.find((n) => n.id === e.b);
            if (!a || !b) return null;
            const lit = (selected === a.id || selected === b.id) && shown(a) && shown(b);
            return <line key={`${e.a}-${e.type}-${e.b}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={`graph-line ${lit ? 'lit' : ''}`} />;
          })}
          {nodes.map((n) => {
            const r = n.id === 'you' ? 20 : n.category === 'dish' ? 9 : 12;
            return (
              <g
                key={n.id}
                opacity={shown(n) ? 1 : 0.18}
                onPointerDown={(e) => {
                  drag.current = n.id;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setSelected(n.id);
                }}
                style={{ cursor: 'grab', touchAction: 'none' }}
              >
                <circle cx={n.x} cy={n.y} r={r} className={`node node-pop ${n.category} ${selected === n.id ? 'node-selected' : ''}`} />
                {named(n) && (
                  <text x={n.x} y={n.y + r + 12} textAnchor="middle">
                    {n.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      {!compact && <button className="text-button" onClick={rearrange}>
        Re-arrange graph
      </button>}
      {!compact && active && (
        <div className="graph-detail" aria-live="polite">
          <span className="mono">
            {active.category.toUpperCase()} · {active.source}
          </span>
          <strong>{active.label}</strong>
          <p>{active.note}</p>
          {links.slice(0, 6).map((e) => (
            <code key={`${e.a}-${e.type}-${e.b}`}>{pattern(graph, e)}</code>
          ))}
          {links.length > 6 && <p>and {links.length - 6} more relationships.</p>}
        </div>
      )}
      {!compact && <div className="node-buttons" aria-label="Graph nodes">
        {nodes.filter(shown).map((n) => (
          <button className="chip" key={n.id} onClick={() => setSelected(n.id)} aria-pressed={selected === n.id}>
            {n.label}
          </button>
        ))}
      </div>}
    </>
  );
}

/** The passport graph at the table: the diner's food rules, tonight's dishes and their ratings. */
export function TasteGraph({ passport, cart, rated }: { passport: Passport; cart: { dish: Dish; guestId: string }[]; rated: Record<string, string> }) {
  const graph = useMemo(() => {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const add = (id: string, label: string, category: GraphNode['category'], note: string, source: string) => {
      if (!nodes.some((n) => n.id === id)) nodes.push({ id, label, category, note, source });
    };
    const connect = (a: string, b: string, type: string) => {
      if (!edges.some((e) => e.a === a && e.b === b)) edges.push({ a, b, type });
    };
    add('you', passport.name, 'you', 'Your food rules and orders build this map.', 'Your passport');
    if (passport.spice) { add('spice', `${passport.spice} spice`, 'habit', `You like it ${passport.spice}.`, 'Saved passport'); connect('you', 'spice', 'HAS_HABIT'); }
    if (passport.diet) { add('diet', passport.diet, 'habit', `You eat ${passport.diet}.`, 'Food rules'); connect('you', 'diet', 'FOLLOWS'); }
    passport.allergies.forEach((a) => { add(`allergy-${a}`, `No ${a}`, 'habit', `You asked to avoid ${a}.`, 'Food rules'); connect('you', `allergy-${a}`, 'AVOIDS'); });
    passport.cuisines.forEach((c) => { add(`cuisine-${c}`, c, 'cuisine', 'This cuisine is saved in your passport.', 'Saved passport'); connect('you', `cuisine-${c}`, 'LIKES'); });
    cart.forEach((entry, index) => {
      if (entry.guestId !== passport.id) return;
      const { dish } = entry;
      const detail = rated[String(index)];
      add(`cuisine-${dish.cuisine}`, dish.cuisine, 'cuisine', `You ordered ${dish.name}, a ${dish.cuisine} dish.`, 'Your table order');
      add(`dish-${dish.id}`, dish.name, 'dish', `You ordered ${dish.name}.${detail ? ` Your rating: ${detail}.` : ''}`, detail ? 'Your table order · your rating' : 'Your table order');
      connect('you', `dish-${dish.id}`, 'ORDERED');
      connect(`dish-${dish.id}`, `cuisine-${dish.cuisine}`, 'OF_CUISINE');
    });
    return { nodes, edges };
  }, [passport, cart, rated]);
  return <GraphView graph={graph} />;
}

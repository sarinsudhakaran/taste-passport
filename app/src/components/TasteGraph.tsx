import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { GraphNode, Label, TasteGraph as Graph } from '../lib/graph';

// Screen G of the v3 design: a Neo4j-style graph with saved Cypher questions, labelled relationships and springy nodes.
const W = 342, H = 300, CX = 171, CY = 150;
const LOOK: Record<Label, { fill: string; ring: string }> = {
  Person: { fill: '#F4F1EA', ring: '#E3C38B' }, Dish: { fill: '#F2A07B', ring: '#C9774F' }, Flavour: { fill: '#7FE0B0', ring: '#4FAE82' },
  Allergen: { fill: '#FF8A7A', ring: '#C95A4C' }, Restaurant: { fill: '#9DB4FF', ring: '#6E86D1' }, Locked: { fill: 'transparent', ring: '#8A8781' },
};
type Body = GraphNode & { x: number; y: number; vx: number; vy: number };

export function TasteGraph({ graph }: { graph: Graph }) {
  const [q, setQ] = useState('all');
  const [sel, setSel] = useState('');
  const [copied, setCopied] = useState(false);
  const [touched, setTouched] = useState(false);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; sx: number; sy: number; moved: boolean } | null>(null);
  const suppress = useRef(false);
  const raf = useRef(0);

  const bodies = useMemo<Body[]>(
    () => graph.nodes.map((n, i) => ({ ...n, x: n.id === 'you' ? CX : CX + Math.cos(i * 2.39996) * 95, y: n.id === 'you' ? CY : CY + Math.sin(i * 2.39996) * 95, vx: 0, vy: 0 })),
    [graph],
  );
  const by = useMemo(() => Object.fromEntries(bodies.map((n) => [n.id, n])), [bodies]);

  const step = () => {
    for (const n of bodies) { n.vx += (CX - n.x) * 0.0015; n.vy += (CY - n.y) * 0.0015; }
    for (let i = 0; i < bodies.length; i++)
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j], dx = b.x - a.x || 0.1, dy = b.y - a.y || 0.1, d2 = Math.max(dx * dx + dy * dy, 25), d = Math.sqrt(d2);
        const f = Math.min(2.2, 1400 / d2), fx = (dx / d) * f, fy = (dy / d) * f;
        a.vx -= fx; a.vy -= fy; b.vx += fx; b.vy += fy;
      }
    for (const [p, t, type] of graph.edges) {
      const a = by[p], b = by[t], dx = b.x - a.x, dy = b.y - a.y, d = Math.max(1, Math.hypot(dx, dy));
      const rest = type === 'LEARNING' ? 120 : p === 'you' ? 100 : 70, f = (d - rest) * 0.012;
      a.vx += (dx / d) * f; a.vy += (dy / d) * f; b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
    }
    let energy = 0;
    for (const n of bodies) {
      if (drag.current?.id === n.id) { n.vx = n.vy = 0; continue; }
      n.vx *= 0.84; n.vy *= 0.84;
      const nx = n.x + n.vx, ny = n.y + n.vy;
      n.x = Math.max(n.r, Math.min(W - n.r, nx)); n.y = Math.max(n.r, Math.min(H - n.r, ny));
      if (n.x !== nx) n.vx = 0;
      if (n.y !== ny) n.vy = 0;
      energy += Math.abs(n.vx) + Math.abs(n.vy);
    }
    return energy;
  };
  const start = () => {
    if (raf.current) return;
    const tick = () => {
      raf.current = 0;
      const energy = step();
      redraw();
      if (energy > 0.25 || drag.current) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => {
    // Reduced motion: lay the graph out at once instead of animating it into place.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { for (let i = 0; i < 400; i++) step(); redraw(); }
    else start();
    return () => { cancelAnimationFrame(raf.current); raf.current = 0; };
  }, [bodies]);

  const query = graph.queries.find((x) => x.key === q) ?? graph.queries[0];
  const lit = (id: string) => !query.show || query.show.includes(id);
  const visible = bodies.filter((n) => lit(n.id));
  const rels = graph.edges.filter(([a, b]) => lit(a) && lit(b)).length;
  const counts = visible.reduce<Partial<Record<Label, number>>>((c, n) => ({ ...c, [n.label]: (c[n.label] ?? 0) + 1 }), {});
  const picked = by[sel];

  const move = (e: React.PointerEvent) => {
    const d = drag.current, el = stage.current;
    if (!d || !el) return;
    const r = el.getBoundingClientRect(), n = by[d.id];
    if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 4) d.moved = true;
    n.x = Math.max(n.r, Math.min(W - n.r, ((e.clientX - r.left) / r.width) * W));
    n.y = Math.max(n.r, Math.min(H - n.r, ((e.clientY - r.top) / r.height) * H));
    setTouched(true);
    start();
  };
  const drop = () => {
    if (!drag.current) return;
    suppress.current = drag.current.moved;
    drag.current = null;
    start();
  };
  const shake = () => {
    bodies.forEach((n, i) => { n.vx = Math.cos(i * 2.39996) * 14; n.vy = Math.sin(i * 2.39996) * 14; });
    setTouched(true);
    start();
  };
  const share = () => navigator.clipboard?.writeText(`My food aura: ${graph.aura}. ${graph.auraSub}`).then(() => setCopied(true), () => setCopied(false));

  return (
    <>
      <div className="fp-leather aura">
        <span>
          <span className="mono" style={{ color: '#A08560' }}>YOUR FOOD AURA</span>
          <span className="fp-aura">{graph.aura}</span>
          <span className="mono" style={{ fontSize: 10, color: '#A09D96' }}>{graph.auraSub}</span>
        </span>
        <button type="button" className="add" onClick={share}>{copied ? 'COPIED' : 'SHARE MY AURA'}</button>
      </div>
      <div className="queries">
        {graph.queries.map((x) => (
          <button type="button" key={x.key} className={`pill ${q === x.key ? 'on' : ''}`} aria-pressed={q === x.key} onClick={() => { setQ(x.key); setSel(''); }}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="console">
        <span className="mono cypher"><span style={{ color: '#E3C38B' }}>$ </span>{query.cypher}</span>
        <span className="mono" style={{ fontSize: 10, color: '#7FE0B0' }}>{visible.length} nodes, {rels} {rels === 1 ? 'relationship' : 'relationships'}</span>
      </div>
      <div className="stage" ref={stage} onPointerMove={move} onPointerUp={drop} onPointerLeave={drop} onPointerCancel={drop} role="group" aria-label="Taste graph. Drag circles to move them.">
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <defs>
            {['#FF8A7A', '#4A4844', '#E3C38B', '#5E5B56'].map((c) => (
              <marker key={c} id={`arrow-${c.slice(1)}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z" fill={c} /></marker>
            ))}
          </defs>
          {graph.edges.map(([a, b, type]) => {
            const A = by[a], B = by[b], dx = B.x - A.x, dy = B.y - A.y, len = Math.max(1, Math.hypot(dx, dy)), ux = dx / len, uy = dy / len;
            const x1 = A.x + ux * A.r, y1 = A.y + uy * A.r, x2 = B.x - ux * (B.r + 2), y2 = B.y - uy * (B.r + 2);
            const on = lit(a) && lit(b), hot = (sel && (a === sel || b === sel)) || (query.show && on);
            const red = type === 'AVOIDS' || type === 'CONTAINS', ghost = type === 'LEARNING';
            const color = red ? '#FF8A7A' : ghost ? '#4A4844' : hot ? '#E3C38B' : '#5E5B56';
            return (
              <g key={`${a}-${b}`} opacity={on ? 1 : 0.12}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={hot && !red ? 2 : 1.5} markerEnd={`url(#arrow-${color.slice(1)})`} className={hot && !red && !ghost ? 'fp-flow' : ''} />
                <text x={(x1 + x2) / 2} y={(y1 + y2) / 2} className="rel" fill={hot ? '#F3DDB0' : '#8A8781'}>{type}</text>
              </g>
            );
          })}
        </svg>
        {bodies.map((n) => {
          const chosen = sel === n.id, on = lit(n.id), locked = n.label === 'Locked', dragging = drag.current?.id === n.id;
          return (
            <button
              type="button"
              key={n.id}
              className="node"
              aria-pressed={chosen}
              aria-label={`${locked ? 'Locked' : n.label}: ${n.props[0][1]}`}
              onPointerDown={(e) => { drag.current = { id: n.id, sx: e.clientX, sy: e.clientY, moved: false }; start(); }}
              onClick={() => { if (suppress.current) return void (suppress.current = false); setSel(chosen ? '' : n.id); }}
              style={{
                left: `${((n.x - n.r) / W) * 100}%`, top: `${((n.y - n.r) / H) * 100}%`, width: `${((n.r * 2) / W) * 100}%`,
                border: `${chosen ? 3 : locked ? 1.5 : 2}px ${locked ? 'dashed' : 'solid'} ${chosen ? '#FFFFFF' : LOOK[n.label].ring}`,
                background: LOOK[n.label].fill, color: locked ? '#A09D96' : '#0A0A0B', opacity: on ? 1 : 0.18,
                boxShadow: `0 0 ${locked ? 0 : chosen || dragging ? 18 : on && query.show ? 10 : 0}px ${LOOK[n.label].fill}`, transform: `scale(${dragging ? 1.12 : 1})`,
              }}
            >
              {n.id === 'you' && <span className="fp-halo" />}
              {n.caption}
            </button>
          );
        })}
        <button type="button" className="shake" onClick={shake} aria-label="Shake the graph">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#E3C38B" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4" /></svg>
        </button>
        <span className="mono hint" style={{ opacity: touched ? 0 : 1 }}>DRAG ANYTHING · TAP FOR DETAILS</span>
      </div>
      <div className="card detail" aria-live="polite">
        {picked ? (
          <>
            <div className="detail-head">
              <span className="tag" style={{ background: picked.label === 'Locked' ? '#8A8781' : LOOK[picked.label].fill }}>:{picked.label}</span>
              <span className="detail-name">{picked.props[0][1]}</span>
            </div>
            {picked.props.slice(1).map(([k, v]) => (
              <div className="prop" key={k}><span className="mono">{k.toUpperCase()}</span><span>{v}</span></div>
            ))}
          </>
        ) : (
          <>
            <span className="answer">{query.answer}</span>
            <div className="legend">
              {(Object.keys(counts) as Label[]).map((k) => (
                <span key={k} className="tag" style={{ background: LOOK[k].fill, color: k === 'Locked' ? '#A09D96' : '#0A0A0B', border: `1px ${k === 'Locked' ? 'dashed' : 'solid'} ${LOOK[k].ring}` }}>{k} ({counts[k]})</span>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Dish, Passport } from '../data/mock';

type Entry = { dish: Dish; guestId: string };
type Node = { id: string; label: string; category: string; note: string; source: string; x: number; y: number; vx: number; vy: number };
type Edge = { a: string; b: string };

export function TasteGraph({ passport, cart, rated }: { passport: Passport; cart: Entry[]; rated: Record<string, string> }) {
  const graph = useMemo(() => {
    const nodes: Node[] = [];
    const edges: Edge[] = [];
    const add = (id: string, label: string, category: string, note: string, source: string) => {
      if (nodes.some(n => n.id === id)) return;
      const angle = nodes.length * 2.4;
      nodes.push({ id, label, category, note, source, x: 160 + Math.cos(angle) * 75, y: 180 + Math.sin(angle) * 75, vx: 0, vy: 0 });
    };
    const connect = (a: string, b: string) => { if (!edges.some(e => e.a === a && e.b === b)) edges.push({ a, b }); };
    add('you', passport.name, 'you', 'Your answers and orders build this map.', 'Your passport');
    if (passport.spice) { add('spice', `${passport.spice} spice`, 'habit', `You chose ${passport.spice} in your food rules.`, 'Food rules'); connect('you', 'spice'); }
    if (passport.diet) { add('diet', passport.diet, 'habit', `You chose ${passport.diet} in your food rules.`, 'Food rules'); connect('you', 'diet'); }
    passport.allergies.forEach(a => { add(`allergy-${a}`, `No ${a}`, 'habit', `You asked to avoid ${a}.`, 'Food rules'); connect('you', `allergy-${a}`); });
    passport.cuisines.forEach(c => { add(`cuisine-${c}`, c, 'cuisine', `This cuisine is saved in your passport.`, 'Saved passport'); connect('you', `cuisine-${c}`); });
    cart.forEach((entry, index) => {
      if (entry.guestId !== passport.id) return;
      const { dish } = entry;
      const cuisineId = `cuisine-${dish.cuisine}`;
      add(cuisineId, dish.cuisine, 'cuisine', `You ordered ${dish.name}, a ${dish.cuisine} dish.`, 'Your table order');
      connect('you', cuisineId);
      const detail = rated[String(index)];
      add(`dish-${dish.id}`, dish.name, 'dish', `You ordered ${dish.name}.${detail ? ` Your rating: ${detail}.` : ''}`, detail ? 'Your table order · your rating' : 'Your table order');
      connect(cuisineId, `dish-${dish.id}`);
      if (passport.spice && dish.spice === passport.spice) connect('spice', `dish-${dish.id}`);
    });
    return { nodes, edges };
  }, [passport, cart, rated]);
  const [nodes, setNodes] = useState(graph.nodes);
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState('you');
  const [iteration, setIteration] = useState(0);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<string | null>(null);
  const nodesRef = useRef(nodes);
  useEffect(() => { nodesRef.current = graph.nodes; setNodes(graph.nodes); setIteration(x => x + 1); }, [graph]);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0, still = 0;
    const tick = () => {
      const next = nodesRef.current.map(n => ({ ...n }));
      for (let i = 0; i < next.length; i++) for (let j = i + 1; j < next.length; j++) {
        const a = next[i], b = next[j]; const dx = b.x - a.x || 0.1, dy = b.y - a.y || 0.1; const d = Math.max(10, Math.hypot(dx, dy)); const force = 1000 / (d * d);
        a.vx -= dx / d * force; a.vy -= dy / d * force; b.vx += dx / d * force; b.vy += dy / d * force;
      }
      graph.edges.forEach(e => { const a = next.find(n => n.id === e.a), b = next.find(n => n.id === e.b); if (!a || !b) return; const dx = b.x-a.x, dy = b.y-a.y, d = Math.max(1, Math.hypot(dx,dy)); const f = (d - 85) * .012; a.vx += dx/d*f; a.vy += dy/d*f; b.vx -= dx/d*f; b.vy -= dy/d*f; });
      let energy = 0;
      next.forEach(n => { if (drag.current === n.id) { n.vx = 0; n.vy = 0; return; } n.vx = (n.vx + (160-n.x)*.002)*.82; n.vy = (n.vy + (180-n.y)*.002)*.82; n.x = Math.max(55,Math.min(265,n.x+n.vx)); n.y = Math.max(28,Math.min(325,n.y+n.vy)); energy = Math.max(energy,Math.abs(n.vx)+Math.abs(n.vy)); });
      nodesRef.current = next; setNodes(next); still = energy < .06 ? still + 1 : 0; if (still < 20) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame);
  }, [graph.edges, iteration]);
  const move = (e: React.PointerEvent<SVGSVGElement>) => { if (!drag.current || !svg.current) return; const p = svg.current.createSVGPoint(); p.x=e.clientX;p.y=e.clientY;const m=svg.current.getScreenCTM();if(!m)return;const pos=p.matrixTransform(m.inverse());const next=nodesRef.current.map(n=>n.id===drag.current?{...n,x:Math.max(55,Math.min(265,pos.x)),y:Math.max(28,Math.min(325,pos.y)),vx:0,vy:0}:n);nodesRef.current=next;setNodes(next); };
  const active=nodes.find(n=>n.id===selected) || nodes[0];
  const rearrange=()=>{const next=nodesRef.current.map((n,i)=>({...n,x:70+(i*89)%180,y:45+(i*137)%260,vx:0,vy:0}));nodesRef.current=next;setNodes(next);setIteration(x=>x+1)};
  return <>
    <div className="chips graph-filters">{['all','cuisine','dish','place','habit'].map(f=><button key={f} className={`chip ${filter===f?'active':''}`} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div>
    <div className="graph"><svg ref={svg} viewBox="0 0 320 360" role="img" aria-label="Interactive taste graph. Use the node buttons below for keyboard access." onPointerMove={move} onPointerUp={()=>{drag.current=null;setIteration(x=>x+1)}} onPointerCancel={()=>{drag.current=null;setIteration(x=>x+1)}}>
      {graph.edges.map(e=>{const a=nodes.find(n=>n.id===e.a),b=nodes.find(n=>n.id===e.b);if(!a||!b)return null;const visible=filter==='all'||a.category===filter||b.category===filter;const lit=selected===a.id||selected===b.id;return <line key={`${e.a}-${e.b}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={`graph-line ${lit&&visible?'lit':''}`}/>})}
      {nodes.map(n=><g key={n.id} opacity={filter==='all'||n.category==='you'||n.category===filter?1:.22} onPointerDown={e=>{drag.current=n.id;e.currentTarget.setPointerCapture(e.pointerId);setSelected(n.id)}} style={{cursor:'grab',touchAction:'none'}}><circle cx={n.x} cy={n.y} r={n.id==='you'?22:15} className={`node ${n.category} ${selected===n.id?'node-selected':''}`}/><text x={n.x} y={n.y+31} textAnchor="middle">{n.label}</text></g>)}
    </svg></div>
    <button className="text-button" onClick={rearrange}>Re-arrange graph</button>
    <div className="node-buttons" aria-label="Graph nodes">{nodes.filter(n=>filter==='all'||n.category==='you'||n.category===filter).map(n=><button className="chip" key={n.id} onClick={()=>setSelected(n.id)} aria-pressed={selected===n.id}>{n.label}</button>)}</div>
    {active&&<div className="graph-detail"><span className="mono">{active.category.toUpperCase()} · {active.source}</span><strong>{active.label}</strong><p>{active.note}</p></div>}
  </>;
}

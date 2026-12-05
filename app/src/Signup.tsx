import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { menu, restaurant } from './data/mock';
import { signupOrders, sources } from './data/orders';
import { buildTasteGraph, summarise, type Rules, type Tonight } from './lib/graph';
import { track } from './lib/analytics';
import { TasteGraph } from './components/TasteGraph';

// "Save my passport", following the Food Passport v3 design: S1 name and number, S2 fetch your taste,
// S3 review and save, S4 passport saved, G taste graph. Reached from a table after the order is sent, or from /signup.
type Saved = { name: string; phone: string; verified: boolean; picked: string[]; fetched: boolean; dropped: string[]; saved: boolean };
const KEY = 'taste-passport-signup';
const TABLE = 'taste-passport-v2';
const blank: Saved = { name: '', phone: '', verified: false, picked: ['Zomato', 'Swiggy'], fetched: false, dropped: [], saved: false };
const read = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}');
  } catch {
    return {};
  }
};
const title = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());
const and = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

/** Tonight's table, if this browser has one: who is saving, their food rules, and what they ordered and rated. */
function tableContext() {
  const table = read(TABLE);
  const host = table.members?.[0];
  if (!host) return null;
  const ids = [...new Set<string>((table.sent ?? []).map((s: { dishId: string }) => s.dishId))];
  const dishes = ids.flatMap((id, i) => {
    const d = menu.find((m) => m.id === id);
    if (!d) return [];
    const flavours = [...d.traits.filter((t) => t !== 'house').map(title), d.spice === 'very spicy' ? 'Spicy' : d.spice === 'mild' ? 'Mild' : '', /tandoori|tikka/i.test(d.name) ? 'Smoky' : ''];
    return [{ name: title(d.name), flavours: [...new Set(flavours.filter(Boolean))], rating: table.rated?.[String(i)] as string | undefined }];
  });
  return {
    name: host.name === 'You' ? '' : (host.name as string),
    phone: (table.phone ?? '') as string,
    holder: !!host.holder,
    spice: (host.spice ?? '') as string,
    rules: { diet: host.diet ?? '', allergies: host.allergies ?? [] } as Rules,
    rated: Object.keys(table.rated ?? {}).length > 0,
    tonight: dishes.length ? ({ restaurant: restaurant.name, area: restaurant.location.split(',')[0], dishes } as Tonight) : undefined,
  };
}

const Arrow = () => (
  <span className="ck">
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M4 9h10M10 5l4 4-4 4" stroke="#E3C38B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </span>
);

export function Signup() {
  const navigate = useNavigate();
  const step = useLocation().pathname.split('/')[2] || '';
  const table = useMemo(tableContext, []);
  const [saved, setSaved] = useState<Saved>(() => ({ ...blank, ...read(KEY) }));
  const [name, setName] = useState(saved.name || table?.name || '');
  const [phone, setPhone] = useState(saved.phone || table?.phone || '');
  const [code, setCode] = useState('');
  const [asking, setAsking] = useState<'name' | 'code'>('name');
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<'pick' | 'fetching' | 'done'>('pick');
  const [ok, setOk] = useState(false);
  const timer = useRef(0);

  useEffect(() => localStorage.setItem(KEY, JSON.stringify(saved)), [saved]);
  useEffect(() => {
    if (!step) window.location.replace('/signup/index.html'); // the static landing page
    else track('signup_step_viewed', { step });
    window.scrollTo(0, 0);
  }, [step]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // A passport loaded at the table with an OTP is already issued: it can be seen without saving again.
  const holder = !!table?.holder && !saved.saved;
  const who = saved.name || table?.name || 'You';
  const rules = table?.rules ?? { diet: '', allergies: [] };
  const tonight = table?.tonight;
  const orders = useMemo(() => (saved.fetched ? signupOrders.filter((o) => saved.picked.includes(o.source)) : []), [saved.fetched, saved.picked]);
  const found = useMemo(() => summarise(orders, rules), [orders, rules]);
  const kept = (items: string[]) => items.filter((x) => !saved.dropped.includes(x));
  const passportNo = `FP·${(saved.phone || table?.phone || '0001').slice(-4)}`;
  const stamps = (tonight ? 1 : 0) + (saved.fetched ? saved.picked.length : 0);
  const rulesLine = !table ? 'no food rules yet, set at your first table' : `${rules.diet || 'no diet set'}, ${rules.allergies.length ? `no ${and(rules.allergies)}` : 'no allergies'}${table?.spice ? `, ${table.spice}` : ''}`;
  const graph = useMemo(
    () => buildTasteGraph({ name: who, passportNo, stamps, rules, orders, tonight, dropped: saved.dropped }),
    [who, passportNo, stamps, rules, orders, tonight, saved.dropped],
  );

  // Nothing is fetched before the number is verified, and there is no passport to see before it is saved.
  const view = !saved.verified && !holder ? 'save' : !saved.saved && !holder && (step === 'passport' || step === 'graph') ? 'review' : step;
  const go = (next: string) => navigate(`/signup/${next}`);
  const toggle = (key: 'picked' | 'dropped', value: string) =>
    setSaved((s) => ({ ...s, [key]: s[key].includes(value) ? s[key].filter((x) => x !== value) : [...s[key], value] }));

  const bars = (n: number, backTo: string) => (
    <div className="bar">
      <Link className="back" to={backTo} aria-label="Back" onClick={() => setAsking('name')}>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M12 4l-6 6 6 6" stroke="#F4F1EA" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </Link>
      <div className="steps" role="img" aria-label={`Step ${n} of 3`}>
        {[1, 2, 3].map((i) => <span key={i} style={{ background: i <= n ? '#E3C38B' : '#2A2A2F' }} />)}
      </div>
      <span style={{ width: 32 }} />
    </div>
  );
  const pills = (items: string[]) => (
    <div className="pills">
      {items.map((x) => {
        const on = !saved.dropped.includes(x);
        return <button type="button" key={x} className={`pill ${on ? 'on' : 'x'}`} aria-pressed={on} onClick={() => toggle('dropped', x)}>{x}</button>;
      })}
    </div>
  );

  let content: React.ReactNode = null;
  if (view === 'save')
    content = asking === 'name' ? (
      <>
        {bars(1, table ? '/screen/6.1' : '/signup')}
        <div className="head"><span className="mono gold">SAVE MY PASSPORT · OPTIONAL</span><h1 className="h1">Keep tonight’s <i>taste.</i></h1><p className="p">A name and a number. Tonight’s order and food rules go in it.</p></div>
        <label className="mono" htmlFor="sn">NAME ON PASSPORT</label>
        <input id="sn" className="fld" autoComplete="given-name" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} />
        <label className="mono" htmlFor="sp">MOBILE NUMBER</label>
        <input id="sp" className="fld" type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(e) => { setPhone(e.target.value.replace(/\D/g, '').slice(0, 10)); setError(''); }} />
        {error && <p className="err" role="alert">{error}</p>}
        <div className="foot">
          <button type="button" className="cta" onClick={() => {
            if (!name.trim()) return setError('Enter the name for your passport.');
            if (phone.length !== 10) return setError('Enter your 10-digit mobile number.');
            setAsking('code');
          }}>Send code<Arrow /></button>
        </div>
      </>
    ) : (
      <>
        {bars(1, '/signup/save')}
        <div className="head"><h1 className="h1">Enter the <i>code.</i></h1><p className="p">Sent to +91 {phone.slice(0, 5)} {phone.slice(5)}. Simulated: no real SMS, any six digits work.</p></div>
        <input className="fld code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-label="6-digit code" value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setError(''); }} />
        {error && <p className="err" role="alert">{error}</p>}
        <div className="foot">
          <button type="button" className="cta" onClick={() => {
            if (code.length !== 6) return setError('Enter all 6 digits to continue.');
            setSaved((s) => ({ ...s, name: name.trim(), phone, verified: true }));
            track('signup_verified');
            go('connect');
          }}>Verify and continue<Arrow /></button>
          <button type="button" className="ghost" onClick={() => { setAsking('name'); setError(''); }}>Change number</button>
        </div>
      </>
    );
  else if (view === 'connect')
    content = phase === 'pick' ? (
      <>
        {bars(2, table ? '/screen/6.1' : '/signup')}
        <div className="head"><h1 className="h1">Stamp your <i>passport.</i></h1><p className="p">Each app you connect adds a stamp. We read past food orders only, to learn what you like.</p></div>
        <div className="fp-leather visa">
          <div className="mono spread bronze"><span>VISA PAGE · 01</span><span>{saved.picked.length} / 3 STAMPS</span></div>
          <div className="spread">
            {sources.map((s) => (
              <div className="slot" key={s.id}>
                {saved.picked.includes(s.id) ? (
                  <div className="fp-stamp stamp" style={{ borderColor: s.ink, color: s.ink }}><div style={{ borderColor: s.ink }}><span className="mono" style={{ color: s.ink }}>{s.code}</span><i>verified</i></div></div>
                ) : (
                  <div className="mono empty-stamp">+1 STAMP</div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="stack">
          {sources.map((s) => {
            const on = saved.picked.includes(s.id);
            return (
              <button type="button" key={s.id} className={`row source ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggle('picked', s.id)}>
                <span className="mark" style={{ color: s.ink }}>{s.mark}</span>
                <span className="grow"><b>{s.id}</b><small>{s.desc}</small></span>
                <span className="switch"><span /></span>
              </button>
            );
          })}
        </div>
        <div className="foot">
          {saved.picked.length ? (
            <button type="button" className="cta" onClick={() => {
              setPhase('fetching');
              timer.current = window.setTimeout(() => {
                setSaved((s) => ({ ...s, fetched: true, dropped: [] }));
                setPhase('done');
                track('taste_fetched', { sources: saved.picked.length });
              }, 1600);
            }}>Fetch from {sources.filter((s) => saved.picked.includes(s.id)).map((s) => s.id).join(' + ')}<Arrow /></button>
          ) : (
            <div className="off">Pick at least one</div>
          )}
          <button type="button" className="ghost grey" onClick={() => { setSaved((s) => ({ ...s, fetched: false, dropped: [] })); go('review'); }}>Skip · save tonight’s order only</button>
        </div>
      </>
    ) : phase === 'fetching' ? (
      <div className="stack wait" role="status">
        <h1 className="h1">Reading your <i>orders…</i></h1>
        {sources.filter((s) => saved.picked.includes(s.id)).map((s) => <div className="card reading" key={s.id}><b>{s.id}</b><span className="mono gold">READING…</span></div>)}
        <p className="p">Food rules are never taken from apps. They stay what you told us.</p>
      </div>
    ) : (
      <>
        <div className="stack wait" role="status"><span className="mono mint">● DONE</span><h1 className="h1">Found {found.total} orders and {found.favourites.length} favourites</h1><p className="p">Have a look before anything is saved.</p></div>
        <div className="foot"><Link className="cta" to="/signup/review">Review what we found<Arrow /></Link></div>
      </>
    );
  else if (view === 'review') {
    const things = kept(found.favourites).length + kept(found.tastes).length;
    const rated = tonight?.dishes.find((d) => d.rating);
    content = (
      <>
        {bars(3, '/signup/connect')}
        <div className="head"><h1 className="h1">Here’s what we <i>found.</i></h1><p className="p">{orders.length ? 'Tap anything that isn’t you to leave it out.' : 'Nothing from apps. Your name and food rules are saved for next time.'}</p></div>
        {found.favourites.length > 0 && <div className="stack"><span className="mono">FAVOURITES · FROM {and(sources.filter((s) => saved.picked.includes(s.id)).map((s) => s.id)).toUpperCase()}</span>{pills(found.favourites)}</div>}
        {found.tastes.length > 0 && <div className="stack"><span className="mono">YOUR TASTE</span>{pills(found.tastes)}</div>}
        {found.leftOut.length > 0 && <p className="p small">Left out by your food rules: {and(found.leftOut)}.</p>}
        {tonight && (
          <div className="stack tight"><span className="mono">FROM TONIGHT · {tonight.restaurant.toUpperCase()}</span>
            <span className="tonight">{tonight.dishes.map((d) => d.name).join(', ')}{rated ? ` · rated ${rated.name} “${rated.rating!.replace('; ', ' · ')}”` : ''}</span>
          </div>
        )}
        <button type="button" className={`row ${ok ? 'on' : ''}`} role="checkbox" aria-checked={ok} onClick={() => setOk(!ok)}>
          <span className="tick">{ok && <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 6l3 3 5-6" stroke="#0A0A0B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}</span>
          <span className="grow"><b className="small">I confirm: {rulesLine}</b><small>Food rules are always hard blocks. Apps never set them.</small></span>
        </button>
        <div className="foot">
          <span className="note">{things} {things === 1 ? 'thing' : 'things'} kept{tonight ? ', plus tonight’s order' : ''}</span>
          {ok ? (
            <button type="button" className="cta gold" onClick={() => {
              setSaved((s) => ({ ...s, saved: true }));
              // The diner at the table is now a passport holder. Food rules are untouched.
              const t = read(TABLE);
              if (t.members?.[0]) localStorage.setItem(TABLE, JSON.stringify({ ...t, phone: saved.phone, members: [{ ...t.members[0], name: saved.name, holder: true }, ...t.members.slice(1)] }));
              track('passport_saved', { items: things, sources: orders.length ? saved.picked.length : 0 });
              go('passport');
            }}>Save my passport<Arrow /></button>
          ) : (
            <div className="off">Confirm your food rules to save</div>
          )}
        </div>
      </>
    );
  } else if (view === 'passport')
    content = (
      <>
        <div className="bar"><span className="brand">FOOD PASSPORT</span><span className="mono">SAVED</span></div>
        <div className="head"><span className="mono mint">● PASSPORT ISSUED · {stamps > 1 ? `${stamps} STAMPS` : 'YOUR FIRST STAMP'}</span><h1 className="h1 big">Your taste,<br />wherever you <i>eat.</i></h1></div>
        <div className="fp-leather fp-up passport">
          <div className="spread top">
            <div><span className="title">Passport</span><span className="mono bronze of">OF TASTE</span></div>
            <div className="fp-stamp stamp small"><div><span className="mono">{(tonight?.restaurant ?? 'Food').split(' ')[0].toUpperCase()}</span><i>first</i><span className="mono">{new Date().toLocaleString('en', { month: 'short', year: 'numeric' }).toUpperCase()}</span></div></div>
          </div>
          <div className="pills">
            {kept(graph.nodes.filter((n) => n.label === 'Flavour').map((n) => n.caption)).map((t) => <span className="pill on mini" key={t}>{t}</span>)}
            <span className="pill mini">{title(rulesLine[0]) + rulesLine.slice(1).replace(', ', ' · ')}</span>
          </div>
          <div className="spread bottom"><div><span className="mono of">HOLDER</span><span className="holder">{who}</span></div><span className="mono bronze">{passportNo} · {stamps} {stamps === 1 ? 'STAMP' : 'STAMPS'}</span></div>
        </div>
        <Link to="/signup/graph" className="card explore">
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true"><path d="M7 8l6 10M19 8l-6 10M7 8h12" stroke="#5E5B56" strokeWidth="1.5" /><circle cx="7" cy="8" r="3.5" fill="#F2A07B" /><circle cx="19" cy="8" r="3.5" fill="#7FE0B0" /><circle cx="13" cy="18" r="4" fill="#F4F1EA" stroke="#E3C38B" /></svg>
          <span className="grow"><b>Explore my taste graph</b><small>Optional · see how your dishes, flavours and food rules connect</small></span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3l5 5-5 5" stroke="#E3C38B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </Link>
        <div className="foot">
          <Link className="cta" to={table ? (table.rated ? '/screen/7.2' : '/screen/6.1') : '/t/demo/12'}>{table ? 'Done' : 'Use it at a table'}<Arrow /></Link>
          <span className="note">Next time, enter your number and an OTP at any Food Passport table.</span>
        </div>
      </>
    );
  else if (view === 'graph')
    content = (
      <>
        <div className="bar">
          <Link className="back" to="/signup/passport" aria-label="Back to my passport">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M12 4l-6 6 6 6" stroke="#F4F1EA" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </Link>
          <span className="mono">TASTE GRAPH · OPTIONAL</span>
          <span style={{ width: 32 }} />
        </div>
        <TasteGraph graph={graph} />
      </>
    );
  else if (step)
    content = (
      <div className="head"><h1 className="h1">Page not <i>found.</i></h1><p className="p"><a href="/signup/index.html">Back to sign-up</a></p></div>
    );

  return <main className="v3">{content}</main>;
}

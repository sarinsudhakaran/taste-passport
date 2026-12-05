import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { appHistory, menu, newPassport, passports, restaurant, type Diet, type Dish, type Passport } from './data/mock';
import { allergyClashes, blockReason, canAddDish, tablePicks, type Mood } from './lib/ranking';
import { track } from './lib/analytics';
import { Icon } from './components/Icon';
import { LiveTracker } from './components/LiveTracker';
import { TasteGraph } from './components/TasteGraph';
import { Signup } from './Signup';
import './tokens.css';
import './style.css';

// The MVP v2 journey: Arrive, Join, Gather, Choose, Send, Wait and add more, Rate.
const screens: [string, string][] = [
  ['1.1', 'Arrive · welcome'],
  ['1.2', 'Arrive · phone number'],
  ['1.3', 'Arrive · OTP (the consent)'],
  ['2.1', 'Join · as a guest'],
  ['2.2', 'Join · review your details'],
  ['3.1', 'Gather · bring the table in'],
  ['4.1', 'Choose · mood'],
  ['4.2', 'Choose · table picks and full menu'],
  ['5.1', 'Send · review the order'],
  ['5.2', 'Send · order sent'],
  ['6.1', 'Wait · track and add more'],
  ['6.2', 'Wait · save my passport'],
  ['6.3', 'Wait · swipe 8 dishes'],
  ['6.4', 'Wait · review and save'],
  ['7.1', 'Rate · your dishes'],
  ['7.2', 'Rate · done'],
  ['7.3', 'My passport (taste graph)'],
];
const diets: Diet[] = ['veg', 'eggetarian', 'non-veg', 'vegan', 'jain'];
const allergies = ['dairy', 'gluten', 'peanut', 'tree nut', 'egg', 'fish', 'shellfish'];
const moods: [Mood, string][] = [
  ['regulars', 'My regulars'],
  ['surprise', 'Surprise me'],
  ['house', 'House speciality'],
];
const UNCONFIRMED = 'Ingredients not confirmed by the restaurant — dishes may contain allergens that aren’t listed. Check with your server.';

type Member = Passport & { holder: boolean; done: boolean; joinedAt: number };
type Sent = { dishId: string; qty: number; at: number; part: number; served: boolean };
type Found = { name: string; cuisine: string };
type State = { members: Member[]; mood: Mood; cart: Record<string, number>; sent: Sent[]; found: Found[]; leftOut: string[]; phone: string; rated: Record<string, string> };

const KEY = 'taste-passport-v2';
const fresh = (): State => ({ members: [], mood: 'regulars', cart: {}, sent: [], found: [], leftOut: [], phone: '', rated: {} });
const load = (): State => {
  try {
    return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return fresh();
  }
};
const seat = (p: Passport, holder: boolean): Member => ({ ...p, holder, done: false, joinedAt: Date.now() });
const dishById = (id: string) => menu.find((d) => d.id === id)!;
const unique = <T,>(items: T[]) => [...new Set(items)];
const rulesOf = (p: Passport) => `${p.diet}${p.allergies.length ? ` · no ${p.allergies.join(', ')}` : ''}`;

function App() {
  const navigate = useNavigate();
  const params = useParams();
  const [query] = useSearchParams();
  const path = useLocation().pathname;
  const seen = useRef<string[]>([path]);
  const id = path.startsWith('/t/') ? '1.1' : path.split('/')[2] || '1.1';
  const stateView = query.get('state');
  const confirmed = query.get('ingredients') !== 'unconfirmed' && restaurant.ingredientsConfirmed;

  const [state, setState] = useState<State>(load);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState(false);
  const [timer, setTimer] = useState(30);
  const [resends, setResends] = useState(0);
  const [saveFlow, setSaveFlow] = useState(false); // phone + OTP is saving a passport, not loading one
  const [adding, setAdding] = useState(false); // the guest form is for someone the host is adding
  const [tab, setTab] = useState<'picks' | 'menu'>('picks');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [friend, setFriend] = useState('');
  const [fetching, setFetching] = useState('');
  const [fetchFailed, setFetchFailed] = useState('');
  const [swipe, setSwipe] = useState(0);
  const [online, setOnline] = useState(navigator.onLine);

  const { members, cart, sent } = state;
  const host: Member | undefined = members[0];
  const anyHolder = members.some((m) => m.holder);
  const cartCount = Object.values(cart).reduce((n, q) => n + q, 0);
  const sentDishes = unique(sent.map((s) => s.dishId)).map(dishById);
  // Edge case 8: someone joined after a part was sent, so check their rules against what is already on its way.
  const lateClashes = unique(
    members.flatMap((m) =>
      sent
        .filter((s) => m.joinedAt > s.at && !canAddDish(m, dishById(s.dishId)))
        .map((s) => `${dishById(s.dishId).name} was sent before ${m.name} joined: it ${blockReason(m, dishById(s.dishId)).replace(/^not /, 'is not ')}. Not for ${m.name}.`),
    ),
  );

  useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state]);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
    };
  }, []);
  useEffect(() => {
    if (seen.current[seen.current.length - 1] !== path) seen.current.push(path);
  }, [path]);
  useEffect(() => {
    track('screen_viewed', { screen: id });
    if (id === '1.1') track('qr_opened', { restaurant: params.restaurantId || 'demo', table: params.tableId || '12' });
    window.scrollTo(0, 0);
  }, [id, params.restaurantId, params.tableId]);
  useEffect(() => {
    if (id !== '1.3' || timer <= 0) return;
    const t = window.setTimeout(() => setTimer(timer - 1), 1000);
    return () => clearTimeout(t);
  }, [id, timer]);

  const go = (n: string) => navigate(`/screen/${n}${confirmed ? '' : '?ingredients=unconfirmed'}`);
  const back = () => {
    if (seen.current.length > 1) {
      seen.current.pop();
      navigate(-1);
      return;
    }
    const index = screens.findIndex(([number]) => number === id);
    const previous = index > 0 ? screens[index - 1][0] : '1.1';
    navigate(previous === '1.1' ? '/t/demo/12' : `/screen/${previous}`, { replace: true });
  };
  const startOver = (next: string) => {
    setState(fresh());
    setSaveFlow(false);
    setAdding(false);
    setResends(0);
    setOtp('');
    go(next);
  };
  // Any change to the shared order resets everyone's "done" (edge case 13).
  const setQty = (dish: Dish, qty: number) =>
    setState((s) => {
      const next = { ...s.cart };
      if (qty <= 0) delete next[dish.id];
      else next[dish.id] = qty;
      return { ...s, cart: next, members: s.members.map((m) => ({ ...m, done: false })) };
    });
  const joinTable = (member: Member) => {
    setState((s) => ({ ...s, members: [...s.members, member] }));
    track('diner_joined', { holder: member.holder, afterSend: sent.length > 0 });
  };
  // Apps and swipes only add taste (cuisines, go-to dishes). They never set or change food rules (edge case 19).
  const savePassport = () => {
    setState((s) => ({
      ...s,
      members: s.members.map((m, i) =>
        i === 0 ? { ...m, holder: true, cuisines: unique([...m.cuisines, ...s.found.map((f) => f.cuisine)]), tags: unique([...m.tags, ...s.found.map((f) => f.name)]) } : m,
      ),
    }));
    track('passport_saved', { items: state.found.length });
    setSaveFlow(false);
    go('6.1');
  };
  const startSave = (found: Found[], leftOut: string[], next: string) => {
    setState((s) => ({ ...s, found, leftOut }));
    setSwipe(0);
    go(next);
  };
  const fetchTaste = (source: string) => {
    setFetching(source);
    setFetchFailed('');
    window.setTimeout(() => {
      setFetching('');
      const results = appHistory[source];
      track('taste_fetched', { source, found: results.length });
      if (!results.length || !host) return setFetchFailed(source);
      const kept = results.filter((d) => canAddDish(host, d));
      startSave(kept, results.filter((d) => !kept.includes(d)).map((d) => d.name), '6.4');
    }, 900);
  };
  const sendOrder = () => {
    const at = Date.now();
    const part = Math.max(0, ...sent.map((s) => s.part)) + 1;
    track('order_sent', { part, items: cartCount, diners: members.length });
    setState((s) => ({
      ...s,
      sent: [...s.sent, ...Object.entries(s.cart).map(([dishId, qty]) => ({ dishId, qty, at, part, served: false }))],
      cart: {},
      members: s.members.map((m) => ({ ...m, done: false })),
    }));
    go('5.2');
  };

  const head = (eyebrow: string, title: React.ReactNode, sub?: string) => (
    <header className="heading">
      <div className="eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </header>
  );
  const primary = (label: string, fn: () => void, disabled = false) => (
    <button className="primary" disabled={disabled} onClick={fn}>
      <span>{label}</span>
      <span className="arrow" aria-hidden="true">
        <Icon name="arrow" />
      </span>
    </button>
  );
  const outline = (label: string, fn: () => void) => (
    <button className="outline" onClick={fn}>
      {label}
      <span>
        <Icon name="arrow" />
      </span>
    </button>
  );
  const textButton = (label: string, fn: () => void) => (
    <button className="text-button" onClick={fn}>
      {label}
    </button>
  );
  const section = (label: string) => <div className="section-label">{label}</div>;
  const stepper = (dish: Dish, qty: number) => (
    <span className="stepper">
      <button aria-label={`One less ${dish.name}`} onClick={() => setQty(dish, qty - 1)}>
        −
      </button>
      <b>{qty}</b>
      <button aria-label={`One more ${dish.name}`} onClick={() => setQty(dish, qty + 1)}>
        +
      </button>
    </span>
  );
  const dishRow = (dish: Dish, reason?: string) => {
    const blocked = members.filter((m) => !canAddDish(m, dish));
    const forNobody = members.length > 0 && blocked.length === members.length;
    const qty = cart[dish.id] ?? 0;
    return (
      <div className="dish" key={dish.id}>
        <span className="dish-copy">
          <strong>{dish.name}</strong>
          <span>{dish.description}</span>
          {reason && <em>{reason}</em>}
          <span className="mono">
            {dish.spice} · {dish.cuisine} · {dish.eta} min
          </span>
          <span>{dish.ingredients.join(', ')}</span>
          {blocked.length > 0 && (
            <p className="warning">
              {forNobody ? 'Blocked by food rules' : 'Not for'}: {blocked.map((m) => `${m.name} (${blockReason(m, dish)})`).join(', ')}
            </p>
          )}
        </span>
        <span className="dish-price">
          ₹{dish.price}
          {forNobody ? null : qty ? (
            stepper(dish, qty)
          ) : (
            <button className="add" aria-label={`Add ${dish.name}`} onClick={() => (members.length ? setQty(dish, 1) : go('2.1'))}>
              ADD
            </button>
          )}
        </span>
      </div>
    );
  };

  const needsHost = !['1.1', '1.2', '1.3', '2.1', '4.2'].includes(id);
  let content: React.ReactNode;
  if (path === '/screens')
    content = (
      <>
        {head('MVP V2 JOURNEY', <>Screen <i>index.</i></>, 'Jump into any screen. Join the table first to see screens after “Join”.')}
        <div className="index">
          {screens.map(([n, title]) => (
            <Link key={n} to={`/screen/${n}`}>
              <span className="mono">{n}</span>
              <span>{title}</span>
              <span>
                <Icon name="arrow" />
              </span>
            </Link>
          ))}
        </div>
        {section('STATE PREVIEWS')}
        {['loading', 'error', 'offline'].map((x) => (
          <Link className="state-link" key={x} to={`/screen/4.2?state=${x}`}>
            {x} state
          </Link>
        ))}
        <Link className="state-link" to="/t/invalid/12">
          Bad QR code
        </Link>
        <Link className="state-link" to="/screen/4.2?ingredients=unconfirmed">
          Unconfirmed ingredients
        </Link>
      </>
    );
  else if ((path.startsWith('/t/') && (params.restaurantId !== 'demo' || params.tableId !== '12')) || stateView === 'error' || stateView === 'offline' || !online)
    content = (
      <>
        {head(
          'SOMETHING WENT WRONG',
          <>Let’s try <i>again.</i></>,
          stateView === 'offline' || !online
            ? 'You appear to be offline. Your order is kept on this phone. Reconnect to continue, or ask your waiter.'
            : id === '1.1'
              ? 'This table code is not recognised. Ask your server for a fresh QR code.'
              : 'We could not load this screen. Please try again.',
        )}
        {primary('Try again', () => (id === '1.1' ? navigate('/t/demo/12') : navigate(`/screen/${id}`)))}
      </>
    );
  else if (stateView === 'loading')
    content = (
      <>
        {head('JUST A MOMENT', <>Getting things <i>ready.</i></>, 'Loading tonight’s menu.')}
        <div className="loader" role="status" aria-label="Loading" />
      </>
    );
  else if (needsHost && !host)
    content = (
      <>
        {head('TABLE 12', <>Join the table <i>first.</i></>, 'This screen needs someone at the table. It takes one tap.')}
        {primary('Go to the welcome screen', () => navigate('/t/demo/12'))}
      </>
    );
  else
    switch (id) {
      // 1 · Arrive
      case '1.1':
        content = (
          <>
            {head('TABLE 12 · NO APP TO INSTALL', <>Welcome to <i>{restaurant.name}.</i></>, 'Join with one tap and order together. Your passport is offered after you order, never before.')}
            <div className="welcome-art">
              <div className="foil-card">
                <span>MADE FOR YOUR TASTE</span>
              </div>
              <div className="passport-art">
                <span className="serif">
                  Passport
                  <br />
                  <i>of taste.</i>
                </span>
                <span className="passport-stamp">
                  <Icon name="emblem" />
                </span>
                <span className="mono">A MORE PERSONAL MENU</span>
              </div>
            </div>
            <div className="venue">
              <span className="mono">YOU’RE DINING AT</span>
              <strong>{restaurant.name}</strong>
              <span>
                {restaurant.location} <b>·</b> Table 12
              </span>
            </div>
            <div className="bottom">
              {primary('Join as guest', () => startOver('2.1'))}
              {outline('I have a passport', () => startOver('1.2'))}
              {textButton('See the full menu', () => {
                setTab('menu');
                go('4.2');
              })}
            </div>
          </>
        );
        break;
      case '1.2':
        content = (
          <>
            {saveFlow
              ? head('SAVE MY PASSPORT', <>Save it with your <i>number.</i></>, 'Your number is how your passport finds you at the next table.')
              : head('I HAVE A PASSPORT', <>Bring your passport to the <i>table.</i></>, 'We’ll text you a code. Entering it is your consent to load your passport here.')}
            <label htmlFor="phone" className="section-label">
              MOBILE NUMBER
            </label>
            <div className="input-row">
              <span>+91</span>
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="98xxx xxxxx"
                value={state.phone}
                onChange={(e) => setState((s) => ({ ...s, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
              />
            </div>
            <div className="bottom">
              {primary(
                'Send code',
                () => {
                  setTimer(30);
                  setResends(0);
                  setOtp('');
                  go('1.3');
                },
                state.phone.length !== 10,
              )}
              {textButton(saveFlow ? 'Not now' : 'Join as guest instead', () => (saveFlow ? go('6.1') : startOver('2.1')))}
              <p className="fine">Prototype: no message is sent{saveFlow ? '.' : ', and any number loads Aarav’s demo passport.'}</p>
            </div>
          </>
        );
        break;
      case '1.3':
        content = (
          <>
            {head(
              saveFlow ? 'SAVE MY PASSPORT' : 'YOUR CODE IS YOUR CONSENT',
              <>Enter your six-digit <i>code.</i></>,
              saveFlow ? 'Entering the code saves your passport to this number.' : 'Entering the code lets this table load your passport. Nothing loads without it.',
            )}
            <label className="section-label" htmlFor="otp">
              VERIFICATION CODE
            </label>
            <input
              id="otp"
              className="input"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, ''));
                setOtpError(false);
              }}
              placeholder="000000"
            />
            {otpError && <p className="warning">Enter all 6 digits to continue.</p>}
            <button
              className="text-button"
              disabled={timer > 0}
              onClick={() => {
                setTimer(30);
                setResends(resends + 1);
              }}
            >
              {timer > 0 ? `Resend in ${timer}s` : 'Resend code'}
            </button>
            {resends >= 2 && !saveFlow && (
              <>
                <p className="warning">Still no code? You don’t need a passport to order.</p>
                {outline('Join as guest', () => startOver('2.1'))}
              </>
            )}
            <div className="bottom">
              {primary(saveFlow ? 'Verify and save' : 'Verify and load my passport', () => {
                if (otp.length !== 6) return setOtpError(true);
                if (saveFlow) return savePassport();
                setState((s) => ({ ...fresh(), phone: s.phone, members: [seat(passports[0], true)] }));
                track('passport_loaded', { passport: passports[0].id });
                go('2.2');
              })}
              <p className="fine">Prototype: any six digits work.</p>
            </div>
          </>
        );
        break;

      // 2 · Join
      case '2.1':
        content = (
          <>
            {adding && host
              ? head('GUEST WITHOUT A PHONE', <>Add someone to the <i>table.</i></>, 'Enter their name and food rules for them.')
              : head('JOIN AS GUEST', <>Your name and food <i>rules.</i></>, 'That’s all we need. No sign-up, no phone number.')}
            <FoodRules
              key={adding ? 'guest' : 'host'}
              cta={adding && host ? 'Add to the table' : 'Join the table'}
              onSave={(name, diet, list) => {
                const member = seat({ ...newPassport(name), diet, allergies: list }, false);
                if (adding && host) joinTable(member);
                else setState((s) => ({ ...s, members: [member] }));
                setAdding(false);
                go('3.1');
              }}
            />
          </>
        );
        break;
      case '2.2':
        content = host && (
          <>
            {head('OPTIONAL · REVIEW YOUR DETAILS', <>Still right, <i>{host.name}?</i></>, 'Fix anything that has changed. Your food rules block dishes for the whole meal.')}
            <FoodRules
              key={host.id}
              initial={host}
              cta="Save and continue"
              onSave={(name, diet, list) => {
                setState((s) => ({ ...s, members: s.members.map((m, i) => (i === 0 ? { ...m, name, diet, allergies: list } : m)) }));
                go('3.1');
              }}
            />
            {textButton('Looks right, skip', () => go('3.1'))}
          </>
        );
        break;

      // 3 · Gather
      case '3.1': {
        const contacts = passports.filter((p) => !members.some((m) => m.id === p.id) && p.name.toLowerCase().includes(friend.trim().toLowerCase()));
        const invite = `Join us at ${restaurant.name}, Table 12. Open this to order with us: ${location.origin}/t/demo/12`;
        content = (
          <>
            {head('GATHER · TABLE 12', <>Bring the table <i>in.</i></>, 'Everyone orders together. Friends with a passport bring their taste; everyone else joins as a guest.')}
            {section(`AT THE TABLE · ${members.length}`)}
            {members.map((m, i) => (
              <div className="review-item" key={m.id}>
                <div>
                  <strong>{m.name}</strong>
                  <span className="badge">{m.holder ? 'Passport' : 'Guest'}</span>
                  <p>{rulesOf(m)}</p>
                </div>
                {i > 0 && (
                  <button className="icon-button" aria-label={`Remove ${m.name} from the table`} onClick={() => setState((s) => ({ ...s, members: s.members.filter((x) => x.id !== m.id) }))}>
                    <Icon name="close" />
                  </button>
                )}
              </div>
            ))}
            {lateClashes.map((w) => (
              <p className="warning" role="alert" key={w}>
                {w}
              </p>
            ))}
            <a className="outline" href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noopener noreferrer">
              Invite on WhatsApp
              <span>
                <Icon name="arrow" />
              </span>
            </a>
            <p className="fine">The link works for Table 12, tonight only. A friend can also scan the QR on the table.</p>
            <label htmlFor="friend" className="section-label">
              FIND A FRIEND’S PASSPORT
            </label>
            <input id="friend" className="input" type="search" value={friend} onChange={(e) => setFriend(e.target.value)} placeholder="Search your contacts" />
            {contacts.map((p) => (
              <button className="option profile" key={p.id} onClick={() => joinTable(seat(p, true))}>
                <span>
                  <strong>{p.name}</strong>
                  <small>Has a passport · they confirm with an OTP (simulated here)</small>
                </span>
                <span>
                  <Icon name="add" />
                </span>
              </button>
            ))}
            {outline('Add a guest without a phone', () => {
              setAdding(true);
              go('2.1');
            })}
            <div className="bottom">
              {sent.length ? primary('Back to the order', () => go('6.1')) : primary(members.length > 1 ? 'Choose for the table' : 'Order without them', () => go(anyHolder ? '4.1' : '4.2'))}
            </div>
          </>
        );
        break;
      }

      // 4 · Choose
      case '4.1':
        content = (
          <>
            {head('OPTIONAL', <>Not in the mood for your <i>usual?</i></>, 'A mood only re-sorts the dishes your food rules allow. Food rules always win.')}
            <div className="options">
              {moods.map(([mood, label]) => (
                <button
                  key={mood}
                  className={`option ${state.mood === mood ? 'selected' : ''}`}
                  aria-pressed={state.mood === mood}
                  onClick={() => {
                    setState((s) => ({ ...s, mood }));
                    setTab('picks');
                    track('mood_chosen', { mood });
                    go('4.2');
                  }}
                >
                  <span>{label}</span>
                  <span aria-hidden="true">
                    <Icon name="arrow" />
                  </span>
                </button>
              ))}
            </div>
          </>
        );
        break;
      case '4.2': {
        const showPicks = anyHolder && tab === 'picks';
        const { picks, mix, unserved } = tablePicks(members, menu, state.mood);
        const list = menu.filter((d) => (!vegOnly || d.diets.includes('veg')) && `${d.name} ${d.description} ${d.cuisine}`.toLowerCase().includes(search.trim().toLowerCase()));
        content = (
          <>
            {showPicks
              ? head(`${restaurant.name.toUpperCase()} · TABLE 12`, <>Table picks for <i>{members.length > 1 ? `all ${members.length}.` : 'you.'}</i></>, 'A meal for the table, ranked by how many of you each dish suits.')
              : head(`${restaurant.name.toUpperCase()} · TABLE 12`, <>Tonight’s full <i>menu.</i></>, members.length ? 'Food rules still block dishes here.' : 'Have a look around. Join as a guest when you want to order.')}
            {anyHolder && (
              <div className="tabs" role="tablist">
                {(['picks', 'menu'] as const).map((t) => (
                  <button key={t} role="tab" aria-selected={tab === t} className={`chip ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
                    {t === 'picks' ? 'Table picks' : 'Full menu'}
                  </button>
                ))}
              </div>
            )}
            {!confirmed && <p className="warning">{UNCONFIRMED}</p>}
            {unserved.map((p) => (
              <p className="warning" key={p.id}>
                Nothing on tonight’s menu fits {p.name}’s food rules. Please ask your server.
              </p>
            ))}
            {showPicks ? (
              <>
                <div className="toolbar">
                  <span className="section-label">MOOD · {moods.find(([m]) => m === state.mood)![1]}</span>
                  <button onClick={() => go('4.1')}>Change</button>
                </div>
                {mix && <p className="warning">No single dish suits everyone, so here is a mix. Each person has at least one dish.</p>}
                {picks.map((x) => dishRow(x.dish, x.reason))}
              </>
            ) : (
              <>
                <input className="input" type="search" aria-label="Search the menu" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dishes" />
                <label className="consent">
                  <input type="checkbox" role="switch" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} /> Veg only
                </label>
                {list.length ? list.map((d) => dishRow(d)) : <div className="empty">No dishes match. Try a different search.</div>}
              </>
            )}
            <div className="bottom">{members.length ? primary(`Review the order · ${cartCount}`, () => go('5.1'), !cartCount) : primary('Join as guest to order', () => startOver('2.1'))}</div>
          </>
        );
        break;
      }

      // 5 · Send
      case '5.1': {
        const lines = Object.entries(cart).map(([dishId, qty]) => ({ dish: dishById(dishId), qty }));
        const portions = cartCount + sent.reduce((n, s) => n + s.qty, 0);
        const perHead = portions / members.length;
        const hunger = perHead < 1 ? 'Not enough' : perHead <= 2 ? 'About right' : 'Plenty';
        const done = members.length === 1 ? 1 : members.filter((m) => m.done).length;
        const everyone = done === members.length;
        const part = Math.max(0, ...sent.map((s) => s.part)) + 1;
        content = (
          <>
            {head('REVIEW · TABLE 12', <>Check the order, then <i>send.</i></>, 'One shared order for the table. Any change resets who is done.')}
            {lines.length ? (
              lines.map(({ dish, qty }) => {
                const fits = members.filter((m) => canAddDish(m, dish));
                const blocked = members.filter((m) => !fits.includes(m));
                return (
                  <div className="review-item" key={dish.id}>
                    <div>
                      <strong>{dish.name}</strong>
                      <p>
                        ₹{dish.price} each · {dish.eta} min
                      </p>
                      {members.length > 1 && fits.length > 0 && <p>Share between: {fits.map((m) => m.name).join(', ')}</p>}
                      {blocked.length > 0 && (
                        <p className="warning" role="alert">
                          {blocked.some((m) => allergyClashes(m, dish).length) ? 'Allergy alert' : 'Food rules'}. Not for:{blocked.map((m) => `${m.name} (${blockReason(m, dish)})`).join(', ')}
                        </p>
                      )}
                    </div>
                    {stepper(dish, qty)}
                  </div>
                );
              })
            ) : (
              <div className="empty">Nothing new to send. Add dishes from the picks or the menu.</div>
            )}
            <div className="summary">
              <label htmlFor="hunger">Hunger meter</label>
              <strong>{hunger}</strong>
            </div>
            <meter id="hunger" min={0} max={members.length * 3} low={members.length} high={members.length * 2} optimum={members.length * 1.5} value={portions} />
            {members.length > 1 && (
              <>
                {section(`WHO IS DONE · ${done} OF ${members.length}`)}
                <div className="chips">
                  {members.map((m) => (
                    <button
                      key={m.id}
                      className="chip"
                      aria-pressed={m.done}
                      onClick={() => setState((s) => ({ ...s, members: s.members.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)) }))}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              </>
            )}
            <div className="summary">
              <span>Total</span>
              <strong>₹{lines.reduce((n, x) => n + x.dish.price * x.qty, 0)}</strong>
            </div>
            {!confirmed && <p className="warning">{UNCONFIRMED}</p>}
            <div className="bottom">
              {primary(everyone ? (part > 1 ? `Send part ${part} to the kitchen` : 'Send to the kitchen') : `Send what’s ready · ${done} of ${members.length} done`, sendOrder, !cartCount || !done)}
              {!everyone && <p className="fine">This goes as part {part}. The rest can follow.</p>}
              {textButton('Add more dishes', () => go('4.2'))}
            </div>
          </>
        );
        break;
      }
      case '5.2':
        content = host && (
          <>
            {head('ORDER SENT · TABLE 12', <>Your order is with the <i>kitchen.</i></>, 'You can order more at any time. Now is a good moment to save tonight to a passport.')}
            <div className="confirmation">
              <Icon name="check" />
            </div>
            <div className="bottom">
              {primary('Track the order', () => go('6.1'))}
              {!host.holder && textButton('Save my passport', () => go('6.2'))}
            </div>
          </>
        );
        break;

      // 6 · Wait, add more
      case '6.1':
        content = host && (
          <>
            {head('SENT · COOKING · SERVED', <>While you <i>wait.</i></>, 'Order more whenever you like. Late joiners are checked against what has already been sent.')}
            {lateClashes.map((w) => (
              <p className="warning" role="alert" key={w}>
                {w}
              </p>
            ))}
            <LiveTracker
              items={sent.map((s) => ({ ...s, dish: dishById(s.dishId) }))}
              onServed={(index) => setState((s) => ({ ...s, sent: s.sent.map((x, i) => (i === index ? { ...x, served: true } : x)) }))}
            />
            {outline(cartCount ? `Order more · ${cartCount} waiting to send` : 'Order more', () => go(cartCount ? '5.1' : '4.2'))}
            {outline('Someone joined late? Add them', () => go('3.1'))}
            {host.holder ? outline('See my passport', () => go('7.3')) : outline('Save my passport', () => go('6.2'))}
            <p className="fine">Bill and pay come in phase 2. Tonight, pay your server as usual.</p>
            <div className="bottom">{primary('Rate the meal', () => go('7.1'), !sent.length)}</div>
          </>
        );
        break;
      case '6.2':
        content = host && (
          <>
            {head('SAVE MY PASSPORT', <>Fetch your taste from your <i>apps.</i></>, 'We read past orders only. Apps never set or change your food rules.')}
            <div className="options">
              {Object.keys(appHistory).map((source) => (
                <button className="option" key={source} disabled={!!fetching} onClick={() => fetchTaste(source)}>
                  <span>{source}</span>
                  <span>{fetching === source ? 'Reading…' : 'Fetch'}</span>
                </button>
              ))}
            </div>
            {fetching && <p role="status">Reading your past orders from {fetching}…</p>}
            {fetchFailed && (
              <p className="warning" role="alert">
                {fetchFailed} found nothing. You can still build your passport another way.
              </p>
            )}
            {section('OR SKIP THE APPS')}
            {outline('Swipe 8 dishes instead', () => startSave([], [], '6.3'))}
            {outline('Save tonight’s order only', () => startSave(sentDishes.filter((d) => canAddDish(host, d)), [], '6.4'))}
            <p className="fine">Prototype: nothing is really fetched, and Email finds nothing to show the fallback.</p>
          </>
        );
        break;
      case '6.3': {
        const deck = host ? menu.filter((d) => canAddDish(host, d)).slice(0, 8) : [];
        const card = deck[swipe];
        content = (
          <>
            {head(`DISH ${Math.min(swipe + 1, deck.length)} OF ${deck.length}`, <>Would you <i>order this?</i></>, 'Only dishes your food rules allow are shown.')}
            {card ? (
              <>
                <div className="swipe-card">
                  <span className="mono">
                    {card.spice} · {card.cuisine}
                  </span>
                  <strong className="serif">{card.name}</strong>
                  <span>{card.description}</span>
                </div>
                <div className="bottom">
                  {primary('Yes, I’d order it', () => {
                    setState((s) => ({ ...s, found: [...s.found, card] }));
                    setSwipe(swipe + 1);
                  })}
                  {textButton('Not for me', () => setSwipe(swipe + 1))}
                </div>
              </>
            ) : (
              <>
                <div className="empty">That’s all of them. You liked {state.found.length}.</div>
                <div className="bottom">{primary('Review what we found', () => go('6.4'))}</div>
              </>
            )}
          </>
        );
        break;
      }
      case '6.4':
        content = host && (
          <>
            {head('REVIEW AND SAVE', <>Check what we <i>found.</i></>, 'Tap anything that isn’t you to remove it. Then save.')}
            {state.found.length ? (
              <div className="chips">
                {state.found.map((f) => (
                  <button className="chip active" key={f.name} aria-label={`Remove ${f.name}`} onClick={() => setState((s) => ({ ...s, found: s.found.filter((x) => x.name !== f.name) }))}>
                    {f.name} <Icon name="close" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty">Nothing to add. Saving keeps your name and food rules for next time.</div>
            )}
            {state.leftOut.length > 0 && <p className="warning">Left out: {state.leftOut.join(', ')}. Your food rules block them, and apps never change your rules.</p>}
            {section('YOUR FOOD RULES · UNCHANGED')}
            <p className="muted">{rulesOf(host)}</p>
            <div className="bottom">
              {host.holder
                ? primary('Save to my passport', savePassport)
                : primary('Save with my number', () => {
                    setSaveFlow(true);
                    go('1.2');
                  })}
              {textButton('Not now', () => go('6.1'))}
            </div>
          </>
        );
        break;

      // 7 · Rate
      case '7.1':
        content = (
          <>
            {head('RATE THE MEAL', <>How was each <i>dish?</i></>, 'One tap, then tell us why. It makes the next table’s picks better.')}
            {sentDishes.length ? (
              sentDishes.map((dish, i) => <Rating key={dish.id} dish={dish} onRate={(value) => setState((s) => ({ ...s, rated: { ...s.rated, [String(i)]: value } }))} />)
            ) : (
              <div className="empty">No dishes to rate yet.</div>
            )}
            <div className="bottom">
              {primary('Save my ratings', () => {
                track('dishes_rated', { count: Object.keys(state.rated).length });
                go('7.2');
              })}
              {textButton('Skip for now', () => go('7.2'))}
            </div>
          </>
        );
        break;
      case '7.2':
        content = host && (
          <>
            {head('DONE', <>Next visit starts <i>here.</i></>, host.holder ? 'Tonight’s order and ratings are on your passport.' : 'Nothing is lost. You can save tonight’s order to a passport later with an OTP.')}
            <div className="confirmation stamp-small">
              TASTED
              <br />
              TONIGHT
            </div>
            <div className="bottom">
              {host.holder ? primary('See my passport', () => go('7.3')) : primary('Save my passport', () => go('6.2'))}
              {textButton('Back to the table', () => go('6.1'))}
            </div>
          </>
        );
        break;
      case '7.3':
        content = host && (
          <>
            {head('YOUR TASTE PASSPORT', <>Your taste, <i>mapped.</i></>, 'Your food rules, tonight’s dishes and your ratings.')}
            <TasteGraph passport={host} cart={sentDishes.map((dish) => ({ dish, guestId: host.id }))} rated={state.rated} />
            <div className="bottom">
              {!host.holder && primary('Save my passport', () => go('6.2'))}
              {textButton('Back to the table', () => go('6.1'))}
            </div>
          </>
        );
        break;
      default:
        content = (
          <>
            {head('PAGE NOT FOUND', <>Let’s get you <i>home.</i></>)}
            {primary('Start again', () => navigate('/t/demo/12'))}
          </>
        );
    }

  return (
    <main className="phone">
      <div className="topbar">
        <Link to="/t/demo/12" className="brand">
          TASTE PASSPORT
        </Link>
        <Link to="/screens" className="index-link">
          All screens
        </Link>
      </div>
      {path !== '/screens' && id !== '1.1' && (
        <button className="back" onClick={back} aria-label="Go back">
          <Icon name="back" />
        </button>
      )}
      {content}
    </main>
  );
}

/** Name and food rules: the only thing a guest is asked. Also used to review a loaded passport. */
function FoodRules({ initial, cta, onSave }: { initial?: Passport; cta: string; onSave: (name: string, diet: Diet, allergies: string[]) => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [diet, setDiet] = useState<Diet | ''>(initial?.diet ?? '');
  const [list, setList] = useState<string[]>(initial?.allergies ?? []);
  return (
    <>
      <label htmlFor="name" className="section-label">
        NAME
      </label>
      <input id="name" className="input" autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya" />
      {section('HOW DO YOU EAT?')}
      <div className="chips">
        {diets.map((d) => (
          <button key={d} className="chip" aria-pressed={diet === d} onClick={() => setDiet(d)}>
            {d}
          </button>
        ))}
      </div>
      {section('ALLERGIES · WE BLOCK THESE DISHES')}
      <div className="chips">
        {allergies.map((a) => (
          <button key={a} className="chip" aria-pressed={list.includes(a)} onClick={() => setList(list.includes(a) ? list.filter((x) => x !== a) : [...list, a])}>
            {a}
          </button>
        ))}
      </div>
      <div className="bottom">
        <button className="primary" disabled={!name.trim() || !diet} onClick={() => diet && onSave(name.trim(), diet, list)}>
          <span>{cta}</span>
          <span className="arrow" aria-hidden="true">
            <Icon name="arrow" />
          </span>
        </button>
      </div>
    </>
  );
}
const section = (label: string) => <div className="section-label">{label}</div>;

function Rating({ dish, onRate }: { dish: Dish; onRate: (value: string) => void }) {
  const [liked, setLiked] = useState('');
  const [why, setWhy] = useState('');
  const reasons = liked === 'Loved it' ? ['Just right', 'Great spice', 'Would order again'] : ['Too spicy', 'Too mild', 'Too heavy', 'Not as described'];
  return (
    <div className="rating">
      <strong>{dish.name}</strong>
      <div className="chips">
        {['Loved it', 'Not for me'].map((v) => (
          <button
            key={v}
            className="chip"
            aria-pressed={liked === v}
            onClick={() => {
              setLiked(v);
              setWhy('');
              onRate(v);
            }}
          >
            {v}
          </button>
        ))}
      </div>
      {liked && (
        <>
          <p>Why?</p>
          <div className="chips">
            {reasons.map((v) => (
              <button
                key={v}
                className="chip"
                aria-pressed={why === v}
                onClick={() => {
                  setWhy(v);
                  onRate(`${liked}; ${v}`);
                }}
              >
                {v}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/t/:restaurantId/:tableId" element={<App />} />
      <Route path="/signup/*" element={<Signup />} />
      <Route path="*" element={<App />} />
    </Routes>
  </BrowserRouter>,
);

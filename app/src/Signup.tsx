import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { signupOrders, sources } from './data/orders';
import { buildGraph, toCypher } from './lib/graph';
import { track } from './lib/analytics';
import { Icon } from './components/Icon';
import { GraphView } from './components/TasteGraph';

// The sign-up journey: phone and OTP, connect Zomato, Swiggy and Gmail, and watch the taste passport build as a graph.
// Starts on the static page at /signup, which hands over the phone number.
type Saved = { phone: string; name: string; connected: string[] };
const KEY = 'taste-passport-signup';
const load = (): Saved => {
  try {
    return { phone: '', name: '', connected: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { phone: '', name: '', connected: [] };
  }
};
const reads: Record<string, string> = {
  Zomato: 'Your past orders: dishes, restaurants and times.',
  Swiggy: 'Your past orders: dishes, restaurants and times.',
  Gmail: 'Food order receipts only. No other email is read.',
};

export function Signup() {
  const navigate = useNavigate();
  const step = useLocation().pathname.split('/')[2] || '';
  const [saved, setSaved] = useState<Saved>(load);
  const [name, setName] = useState(saved.name);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [reading, setReading] = useState('');

  const orders = useMemo(() => signupOrders.filter((o) => saved.connected.includes(o.source)), [saved.connected]);
  const graph = useMemo(() => buildGraph(saved.name || 'You', orders), [saved.name, orders]);
  const count = (category: string) => graph.nodes.filter((n) => n.category === category).length;

  useEffect(() => localStorage.setItem(KEY, JSON.stringify(saved)), [saved]);
  useEffect(() => {
    if (!step) window.location.replace('/signup/index.html'); // the static landing page
    else track('signup_step_viewed', { step });
    window.scrollTo(0, 0);
  }, [step]);

  const connect = (source: string) => {
    setReading(source);
    window.setTimeout(() => {
      setReading('');
      setSaved((s) => ({ ...s, connected: [...s.connected, source] }));
      track('account_linked', { source });
    }, 900);
  };

  // Nothing can be connected before the number is verified.
  const view = saved.name ? step : 'otp';
  let content: React.ReactNode = null;
  if (view === 'otp')
    content = (
      <>
        <header className="heading">
          <div className="eyebrow">STEP 1 OF 3 · VERIFY</div>
          <h1>
            Enter your six-digit <i>code.</i>
          </h1>
          <p>We sent it to +91 {saved.phone || 'your number'}. Your number is how your passport finds you at any table.</p>
        </header>
        <label htmlFor="name" className="section-label">
          NAME ON THE PASSPORT
        </label>
        <input id="name" className="input" autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya" />
        <label htmlFor="otp" className="section-label">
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
            setError('');
          }}
          placeholder="000000"
        />
        {error && (
          <p className="warning" role="alert">
            {error}
          </p>
        )}
        <div className="bottom">
          <button
            className="primary"
            onClick={() => {
              if (!name.trim()) return setError('Enter the name for your passport.');
              if (otp.length !== 6) return setError('Enter all 6 digits to continue.');
              setSaved((s) => ({ ...s, name: name.trim() }));
              track('signup_verified');
              navigate('/signup/connect');
            }}
          >
            <span>Verify and continue</span>
            <span className="arrow" aria-hidden="true">
              <Icon name="arrow" />
            </span>
          </button>
          <p className="fine">Prototype: no message is sent, and any six digits work.</p>
        </div>
      </>
    );
  else if (view === 'connect')
    content = (
      <>
        <header className="heading">
          <div className="eyebrow">STEP 2 OF 3 · CONNECT</div>
          <h1>
            Where do you <i>order?</i>
          </h1>
          <p>Connect what you use. Each one adds to your passport, and you can stop at any point.</p>
        </header>
        <div className="options">
          {sources.map((source) => {
            const done = saved.connected.includes(source);
            return (
              <button className={`option profile ${done ? 'selected' : ''}`} key={source} disabled={done || !!reading} onClick={() => connect(source)}>
                <span>
                  <strong>{source}</strong>
                  <small>{done ? `Connected · ${signupOrders.filter((o) => o.source === source).length} orders read` : `We read: ${reads[source]}`}</small>
                </span>
                <span>{done ? <Icon name="check" /> : reading === source ? 'Reading…' : 'Allow'}</span>
              </button>
            );
          })}
        </div>
        <p className="fine">Read-only. We never post, order or email for you. Tapping “Allow” is your consent for that source.</p>
        <div className="section-label" role="status">
          {graph.signals
            ? `${graph.signals} ORDERS · ${count('dish')} DISHES · ${count('cuisine')} CUISINES · ${count('place')} PLACES`
            : 'YOUR PASSPORT STARTS EMPTY'}
        </div>
        <GraphView graph={graph} compact />
        <div className="bottom">
          <button className="primary" disabled={!saved.connected.length || !!reading} onClick={() => navigate('/signup/passport')}>
            <span>{saved.connected.length === sources.length ? 'See my passport' : saved.connected.length ? 'That’s enough, see my passport' : 'Connect one to continue'}</span>
            <span className="arrow" aria-hidden="true">
              <Icon name="arrow" />
            </span>
          </button>
        </div>
      </>
    );
  else if (view === 'passport')
    content = (
      <>
        <header className="heading">
          <div className="eyebrow">
            STEP 3 OF 3 · LEARNED FROM {saved.connected.length} {saved.connected.length === 1 ? 'SOURCE' : 'SOURCES'} · {graph.signals} ORDERS
          </div>
          <h1>
            {saved.name}’s taste, <i>mapped.</i>
          </h1>
          <p>Tap any node to see why it’s in your passport. Drag to rearrange.</p>
        </header>
        <GraphView graph={graph} />
        <details className="cypher">
          <summary>How this is stored (Neo4j Cypher)</summary>
          <pre>{toCypher(graph)}</pre>
        </details>
        <div className="bottom">
          <Link className="primary" to="/t/demo/12">
            <span>Use it at a table</span>
            <span className="arrow" aria-hidden="true">
              <Icon name="arrow" />
            </span>
          </Link>
          {saved.connected.length < sources.length && (
            <button className="text-button" onClick={() => navigate('/signup/connect')}>
              Connect another source
            </button>
          )}
          <button
            className="text-button"
            onClick={() => {
              localStorage.removeItem(KEY);
              window.location.assign('/signup/index.html');
            }}
          >
            Delete this passport and start over
          </button>
        </div>
      </>
    );
  else if (step)
    content = (
      <header className="heading">
        <h1>
          Page not <i>found.</i>
        </h1>
        <p>
          <a href="/signup/index.html">Back to sign-up</a>
        </p>
      </header>
    );

  return (
    <main className="phone">
      <div className="topbar">
        <a href="/signup/index.html" className="brand">
          FOOD PASSPORT
        </a>
        <Link to="/t/demo/12" className="index-link">
          At a table?
        </Link>
      </div>
      {content}
    </main>
  );
}

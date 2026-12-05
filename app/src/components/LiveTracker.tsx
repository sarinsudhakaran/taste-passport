import { useEffect, useState } from 'react';
import { DEMO_SPEED } from '../config';
import type { Dish } from '../data/mock';

export type SentItem = { dish: Dish; qty: number; at: number; part: number; served: boolean };

/** Order status: Sent, Cooking, Served. Staff mark "Served" in the real product; here the diner taps it. */
export function LiveTracker({ items, onServed }: { items: SentItem[]; onServed: (index: number) => void }) {
  const [now, setNow] = useState(Date.now());
  const [told, setTold] = useState<number[]>([]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!items.length) return <div className="empty">Nothing has been sent to the kitchen yet.</div>;
  return (
    <>
      {items.map((item, i) => {
        const minutes = ((now - item.at) / 60000) * DEMO_SPEED;
        const left = Math.max(0, Math.ceil(item.dish.eta - minutes));
        const late = !item.served && minutes > item.dish.eta + 10;
        const status = item.served ? 'Served' : minutes < 1 ? 'Sent' : 'Cooking';
        return (
          <div className="review-item" key={i}>
            <div>
              <strong>
                {item.qty} × {item.dish.name}
              </strong>
              <p>
                Part {item.part} · {status}
                {!item.served && ` · ${left ? `about ${left} min` : 'any moment now'}`}
              </p>
              {late && (
                <p className="warning" role="status">
                  Taking longer than usual.{' '}
                  {told.includes(i) ? (
                    'Your waiter has been told.'
                  ) : (
                    <button className="link" onClick={() => setTold([...told, i])}>
                      Tell the waiter
                    </button>
                  )}
                </p>
              )}
            </div>
            {!item.served && (
              <button className="chip" onClick={() => onServed(i)}>
                It’s here
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}

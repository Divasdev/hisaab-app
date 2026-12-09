import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

const friends = ['Aditi', 'Dev', 'Mira', 'You'];

export function ExampleLedger() {
  const figure = useRef(null);
  const [take, setTake] = useState(0);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) {
      setTake(1);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < 0.35) return;
      setTake(1);
      observer.disconnect();
    }, { threshold: 0.35 });
    observer.observe(figure.current);
    return () => observer.disconnect();
  }, []);

  return (
    <figure ref={figure} className="bill-demo" aria-label="Example dinner split">
      <div key={take} className="dinner-example" data-playing={take > 0}>
        <div className="dinner-ticket" aria-hidden="true">
          <span className="paid-stamp">Paid</span>
          <div className="ticket-name">Dinner for 4</div>
          <strong>₹1,200</strong>
          <div className="ticket-rule" />
        </div>
        <div className="dinner-entry">
          <div className="entry-heading"><b>Flat 4B</b><span>Friday dinner</span></div>
          <p>Aditi paid <strong>₹1,200</strong></p>
          <p>Split equally between 4</p>
          <ul className="dinner-shares" aria-label="Each friend's share">
            {friends.map((name, index) => (
              <li key={name} style={{ '--share-delay': `${850 + index * 125}ms` }}>
                <span>{name}</span><b>₹300</b>
              </li>
            ))}
          </ul>
          <div className="entry-total"><span>You owe Aditi</span><strong>₹300</strong></div>
        </div>
      </div>
      <button type="button" className="bill-replay" onClick={() => setTake(value => value + 1)}>
        <Icon name="refresh" size={14} />
        Replay split
      </button>
    </figure>
  );
}

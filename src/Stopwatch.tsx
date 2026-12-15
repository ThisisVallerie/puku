import { memo, useEffect, useState } from 'react';

const ticks = Array.from({ length: 60 }, (_, i) =>
  <line key={i} transform={`rotate(${i * 6} 200 200)`} x1="200" x2="200" y1="12"
    y2={i % 5 ? 20 : 29} stroke={i % 5 ? '#89afb8' : 'var(--ink)'} strokeWidth={i % 5 ? 2 : 4}/>
);

export const Stopwatch = memo(function Stopwatch({ anchor, banked }: { anchor: number | null; banked: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (anchor === null) return;
    let frame: number;
    function update() {
      setNow(Date.now());
      frame = requestAnimationFrame(update);
    }
    update();
    return () => cancelAnimationFrame(frame);
  }, [anchor]);

  const ms = banked + (anchor === null ? 0 : Math.max(0, now - anchor));
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  const minutes = pad(ms / 60000);
  const seconds = pad(ms / 1000 % 60);
  const fraction = ms % 60000 / 60000;
  return <div className="dial watch-face">
    <svg viewBox="0 0 400 400" aria-hidden="true" strokeLinecap="round">
      {ticks}
      <circle cx="200" cy="200" r="158" fill="#fff" stroke="#deefee" strokeWidth="9"/>
      <circle cx="200" cy="200" r="158" fill="none" stroke="var(--teal)" strokeWidth="9"
        pathLength="1" strokeDasharray="1" strokeDashoffset={1 - fraction} transform="rotate(-90 200 200)"/>
      <g transform={`rotate(${fraction * 360} 200 200)`} fill="var(--orange)">
        <path d="M200 214V17" stroke="var(--orange)" strokeWidth="3.5"/>
        <circle cx="200" cy="17" r="6"/>
        <circle cx="200" cy="200" r="8" stroke="white" strokeWidth="2"/>
      </g>
    </svg>
    <output role="timer" style={{fontSize: (minutes.length > 3 ? 11 : minutes.length > 2 ? 13 : 15) + 'cqw'}}>
      {minutes}:{seconds}<small>.{pad(ms / 10 % 100)}</small>
    </output>
    <span>{anchor === null ? 'Paused' : 'Time elapsed'}</span>
  </div>;
});

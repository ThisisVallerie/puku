import { useEffect, useRef, useState } from 'react';
import { BellRing, Pause, Play, Video, Volume2, VolumeX } from 'lucide-react';

function CameraPreview() {
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!enabled) return;
    let closed = false;
    let stream: MediaStream | undefined;
    async function connect() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({video: true, audio: false});
        if (closed) stream.getTracks().forEach(track => track.stop());
        else if (video.current) video.current.srcObject = stream;
      } catch {
        if (!closed) {
          setEnabled(false);
          setError(true);
        }
      }
    }
    connect();
    return () => {
      closed = true;
      stream?.getTracks().forEach(track => track.stop());
    };
  }, [enabled]);

  return <aside className="camera">
    <span>Camera preview</span>
    {enabled ? <video ref={video} autoPlay muted playsInline /> : <Video size={27} />}
    {error && <small>Camera unavailable. Check permissions.</small>}
    <button onClick={() => { setError(false); setEnabled(!enabled); }}>
      {enabled ? 'Hide preview' : 'Enable camera'}
    </button>
  </aside>;
}

const sounds = [
  { id: 'bubble', name: 'Bubble Pop', url: new URL('../circus-bubble-pop.mp3', import.meta.url).href },
  { id: 'keypad', name: 'Keypad', url: new URL('../mocor-os-keypad-sound.mp3', import.meta.url).href }
];

function Notifications() {
  const [choice, setChoice] = useState(() => localStorage.getItem('puku-sound') || 'bubble');
  const audio = useRef<HTMLAudioElement>(null);
  const repeat = useRef<number | undefined>(undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  const settings = useRef<HTMLDetailsElement>(null);
  const [volume, setVolume] = useState(() => Number(localStorage.getItem('puku-volume') ?? 75));
  const previous = useRef(volume || 75);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const player = audio.current!;
    function outside(event: PointerEvent) {
      if (settings.current && !settings.current.contains(event.target as Node)) settings.current.open = false;
    }
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.clearInterval(repeat.current);
      player.pause();
    };
  }, []);

  function playReminder() {
    const player = audio.current!;
    if (!volume || !dialog.current?.open) return;
    player.volume = volume / 100;
    player.currentTime = 0;
    player.play().catch(() => {
      if (dialog.current?.open) setUnavailable(true);
    });
  }

  function changeVolume(level: number) {
    if (level) previous.current = level;
    setVolume(level);
    localStorage.setItem('puku-volume', String(level));
  }

  const sound = volume ? <Volume2 size={21}/> : <VolumeX size={21}/>;
  const toggle = () => changeVolume(volume ? 0 : previous.current);
  return <div className="sound-tools">
    <audio ref={audio} preload="auto" src={(sounds.find(item => item.id === choice) ?? sounds[0]).url}/>
    <button className="sample" onClick={() => {
      settings.current!.open = false;
      dialog.current?.showModal();
      setUnavailable(false);
      playReminder();
      window.clearInterval(repeat.current);
      repeat.current = window.setInterval(playReminder, 2500);
    }}><BellRing size={17}/>Sample reminder</button>
    <details ref={settings} onKeyDown={e => {
      if (e.key === 'Escape') {
        e.currentTarget.open = false;
        e.currentTarget.querySelector('summary')?.focus();
      }
    }}>
      <summary aria-label="Notification volume" title="Notification volume">{sound}</summary>
      <div className="volume-panel">
        <label htmlFor="reminder-sound">Reminder sound</label>
        <select id="reminder-sound" value={choice} onChange={event => {
          setChoice(event.target.value);
          localStorage.setItem('puku-sound', event.target.value);
        }}>
          {sounds.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <label htmlFor="voice-level">Volume <b>{volume}%</b></label>
        <div>
          <button onClick={toggle} aria-label={volume ? 'Mute' : 'Unmute'}>{sound}</button>
          <input id="voice-level" type="range" min="0" max="100" value={volume}
            onChange={e => changeVolume(Number(e.target.value))}/>
        </div>
      </div>
    </details>
    <dialog className="confirm-modal reminder" ref={dialog} aria-labelledby="reminder-title"
      onClick={event => {
        const box = event.currentTarget.getBoundingClientRect();
        const { clientX: x, clientY: y } = event;
        if (x < box.left || x > box.right || y < box.top || y > box.bottom) event.currentTarget.close();
      }}
      onClose={() => {
        window.clearInterval(repeat.current);
        audio.current?.pause();
      }}>
      <div className="reminder-fish" aria-hidden="true"/>
      <h2 id="reminder-title">Still with me?</h2>
      <p>Look back at your screen when you’re ready.</p>
      <small>Click outside or press Esc to dismiss.</small>
      {unavailable && <p role="status">Unable to play this reminder sound.</p>}
    </dialog>
  </div>;
}

function clock(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
}

type Props = {
  topic: string;
  start: Date;
  limit: number;
  onFinish: (topic: string, start: Date, seconds: number, end: Date) => void;
};

export function ActiveSession({ topic, start, limit, onFinish }: Props) {
  // Anchor each running interval to wall time so throttled tabs don't lose seconds.
  const [anchor, setAnchor] = useState<number | null>(start.getTime());
  const [banked, setBanked] = useState(0);
  const [now, setNow] = useState(start.getTime());
  const paused = anchor === null;
  const timer = Number.isFinite(limit);
  const elapsed = Math.floor((banked + (paused ? 0 : now - anchor)) / 1000);
  const done = elapsed >= limit;
  const display = timer ? Math.max(0, limit - elapsed) : elapsed;

  useEffect(() => {
    if (paused || done) return;
    const tick = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(tick);
  }, [paused, done]);

  const completed = useRef(false);
  useEffect(() => {
    if (!done || completed.current) return;
    completed.current = true;
    onFinish(topic, start, limit, new Date((anchor ?? now) + limit * 1000 - banked));
  }, [done, anchor, banked, limit, now, onFinish, start, topic]);

  function togglePause() {
    const time = Date.now();
    setNow(time);
    if (!paused) setBanked(banked + time - anchor);
    setAnchor(paused ? time : null);
  }

  function finish() {
    if (completed.current) return;
    completed.current = true;
    const time = Date.now();
    const active = banked + (paused ? 0 : time - anchor);
    const end = timer && active >= limit * 1000 && !paused ? time - (active - limit * 1000) : time;
    onFinish(topic, start, Math.min(limit, Math.floor(active / 1000)), new Date(end));
  }

  return <div className={paused ? 'setup active-session resting' : 'setup active-session'}>
    <div className="current-lines" aria-hidden="true"/>
    <header className="header-inner">
      <span className="brand">PUKU</span>
      <Notifications/>
    </header>
    <main>
      <section className={paused ? 'clock paused' : 'clock'}>
        <div className="session-state" role="status">
          {done ? 'Session complete' : paused ? 'Session paused' : 'Session active · Tracking off'}
        </div>
        <h1>{topic}</h1>
        <div className="dial">
          <svg className="progress-ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="48.7"/>
            <circle cx="50" cy="50" r="48.7" pathLength="100" strokeDasharray="100" strokeLinecap="round" transform="translate(100 0) scale(-1 1)"
              strokeDashoffset={timer ? 100 * (1 - display / limit) : 0}/>
          </svg>
          <output role="timer">{clock(display)}</output>
          <span>{done ? 'Time’s up!' : paused ? 'Paused' : timer ? 'remaining of ' + clock(limit) : 'Time elapsed'}</span>
        </div>
        <div className="clock-actions">
          {!done && <button className="button dark" onClick={togglePause}>
            {paused ? <Play size={18}/> : <Pause size={18}/>}
            {paused ? 'Resume' : 'Pause'}
          </button>}
          {!done && <button className="button end-session" onClick={finish}>End session</button>}
        </div>
      </section>
      {!paused && !done && <CameraPreview/>}
    </main>
  </div>;
}

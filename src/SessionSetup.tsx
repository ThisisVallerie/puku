import { useRef, useState } from 'react';
import { ActiveSession } from './ActiveSession';
import { ArrowRight, X } from 'lucide-react';
import { FocusTracker } from './FocusTracker';
import { createTrackingStats, type TrackingStats } from './tracking';
import './session.css';

type Props = {
  onCancel: () => void;
  onFinish: (topic: string, start: Date, seconds: number, end: Date, stats: TrackingStats) => void;
};

export function SessionSetup({ onCancel, onFinish }: Props) {
  const [topic, setTopic] = useState('');
  const [timer, setTimer] = useState(true);
  const [minutes, setMinutes] = useState('25');
  const [start, setStart] = useState<Date>();
  const [calibrated, setCalibrated] = useState(() => {
    try { return JSON.parse(localStorage.getItem('puku-calibration-v1') || 'null')?.valid === true; } catch { return false; }
  });
  const [showCalibrationPrompt, setShowCalibrationPrompt] = useState(false);
  const statsRef = useRef<TrackingStats>(createTrackingStats());
  if (start) return <ActiveSession topic={topic.trim()} start={start}
    limit={timer ? Number(minutes) * 60 : Infinity} onFinish={onFinish} />;

  return <div className="setup">
    <div className="current-lines" aria-hidden="true" />
    <header className="header-inner">
      <button className="brand" onClick={onCancel} aria-label="PUKU home">PUKU</button>
      <button className="button cancel" onClick={onCancel}><X size={19}/>Cancel</button>
    </header>
    <main>
      <form className="setup-card" onSubmit={event => {
        event.preventDefault();
        if (!calibrated) { setShowCalibrationPrompt(true); return; }
        setStart(new Date());
      }}>
        <h1>Set up your session</h1>
        <label>Study topic or task
          <input required pattern=".*\S.*" value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. Operating Systems" />
        </label>
        <fieldset>
          <legend>Time mode</legend>
          <div className="modes">
            <button type="button" aria-pressed={timer} onClick={() => setTimer(true)}>Timer</button>
            <button type="button" aria-pressed={!timer} onClick={() => setTimer(false)}>Stopwatch</button>
          </div>
        </fieldset>
        {timer ? <>
          <label>Duration (minutes)
            <input type="number" min="1" required value={minutes} onChange={e => setMinutes(e.target.value)} />
          </label>
          <div className="presets">
            {[15, 25, 45, 60].map(n => <button key={n} type="button" aria-pressed={Number(minutes) === n} onClick={() => setMinutes(String(n))}>{n} min</button>)}
          </div>
        </> : <p className="mode-note">The stopwatch counts up until you end the session.</p>}
        <button className="button start">Start session</button>
      </form>
      <FocusTracker active={false} statsRef={statsRef} onReminder={() => undefined}
        onTrackingChange={() => undefined} onCalibrationChange={setCalibrated}/>
    </main>
    {showCalibrationPrompt && <div className="calibration-prompt-backdrop" role="presentation" onClick={() => setShowCalibrationPrompt(false)}>
      <section className="calibration-prompt" role="dialog" aria-modal="true" aria-labelledby="calibration-prompt-title" onClick={event => event.stopPropagation()}>
        <span className="calibration-prompt-icon">◎</span>
        <h2 id="calibration-prompt-title">Calibration required</h2>
        <p>Calibrate your camera first so PUKU can track your focus during the session.</p>
        <button className="button start" onClick={() => setShowCalibrationPrompt(false)}>Got it <ArrowRight size={17}/></button>
      </section>
    </div>}
  </div>;
}

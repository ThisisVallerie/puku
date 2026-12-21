import { useRef, useState } from 'react';
import { ActiveSession } from './ActiveSession';
import { Calibration } from './Access';
import { readCalibration } from './engine/hooks/useCalibration';
import { ScanFace, X } from 'lucide-react';
import type { TrackingStats } from './tracking';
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
  const [calibrating, setCalibrating] = useState(false);
  const prompt = useRef<HTMLDialogElement>(null);
  if (calibrating) return <Calibration backLabel="Back to setup" finish={() => setCalibrating(false)}/>;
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
        if (!readCalibration()) {
          prompt.current?.showModal();
          return;
        }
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
    </main>
    <dialog className="confirm-modal calibration-prompt" ref={prompt}
      aria-labelledby="calibration-title" aria-describedby="calibration-info">
      <ScanFace size={36} aria-hidden="true"/>
      <h2 id="calibration-title">Calibration required</h2>
      <p id="calibration-info">Calibrate your face before starting your first session on this device. Your session settings will be waiting for you.</p>
      <div className="modal-actions">
        <button className="button dark" onClick={() => setCalibrating(true)}>Calibrate now</button>
        <button className="button" onClick={() => prompt.current?.close()}>Back to setup</button>
      </div>
    </dialog>
  </div>;
}

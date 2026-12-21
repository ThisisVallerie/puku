import { readCalibration } from './engine/hooks/useCalibration';
import { message } from './data/api';
import { BubbleTrail } from './BubbleTrail';
import { userKey, saveAccount, type Account } from './data/accounts';
import { REMINDER_OPTIONS, reminderDelay } from './settings';
import type { StudySession } from './types';
import { useMemo, useState } from 'react';
import { BellRing, Check, ScanFace } from 'lucide-react';
import { useReminderAudio } from './ReminderAudio';
import './profile.css';

function fmt(minutes: number) {
  const total = Math.round(minutes), h = Math.floor(total / 60), m = total % 60;
  return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`;
}

function longestStreak(dates: string[]) {
  const days = [...new Set(dates)].sort().map(d => Math.round(new Date(`${d}T12:00:00`).getTime() / 86400000));
  let best = 0, run = 0;
  days.forEach((day, i) => { run = i > 0 && day - days[i - 1] === 1 ? run + 1 : 1; best = Math.max(best, run); });
  return best;
}

export function Profile({ sessions, account, onSave, logout }: {
  sessions: StudySession[]; account: Account; onSave: (account: Account) => void; logout: () => void;
}) {
  const calibrated = !!readCalibration();
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(account);
  const [saved, setSaved] = useState(false);
  const [preview, setPreview] = useState(() => localStorage.getItem(userKey('puku-preview')) !== 'false');
  const [delay, setDelay] = useState(reminderDelay);
  const { controls, player, volume, play, unavailable } = useReminderAudio();

  const stats = useMemo(() => {
    const tracked = sessions.filter(s => !s.untracked && s.durationMinutes > 0);
    const trackedTime = tracked.reduce((sum, s) => sum + s.durationMinutes, 0);
    const onScreen = tracked.reduce((sum, s) => sum + s.onScreenMinutes, 0);
    const best = tracked.reduce((max, s) => Math.max(max, s.onScreenMinutes / s.durationMinutes), 0);
    const streak = longestStreak(sessions.map(s => s.date));
    return {
      total: sessions.reduce((sum, s) => sum + s.durationMinutes, 0),
      onScreenPct: trackedTime ? Math.round(onScreen / trackedTime * 100) + '%' : '—',
      reminders: sessions.reduce((sum, s) => sum + s.reminders, 0),
      count: sessions.length,
      streak: streak ? streak + (streak === 1 ? ' day' : ' days') : '—',
      best: tracked.length ? Math.round(best * 100) + '%' : '—'
    };
  }, [sessions]);

  return <main className="page profile-page">
    <BubbleTrail/>
    <h1>Profile</h1>
    <div className="detail-metrics profile-metrics">
      <div className="metric mint"><span className="metric-label">Total study time</span><strong>{fmt(stats.total)}</strong></div>
      <div className="metric blue"><span className="metric-label">Avg. on-screen</span><strong>{stats.onScreenPct}</strong></div>
      <div className="metric peach"><span className="metric-label">Reminders so far</span><strong>{stats.reminders}</strong></div>
    </div>
    <div className="profile-grid">
      <form className="profile-card account" onChange={() => { setSaved(false); setError(''); }} onSubmit={async event => {
        event.preventDefault();
        const next = { ...draft, name: draft.name.trim() };
        try {
          await saveAccount(next);
        } catch (error) {
          return setError(message(error));
        }
        setDraft(next);
        onSave(next);
        setSaved(true);
      }}>
        <h2>Account</h2>
        <label>Name
          <input required pattern=".*\S.*" maxLength={50} autoComplete="name" value={draft.name}
            onChange={e => setDraft({ ...draft, name: e.target.value })}/>
        </label>
        <label>Email
          <input required type="email" autoComplete="email" value={draft.email}
            onChange={e => setDraft({ ...draft, email: e.target.value })}/>
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="button dark" aria-live="polite">{saved ? <><Check size={18}/>Changes saved</> : 'Save changes'}</button>
        <p>Study settings stay on this device.</p>
        <button className="button logout" type="button" onClick={logout}>Log out</button>
      </form>
      <div className="preferences">
        <section className="profile-card">
          <h2>Study history</h2>
        <div className="stat-row"><span>Sessions</span><b>{stats.count}</b></div>
        <div className="stat-row"><span>Longest streak</span><b>{stats.streak}</b></div>
        <div className="stat-row"><span>Best focus session</span><b>{stats.best}</b></div>
        </section>
        <section className="profile-card">
          <h2>Study settings</h2>
          {player}
          <div className="sound-options">{controls}</div>
          <button className="button test-sound" disabled={!volume} onClick={play}>
            <BellRing size={17}/>{volume ? 'Test reminder' : 'Sound muted'}
          </button>
          {unavailable && <p role="status">Unable to play this reminder sound.</p>}
          <div className="preview-row">
            <div><strong>Show webcam preview</strong><p>Show camera controls during sessions.</p></div>
            <button role="switch" aria-label="Show webcam preview" aria-checked={preview} onClick={() => {
              localStorage.setItem(userKey('puku-preview'), String(!preview));
              setPreview(!preview);
            }}/>
          </div>
          <div role="group" aria-label="Look-away delay">
            <strong>Remind me after looking away for</strong>
            <div className="presets">
              {REMINDER_OPTIONS.map(seconds => <button key={seconds} aria-pressed={delay === seconds} onClick={() => {
                localStorage.setItem(userKey('puku-delay'), String(seconds));
                setDelay(seconds);
              }}>{seconds} sec</button>)}
            </div>
          </div>
        </section>
        <section className="calibration">
          <ScanFace size={34} aria-hidden="true"/>
          <div><h2>Face calibration</h2><p>{calibrated ? 'Saved on this device. Recalibrate if you move your camera.' : 'Use your webcam to calibrate focus tracking in seven steps.'}</p></div>
          <a className="button dark" href="#/calibration?from=profile">{calibrated ? 'Recalibrate' : 'Calibrate face'}</a>
        </section>
      </div>
    </div>
  </main>;
}

import { useMemo, useState } from 'react';
import { BubbleTrail } from './BubbleTrail';
import { REMINDER_OPTIONS, type Settings } from './settings';
import type { StudySession } from './types';

const timingNotes: Record<number, string> = {
  5: 'Sensitive: Puku pops up after 5 seconds of looking away.',
  10: 'Balanced: Puku pops up after 10 seconds of looking away.',
  30: 'Gentle: Puku pops up after 30 seconds of looking away.'
};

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

export function Profile({ sessions, settings, onSave }: { sessions: StudySession[]; settings: Settings; onSave: (next: Settings) => void }) {
  const [name, setName] = useState(settings.name);
  const [reminderSec, setReminderSec] = useState(settings.reminderSec);
  const [saved, setSaved] = useState(false);
  const dirty = name.trim() !== settings.name || reminderSec !== settings.reminderSec;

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

  function save() {
    onSave({ name: name.trim() || settings.name, reminderSec });
    setSaved(true);
  }

  return <main className="page profile-page"><BubbleTrail/>
    <div className="page-heading"><h1>Your <em>profile</em></h1><div className="mascot" aria-hidden="true"/></div>
    <div className="detail-metrics profile-metrics">
      <div className="metric mint"><span className="metric-label">Total study time</span><strong>{fmt(stats.total)}</strong></div>
      <div className="metric blue"><span className="metric-label">Avg. on-screen</span><strong>{stats.onScreenPct}</strong></div>
      <div className="metric peach"><span className="metric-label">Reminders so far</span><strong>{stats.reminders}</strong></div>
    </div>
    <div className="profile-layout">
      <section className="profile-panel">
        <h2>{settings.name}</h2>
        <p className="card-note">Your study at a glance</p>
        <div className="stat-row"><span>Sessions</span><b>{stats.count}</b></div>
        <div className="stat-row"><span>Longest streak</span><b>{stats.streak}</b></div>
        <div className="stat-row"><span>Best focus session</span><b>{stats.best}</b></div>
      </section>
      <section className="profile-panel">
        <h2>Reminder <em>timing</em></h2>
        <p className="card-note">How long you can look away before Puku pops up. This also applies when your face leaves the camera.</p>
        <div className="timing" role="group" aria-label="Reminder timing">
          {REMINDER_OPTIONS.map(sec => <button key={sec} aria-pressed={reminderSec === sec} onClick={() => { setReminderSec(sec); setSaved(false); }}>{sec} sec</button>)}
        </div>
        <p className="card-note" aria-live="polite">{timingNotes[reminderSec]}</p>
        <label className="name-field">Display name
          <input value={name} maxLength={30} onChange={event => { setName(event.target.value); setSaved(false); }}/>
        </label>
        <div className="profile-actions">
          {saved && !dirty && <span role="status">Saved ✓</span>}
          <button className="button" onClick={save} disabled={!dirty}>Save changes</button>
        </div>
      </section>
    </div>
  </main>;
}

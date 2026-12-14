import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bell, CalendarDays, ChevronLeft, ChevronRight, Clock3, Eye, Menu, Pencil, Trash2, X } from 'lucide-react';
import { sessionRepository } from './data/sessionRepository';
import type { DistractionType, StudySession } from './types';

type Route = { page: 'home' } | { page: 'journal' } | { page: 'detail'; id: string };

const categoryLabels: Record<DistractionType, string> = {
  lookedDown: 'Looked down', turnedSide: 'Turned left or right',
  lookedUp: 'Looked up', eyesAway: 'Eyes glanced away'
};
const colors = ['mint', 'blue', 'peach', 'mint'];

function parseRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash.startsWith('journal/')) return { page: 'detail', id: hash.slice('journal/'.length) };
  if (hash === 'journal') return { page: 'journal' };
  return { page: 'home' };
}

function navigate(path: string) {
  window.location.hash = path;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function dateValue(iso: string) { return new Date(`${iso}T12:00:00`); }
function longDate(iso: string) { return new Intl.DateTimeFormat('en-US', { weekday: 'long', day: 'numeric', month: 'long' }).format(dateValue(iso)); }
function monthLabel(date: Date) { return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date); }
function duration(minutes: number) { const h = Math.floor(minutes / 60); const m = minutes % 60; return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`; }

function Logo() {
  return <span className="logo-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M11 12h18l2 5v13c0 3-3 5-6 5H15c-3 0-6-2-6-5V17l2-5Z" fill="#bde8ef" stroke="#e77b7d" strokeWidth="2"/><path d="M9 12c-2-4 2-7 5-5 2-3 5-3 7-1 3-2 6-1 7 1 4-1 6 2 4 5H9Z" fill="#fffaf6" stroke="#e77b7d" strokeWidth="2"/><circle cx="20" cy="24" r="8" fill="#f7aa78"/><circle cx="17" cy="22" r="1" fill="#243d50"/><circle cx="23" cy="22" r="1" fill="#243d50"/><path d="M17 26q3 3 6 0" fill="none" stroke="#243d50" strokeLinecap="round" strokeWidth="1.5"/></svg></span>;
}

function Header({ page }: { page: Route['page'] }) {
  const [open, setOpen] = useState(false);
  return <header className="site-header"><div className="header-inner">
    <button className="brand" onClick={() => navigate('/')} aria-label="Fokus home"><Logo /><span>Fokus</span></button>
    <nav className={open ? 'primary-nav open' : 'primary-nav'} aria-label="Primary navigation">
      <button className={page === 'home' ? 'active' : ''} onClick={() => { navigate('/'); setOpen(false); }}>Home</button>
      <button className={page !== 'home' ? 'active' : ''} onClick={() => { navigate('/journal'); setOpen(false); }}>Journal</button>
      <button disabled title="Profile screen is coming next">Profile</button>
    </nav>
    <div className="header-actions"><span className="avatar" title="Demo profile">A</span><button className="mobile-menu icon-button" onClick={() => setOpen(!open)} aria-label="Toggle menu"><Menu size={21}/></button></div>
  </div></header>;
}

function Calendar({ month, onMonth, selected, onSelect, sessions }: {
  month: Date; onMonth: (date: Date) => void; selected: string; onSelect: (date: string) => void; sessions: StudySession[];
}) {
  const year = month.getFullYear(); const monthIndex = month.getMonth();
  const firstOffset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevDays = new Date(year, monthIndex, 0).getDate();
  const cells = Array.from({ length: Math.ceil((firstOffset + daysInMonth) / 7) * 7 }, (_, i) => {
    const day = i - firstOffset + 1;
    const date = new Date(year, monthIndex, day);
    return { day: day < 1 ? prevDays + day : day > daysInMonth ? day - daysInMonth : day, date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`, outside: date.getMonth() !== monthIndex };
  });
  const count = (date: string) => sessions.filter((s) => s.date === date).length;
  return <section className="calendar-card" aria-label="Study calendar">
    <div className="calendar-title"><button className="icon-button" onClick={() => onMonth(new Date(year, monthIndex - 1, 1))} aria-label="Previous month"><ChevronLeft size={18}/></button><h3>{monthLabel(month)}</h3><button className="icon-button" onClick={() => onMonth(new Date(year, monthIndex + 1, 1))} aria-label="Next month"><ChevronRight size={18}/></button></div>
    <div className="calendar-grid weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((d) => <span key={d}>{d}</span>)}</div>
    <div className="calendar-grid dates">{cells.map((cell) => <button key={cell.date} className={`date-cell ${cell.outside ? 'outside' : ''} ${cell.date === selected ? 'selected' : ''} ${count(cell.date) ? 'has-session' : ''}`} onClick={() => { onSelect(cell.date); if (cell.outside) onMonth(dateValue(cell.date)); }} aria-label={`${longDate(cell.date)}, ${count(cell.date)} sessions`} aria-pressed={cell.date === selected}><span>{cell.day}</span>{count(cell.date) > 0 && <i />}</button>)}</div>
    <div className="calendar-legend"><span className="legend-dot"/> Study session</div>
  </section>;
}

function Metric({ label, value, tone, icon }: { label: string; value: string; tone: string; icon?: React.ReactNode }) {
  return <div className={`metric ${tone}`}><span className="metric-label">{icon}{label}</span><strong>{value}</strong></div>;
}

function SessionRow({ session, index }: { session: StudySession; index: number }) {
  return <button className={`session-row ${colors[index % colors.length]}`} onClick={() => navigate(`/journal/${session.id}`)}>
    <span className="duration-chip">{duration(session.durationMinutes)}</span><span className="session-main"><strong>{session.topic}</strong><small>{longDate(session.date)} · {session.startedAt} · {session.reminders ? `${session.reminders} reminder${session.reminders > 1 ? 's' : ''}` : 'No reminders'}</small></span><ChevronRight size={18}/>
  </button>;
}

function Home({ sessions }: { sessions: StudySession[] }) {
  const selectedInitial = '2026-12-08';
  const [selected, setSelected] = useState(selectedInitial);
  const [month, setMonth] = useState(dateValue(selectedInitial));
  const todaySessions = sessions.filter((s) => s.date === selectedInitial);
  const total = todaySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const onScreen = todaySessions.reduce((sum, s) => sum + s.onScreenMinutes, 0);
  const reminders = todaySessions.reduce((sum, s) => sum + s.reminders, 0);
  return <main className="page home-page"><div className="hero"><div><span className="eyebrow">Tuesday, 8 December</span><h1>Good afternoon, Angel!</h1><p>Ready for another focused session?</p></div><div className="hero-end"><div className="hero-mascot"><Logo /></div><button className="button orange" disabled title="Study session setup is coming next">Start study session</button></div></div>
    <div className="home-metrics"><Metric label="Study today" value={duration(total)} tone="mint" icon={<Clock3 size={16}/>} /><Metric label="Estimated on-screen time" value={total ? `${Math.round(onScreen / total * 100)}%` : '0%'} tone="blue" icon={<Eye size={16}/>} /><Metric label="Reminders today" value={String(reminders)} tone="peach" icon={<Bell size={16}/>} /></div>
    <div className="home-lower"><Calendar month={month} onMonth={setMonth} selected={selected} onSelect={setSelected} sessions={sessions}/><section className="recent"><div className="section-title"><h2>Recent study sessions</h2><button className="text-link" onClick={() => navigate('/journal')}>View journal <ChevronRight size={15}/></button></div><div className="session-list">{sessions.slice(0,4).map((s,i) => <SessionRow key={s.id} session={s} index={i}/>)}</div></section></div>
  </main>;
}

function Journal({ sessions }: { sessions: StudySession[] }) {
  const [selected, setSelected] = useState('2026-12-08');
  const [month, setMonth] = useState(dateValue(selected));
  const daily = sessions.filter((s) => s.date === selected);
  const total = daily.reduce((sum, s) => sum + s.durationMinutes, 0);
  return <main className="page journal-page"><div className="page-heading"><span className="heading-icon"><CalendarDays size={22}/></span><h1>Journal</h1><p>Select a date to see what you studied.</p></div>
    <div className="journal-layout"><Calendar month={month} onMonth={setMonth} selected={selected} onSelect={setSelected} sessions={sessions}/><section className="daily-panel"><h2>{longDate(selected)}</h2><div className="daily-metrics"><Metric label="Sessions" value={String(daily.length)} tone="mint"/><Metric label="Total time" value={duration(total)} tone="blue"/></div>{daily.length ? <div className="session-list">{daily.map((s,i) => <SessionRow key={s.id} session={s} index={i}/>)}</div> : <div className="empty-state"><CalendarDays size={28}/><strong>No study sessions</strong><span>Choose a highlighted date to see your entries.</span></div>}</section></div>
  </main>;
}

function Detail({ session, onChanged }: { session: StudySession; onChanged: () => void }) {
  const [showDelete, setShowDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [studied, setStudied] = useState(session.studied);
  const [reflection, setReflection] = useState(session.reflection);
  const [rating, setRating] = useState(session.rating);
  const away = Math.max(0, session.durationMinutes - session.onScreenMinutes);
  const max = Math.max(...Object.values(session.distractions), 1);
  const save = () => { sessionRepository.update(session.id, { studied, reflection, rating }); setEditing(false); onChanged(); };
  const remove = () => { sessionRepository.remove(session.id); onChanged(); navigate('/journal'); };
  const [hours, minutes] = session.startedAt.split(':').map(Number);
  const end = new Date(2026, 0, 1, hours, minutes + session.durationMinutes).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  return <main className="page detail-page"><button className="back-link" onClick={() => navigate('/journal')}><ArrowLeft size={16}/> Back to journal</button><div className="detail-top"><div><span className="eyebrow">{longDate(session.date)} · {session.startedAt}–{end}</span><h1>{session.topic}</h1></div><div className="detail-actions"><button className="button outline" onClick={() => setEditing(!editing)}><Pencil size={15}/>{editing ? 'Cancel edit' : 'Edit entry'}</button><button className="button danger-outline" onClick={() => setShowDelete(true)}><Trash2 size={15}/>Delete</button></div></div>
    <div className="detail-metrics"><Metric label="Study duration" value={duration(session.durationMinutes)} tone="mint"/><Metric label="On-screen (estimated)" value={duration(session.onScreenMinutes)} tone="blue"/><Metric label="Looking away" value={duration(away)} tone="plain"/><Metric label="Reminders" value={String(session.reminders)} tone="peach"/></div>
    <div className="detail-lower"><section className="reflection-card"><div className="detail-field"><h3>What did you study?</h3>{editing ? <input value={studied} onChange={(e) => setStudied(e.target.value)} /> : <p>{session.studied || 'No study notes recorded.'}</p>}</div><div className="detail-field"><h3>How was your study session?</h3>{editing ? <div className="rating-options">{(['Great','Good','Okay','Hard'] as const).map((r) => <button key={r} className={rating === r ? 'chosen' : ''} onClick={() => setRating(r)}>{r}</button>)}</div> : <p>{session.rating || 'No rating recorded.'}</p>}</div><div className="detail-field"><h3>What distracted you?</h3><p>{session.distractedBy.length ? session.distractedBy.join(', ') : 'Nothing recorded.'}</p></div><div className="detail-field"><h3>Personal reflection</h3>{editing ? <textarea value={reflection} onChange={(e) => setReflection(e.target.value)} rows={4}/> : <p>{session.reflection || 'No reflection recorded.'}</p>}</div>{editing && <button className="button dark save-button" onClick={save}>Save changes</button>}</section>
      <section className="distraction-card"><h2>Detected distractions</h2>{(Object.keys(categoryLabels) as DistractionType[]).map((key) => <div className="distraction-item" key={key}><div className="distraction-label"><span>{categoryLabels[key]}</span><strong>{session.distractions[key]}</strong></div><div className="bar-track"><span style={{width:`${session.distractions[key]/max*100}%`}} /></div></div>)}<p className="card-note">Estimates from head position and gaze. They may not be exact.</p></section></div>
    {showDelete && <div className="modal-backdrop" role="presentation" onMouseDown={() => setShowDelete(false)}><div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-title" onMouseDown={(e) => e.stopPropagation()}><button className="modal-close icon-button" onClick={() => setShowDelete(false)} aria-label="Close"><X size={18}/></button><h2 id="delete-title">Delete this entry?</h2><p>Your reflection and session statistics will be removed. This cannot be undone.</p><div className="modal-actions"><button className="button outline" onClick={() => setShowDelete(false)}>Keep entry</button><button className="button danger-outline" onClick={remove}>Delete entry</button></div></div></div>}
  </main>;
}

export function App() {
  const [route, setRoute] = useState<Route>(parseRoute);
  const [sessions, setSessions] = useState(() => sessionRepository.list());
  useEffect(() => { const sync = () => setRoute(parseRoute()); window.addEventListener('hashchange', sync); return () => window.removeEventListener('hashchange', sync); }, []);
  const session = useMemo(() => route.page === 'detail' ? sessions.find((s) => s.id === route.id) : undefined, [route, sessions]);
  return <><Header page={route.page}/>{route.page === 'home' ? <Home sessions={sessions}/> : route.page === 'journal' ? <Journal sessions={sessions}/> : session ? <Detail key={session.id} session={session} onChanged={() => setSessions(sessionRepository.list())}/> : <main className="page not-found"><h1>Entry not found</h1><p>It may have been deleted.</p><button className="button dark" onClick={() => navigate('/journal')}>Back to journal</button></main>}</>;
}

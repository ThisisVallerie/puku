import { Profile } from './Profile';
import { ApiError, request, message } from './data/api';
import { currentId, userKey, logout, type Account } from './data/accounts';
import { Auth, Calibration, Welcome } from './Access';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bell, CalendarDays, ChevronLeft, ChevronRight, Clock3, Eye, Menu, Trash2 } from 'lucide-react';
import { Topics, Explanation, readExplanation } from './StudyNotes';
import { SessionSetup } from './SessionSetup';
import { BubbleTrail } from './BubbleTrail';
import { sessionRepository } from './data/sessionRepository';
import type { DistractionType, StudySession } from './types';

type Route = { page: 'profile' } | { page: 'setup' } | { page: 'home' } | { page: 'journal' } | { page: 'detail'; id: string };

const categoryLabels: Record<DistractionType, string> = {
  lookedDown: 'Looked down', turnedSide: 'Turned left or right',
  lookedUp: 'Looked up', eyesAway: 'Eyes glanced away'
};
const ratingIcons = {
  Hard: new URL('./puffer.png', import.meta.url).href,
  Good: new URL('./jelly.png', import.meta.url).href,
  Okay: new URL('./fish.png', import.meta.url).href,
  Great: new URL('./star.png', import.meta.url).href
} satisfies Record<Exclude<StudySession['rating'], ''>, string>;

const colors = ['mint', 'blue', 'peach', 'mint'];

function parseRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash === 'session') return { page: 'setup' };
  if (hash.startsWith('journal/')) return { page: 'detail', id: hash.slice('journal/'.length) };
  if (hash.split('?')[0] === 'journal') return { page: 'journal' };
  if (hash === 'profile') return { page: 'profile' };
  return { page: 'home' };
}

function navigate(path: string) {
  window.location.hash = path;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function localDay(now = new Date()) {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function dateValue(iso: string) { return new Date(`${iso}T12:00:00`); }
function longDate(iso: string) { return new Intl.DateTimeFormat('en-US', { weekday: 'long', day: 'numeric', month: 'long' }).format(dateValue(iso)); }
function monthLabel(date: Date) { return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(date); }
function duration(minutes: number) {
  if (minutes > 0 && minutes < 1) return '<1m';
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return h ? h + 'h' + (m ? ' ' + m + 'm' : '') : m + 'm';
}

function Header({ page, name }: { page: Route['page']; name: string }) {
  const [open, setOpen] = useState(false);
  return <header className="site-header"><div className="header-inner">
    <button className="brand" onClick={() => navigate('/')} aria-label="PUKU home"><span>PUKU</span></button>
    <nav className={open ? 'primary-nav open' : 'primary-nav'} aria-label="Primary navigation">
      <button className={page === 'home' ? 'active' : ''} onClick={() => { navigate('/'); setOpen(false); }}>Home</button>
      <button className={page === 'journal' || page === 'detail' ? 'active' : ''} onClick={() => { navigate('/journal'); setOpen(false); }}>Journal</button>
      <button className={page === 'profile' ? 'active' : ''} onClick={() => { navigate('/profile'); setOpen(false); }}>Profile</button>
    </nav>
    <div className="header-actions"><button className="avatar" aria-label="Open profile" onClick={() => { navigate('/profile'); setOpen(false); }}>{Array.from(name)[0].toUpperCase()}</button><button className="mobile-menu icon-button" onClick={() => setOpen(!open)} aria-label="Toggle menu"><Menu size={21}/></button></div>
  </div></header>;
}

function Calendar({ month, onMonth, selected, onSelect, sessions, home }: {
  home?: boolean;
  month: Date; onMonth: (date: Date) => void; selected: string; onSelect: (date: string) => void; sessions: StudySession[];
}) {
  const today = localDay();
  const year = month.getFullYear(); const monthIndex = month.getMonth();
  const firstOffset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevDays = new Date(year, monthIndex, 0).getDate();
  const cells = Array.from({ length: Math.ceil((firstOffset + daysInMonth) / 7) * 7 }, (_, i) => {
    const day = i - firstOffset + 1;
    const date = new Date(year, monthIndex, day);
    return { day: day < 1 ? prevDays + day : day > daysInMonth ? day - daysInMonth : day, date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`, outside: date.getMonth() !== monthIndex };
  });
  const dayStats = useMemo(() => {
    const days = new Map<string, { count: number; rating: StudySession['rating'] }>();
    // The repository lists sessions newest first, so keep the first rating for each date.
    for (const { date, rating } of sessions) {
      const day = days.get(date);
      if (day) day.count++;
      else days.set(date, { count: 1, rating });
    }
    return days;
  }, [sessions]);
  return <section className="calendar-card" aria-label="Study calendar">
    <input hidden className="compact-date" type="date" aria-label="Journal date" value={selected}
      onChange={event => {
        const value = event.target.value;
        if (value) { onMonth(dateValue(value)); onSelect(value); }
      }}/>
    <div className="calendar-title"><button className="icon-button" onClick={() => onMonth(new Date(year, monthIndex - 1, 1))} aria-label="Previous month"><ChevronLeft size={18}/></button><h3>{monthLabel(month)}</h3><button className="icon-button" onClick={() => onMonth(new Date(year, monthIndex + 1, 1))} aria-label="Next month"><ChevronRight size={18}/></button></div>
    <div className="calendar-grid weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((d) => <span key={d}>{d}</span>)}</div>
    <div className="calendar-grid dates">{cells.map(cell => {
      const { count, rating } = dayStats.get(cell.date) ?? { count: 0, rating: '' };
      const description = longDate(cell.date) + ', ' + count + (count === 1 ? ' session' : ' sessions')
        + (rating ? ', latest rating ' + rating : '');
      return <button key={cell.date}
        className={['date-cell', cell.outside && 'outside', selected === cell.date && 'selected', count > 0 && 'has-session'].filter(Boolean).join(' ')}
        onClick={() => { if (cell.outside) onMonth(dateValue(cell.date)); onSelect(cell.date); }}
        title={description} aria-label={description} aria-current={cell.date === today ? 'date' : undefined} aria-pressed={cell.date === selected}>
        <span>{cell.day}</span>
        {rating && <img className="rating-icon" src={ratingIcons[rating]} alt="" draggable={false}/>}
        {count > 0 && <span className="session-dots" aria-hidden="true">
          {Array.from({length: Math.min(count, 3)}, (_, i) => <i key={i}/>)}
          {count > 3 && <small>+{count - 3}</small>}
        </span>}
      </button>;
    })}</div>
    <div className="calendar-footer">
      <button className="today-button" onClick={() => {
        const day = localDay();
        onMonth(dateValue(day));
        if (!home) onSelect(day);
      }}>Today</button>
    </div>
  </section>;
}

function Metric({ label, value, tone, icon }: { label: string; value: string; tone: string; icon?: React.ReactNode }) {
  return <div className={`metric ${tone}`}><span className="metric-label">{icon}{label}</span><strong>{value}</strong></div>;
}

function SessionRow({ session, index, recent }: { session: StudySession; index: number; recent?: boolean }) {
  return <button className={`session-row ${colors[index % colors.length]}`} onClick={() => navigate(recent ? `/journal?date=${session.date}` : `/journal/${session.id}`)}>
    <span className="book" aria-hidden="true" /><span className="session-main"><strong>{session.topic}</strong><small>{longDate(session.date)} · {session.startedAt.slice(0,5)} {session.untracked ? '' : '·'} {session.untracked ? '' : session.reminders ? `${session.reminders} reminder${session.reminders > 1 ? 's' : ''}` : 'No reminders'}</small></span><span className="duration-chip">{duration(session.durationMinutes)}</span><ChevronRight size={18}/>
  </button>;
}

function Home({ sessions, name }: { sessions: StudySession[]; name: string }) {
  const [selected, setToday] = useState(localDay);
  const [month, setMonth] = useState(() => dateValue(selected));
  useEffect(() => {
    const timer = window.setInterval(() => {
      const today = localDay();
      if (selected !== today) {
        setToday(today);
        setMonth(dateValue(today));
      }
    }, 60000);
    return () => window.clearInterval(timer);
  }, [selected]);
  const todaySessions = sessions.filter((s) => s.date === selected);
  const total = todaySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const tracked = todaySessions.filter(s => !s.untracked);
  const trackedTime = tracked.reduce((sum,s) => sum + s.durationMinutes, 0);
  const onScreen = tracked.reduce((sum, s) => sum + s.onScreenMinutes, 0);
  const reminders = todaySessions.reduce((sum, s) => sum + s.reminders, 0);
  return <main className="page home-page">
    <BubbleTrail />
    <div className="hero">
      <div className="hero-copy">
        <time dateTime={selected}>{dateValue(selected).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</time>
        <h1>Good afternoon, <em>{name.split(/\s+/)[0]}!</em></h1>
        <button className="button start" onClick={() => navigate('/session')}>Start study session <span aria-hidden="true">↗</span></button>
      </div>
      <div className="mascot" aria-hidden="true" />
    </div>
    <div className="home-metrics"><Metric label="Study today" value={duration(total)} tone="mint" icon={<Clock3 size={18}/>} /><Metric label="Estimated on-screen time" value={trackedTime ? `${Math.round(onScreen / trackedTime * 100)}%` : todaySessions.length ? '—' : '0%'} tone="blue" icon={<Eye size={18}/>} /><Metric label="Reminders today" value={tracked.length || !todaySessions.length ? String(reminders) : '—'} tone="peach" icon={<Bell size={18}/>} /></div>
    <div className="home-lower"><Calendar home month={month} onMonth={setMonth} selected={selected} onSelect={(date) => navigate(`/journal?date=${date}`)} sessions={sessions}/><section className="recent"><div className="section-title"><h2>Recent sessions</h2><button className="text-link" onClick={() => navigate('/journal')}>View journal <ChevronRight size={16}/></button></div><div className="session-list">{sessions.slice(0,4).map((s,i) => <SessionRow recent key={s.id} session={s} index={i}/>)}</div></section></div>
  </main>;
}

function Journal({ sessions }: { sessions: StudySession[] }) {
  const [selected, setSelected] = useState(() => {
    const date = new URLSearchParams(location.hash.split('?')[1]).get('date');
    return date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(+dateValue(date)) ? date : localDay();
  });
  const [month, setMonth] = useState(dateValue(selected));
  const daily = sessions.filter((s) => s.date === selected);
  const total = daily.reduce((sum, s) => sum + s.durationMinutes, 0);
  return <main className="page journal-page"><BubbleTrail/><div className="page-heading"><h1>Study <em>journal</em></h1><div className="mascot" aria-hidden="true" /></div>
    <div className="journal-layout"><Calendar month={month} onMonth={setMonth} selected={selected} onSelect={(date) => { setSelected(date); history.replaceState(null, '', '#/journal?date=' + date); }} sessions={sessions}/><section className="daily-panel"><h2>{longDate(selected)}</h2><div className="daily-metrics"><Metric label="Sessions" value={String(daily.length)} tone="mint"/><Metric label="Total time" value={duration(total)} tone="blue"/></div>{daily.length ? <div className="session-list" key={selected} role="region" aria-label="Journal entries" tabIndex={0}>{daily.map((s,i) => <SessionRow key={s.id} session={s} index={i}/>)}</div> : <div className="empty-state"><CalendarDays size={28}/><strong>No study sessions</strong><span>Choose a highlighted date to see your entries.</span></div>}</section></div>
  </main>;
}

function Detail({ session, onChanged }: { session: StudySession; onChanged: (updated?: StudySession) => void }) {
  const confirmation = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState(false);
  const away = Math.max(0, session.durationMinutes - session.onScreenMinutes - (session.drowsyMinutes ?? 0));
  const max = Math.max(Object.values(session.distractions).reduce((sum, count) => sum + count, 0), 1);
  const [failure, setFailure] = useState('');
  async function remove() {
    try {
      await sessionRepository.remove(session.id);
      onChanged();
      navigate('/journal?date=' + session.date);
    } catch (error) { setFailure(message(error)); }
  }
  const [hours, minutes, seconds = 0] = session.startedAt.split(':').map(Number);
  const end = session.endedAt ?? new Date(Date.UTC(2000, 0, 1, hours, minutes, seconds + Math.round(session.durationMinutes * 60)))
    .toISOString().slice(11, 11 + session.startedAt.length);
  if (editing) return <Reflection session={session} cancel={() => setEditing(false)} save={async fields => {
    const updated = await sessionRepository.update(session.id, fields);
    onChanged(updated);
    setEditing(false);
  }}/>;
  return <main className="page detail-page"><BubbleTrail/><button className="back-link" onClick={() => navigate('/journal?date=' + session.date)}><ArrowLeft size={16}/> Back to journal</button><div className="detail-top"><div><span className="eyebrow">{dateValue(session.date).toLocaleDateString('en-GB', {dateStyle:'full'})} · {session.startedAt.slice(0,5)}–{end.slice(0,5)}</span><h1>{session.topic}</h1></div><div className="detail-actions"><button className="button secondary" onClick={() => setEditing(true)}>Edit entry</button><button className="delete-icon" aria-label="Delete entry" title="Delete entry" onClick={() => confirmation.current?.showModal()}><Trash2 size={21}/></button></div></div>
    <div className="detail-metrics"><Metric label="Study duration" value={duration(session.durationMinutes)} tone="mint"/><Metric label="On-screen (estimated)" value={session.untracked ? '—' : duration(session.onScreenMinutes)} tone="blue"/><Metric label="Looking away" value={session.untracked ? '—' : duration(away)} tone="plain"/><Metric label="Reminders" value={session.untracked ? '—' : String(session.reminders)} tone="peach"/></div>
    <div className="detail-lower"><section className="reflection-card"><div className="detail-field"><h3>What did you study?</h3>{session.studied ? <ul className="studied-list">
        {session.studied.split('\n').filter(topic => topic.trim()).map((topic, index) => <li key={index}>{topic}</li>)}
      </ul> : <p>No study notes recorded.</p>}</div><div className="detail-field"><h3>How was your study session?</h3><p>{session.rating || 'No rating recorded.'}</p></div><div className="detail-field"><h3>What distracted you?</h3><p>{session.distractedBy.length ? session.distractedBy.join(', ') : 'Nothing recorded.'}</p></div><div className="detail-field"><h3>Explain what you studied</h3><Explanation session={session}/></div></section>
      <section className="distraction-card"><h2>Detected distractions</h2>{session.untracked ? <p className="card-note">Attention tracking was off for this session.</p> : <>{(Object.keys(categoryLabels) as DistractionType[]).map((key) => <div className="distraction-item" key={key}><div className="distraction-label"><span>{categoryLabels[key]}</span><strong>{session.distractions[key]}</strong></div><div className="bar-track"><span style={{width:`${session.distractions[key]/max*100}%`}} /></div></div>)}{session.drowsyEpisodes ? <p className="card-note">Signs of drowsiness: {session.drowsyEpisodes} time{session.drowsyEpisodes > 1 ? 's' : ''} (about {duration(session.drowsyMinutes ?? 0)}).</p> : null}<p className="card-note">Estimates from head position and gaze. They may not be exact.</p></>}</section></div>
    <dialog className="confirm-modal" ref={confirmation} aria-labelledby="delete-title" aria-describedby="delete-description">
      <div className="plead" aria-hidden="true"/>
      {failure && <p role="alert">{failure}</p>}
      <h2 id="delete-title">Delete this entry?</h2>
      <p id="delete-description">Your reflection and session statistics will be removed. This cannot be undone.</p>
      <div className="modal-actions">
        <button className="button outline" onClick={() => confirmation.current?.close()}>Cancel</button>
        <button className="button delete-red" onClick={remove}>Delete entry</button>
      </div>
    </dialog>
  </main>;
}

function Summary({ session, next }: { session: StudySession; next: () => void }) {
  const { topic, date, durationMinutes, onScreenMinutes, untracked } = session;
  const percent = durationMinutes ? Math.round(100 * onScreenMinutes / durationMinutes) : 0;
  return <main className="summary page">
    <div className="celebrate" aria-hidden="true"/>
    <h1>Session complete!</h1>
    <p>{topic} · {dateValue(date).toLocaleDateString('en-GB', {weekday:'long', day:'numeric', month:'long'})}</p>
    <div className="detail-metrics">
      <div className="metric study-total">
        <span className="metric-label">Total study duration</span><strong>{duration(durationMinutes)}</strong>
        <div className="idle-bubbles" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
      </div>
      <Metric label="On-screen (estimated)" value={untracked ? '—' : duration(onScreenMinutes)} tone="blue"/>
      <Metric label="Looking away" value={untracked ? '—' : duration(Math.max(0, durationMinutes - onScreenMinutes - (session.drowsyMinutes ?? 0)))} tone="plain"/>
      <Metric label="Reminders" value={untracked ? '—' : String(session.reminders)} tone="peach"/>
    </div>
    <div className="summary-track">
      {untracked ? 'Attention tracking was off for this session.' : <>
        <strong>{percent}% of your session was on screen</strong>
        <div className="bar-track"><span style={{width: percent + '%'}}/></div>
      </>}
    </div>
    <button className="button secondary" onClick={next}>Continue to journal</button>
  </main>;
}

type EntryFields = Pick<StudySession, 'studied' | 'rating' | 'distractedBy' | 'reflection' | 'reflectionHtml'>;
function Reflection({ session, save, cancel }: {
  session: StudySession; save: (fields: EntryFields) => Promise<void>; cancel?: () => void;
}) {
  const [rating, setRating] = useState(session.rating);
  const [choices, setChoices] = useState(session.distractedBy);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [submitted, setSubmitted] = useState(false);
  function toggleChoice(item: string) {
    setChoices(previous => {
      if (previous.includes(item)) return previous.filter(choice => choice !== item);
      if (item === 'None') return ['None'];
      return [...previous.filter(choice => choice !== 'None'), item];
    });
  }
  const editor = useRef<HTMLDivElement>(null);
  return <main className="page post-study">
    {!cancel && <div className="header-inner"><span className="brand">PUKU</span></div>}
    <form className="setup-card" onInvalid={() => setSubmitted(true)} onSubmit={event => {
        event.preventDefault();
        setSubmitted(true);
        if (!rating || !choices.length) {
          event.currentTarget.querySelector<HTMLButtonElement>(!rating ? '.ratings button' : '.presets button')?.focus();
          return;
        }
        const data = new FormData(event.currentTarget);
        setBusy(true);
        save({
          studied: data.getAll('topic').map(value => String(value).trim()).filter(Boolean).join('\n'),
          rating, distractedBy: choices,
          ...readExplanation(editor.current!)
        }).catch(error => {
          setFailure(message(error));
          setBusy(false);
        });
      }}>
        <div className="post-title">
          <h1>{cancel ? 'Edit entry' : 'Write it down'}</h1>
          <p>{session.topic} · {duration(session.durationMinutes)}</p>
        </div>
        <div className="study-fields">
        <Topics initial={session.studied}/>
        <fieldset>
          <legend>How was your study session?</legend>
          <div className="ratings">
            {(['Great','Good','Okay','Hard'] as const).map(item =>
              <button type="button" key={item} aria-pressed={item === rating}
                onClick={() => setRating(item)}>{item}</button>)}
          </div>
          {submitted && !rating && <p className="field-error" role="alert">Choose a session rating.</p>}
        </fieldset>
        <fieldset>
          <legend>What distracted you?</legend>
          <div className="presets">
            {['Phone','Noise','People','Tiredness','Other','None'].map(item =>
              <button type="button" key={item} aria-pressed={choices.includes(item)}
                onClick={() => toggleChoice(item)}>{item}</button>)}
          </div>
          {submitted && !choices.length && <p className="field-error" role="alert">Select a distraction or choose None.</p>}
        </fieldset>
        </div>
        <Explanation session={session} editor={editor}/>
        {failure && <p role="alert">{failure}</p>}
        <div className="post-actions">
          {cancel && <button type="button" className="button outline" onClick={cancel}>Cancel</button>}
          <button disabled={busy} className="button secondary">{cancel ? 'Save changes' : 'Save entry'}</button>
        </div>
    </form>
  </main>;
}

type Pending = { step: 'summary' | 'reflect'; session: StudySession };


export function App() {
  const [id, setId] = useState(currentId);
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    if (!id && hash !== '#/login' && hash !== '#/register') enter(null, '/login');
    if (id && ['#/login', '#/register'].includes(hash)) enter(id, '/');
  }, [id, hash]);

  useEffect(() => {
    function sync() {
      setHash(location.hash);
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', sync);
    function expired() { enter(null, '/login'); }
    window.addEventListener('puku-expired', expired);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('puku-expired', expired);
    };
  }, []);

  function enter(next: string | null, path: string) {
    if (next) sessionStorage.setItem('puku-user', next);
    else sessionStorage.removeItem('puku-user');
    history.replaceState(null, '', '#' + path);
    setId(next);
    setHash(location.hash);
    window.scrollTo(0, 0);
  }

  if (!id) return <Auth key={hash} signup={hash === '#/register'} enter={enter}/>;
  return <SignedIn key={id} hash={hash} enter={enter} id={id}/>;
}

function SignedIn({id, hash, enter}: {
  id: string; hash: string; enter: (next: string | null, path: string) => void;
}) {
  const [account, setAccount] = useState<Account>();
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let stale = false;
    Promise.all([request<Account>('me'), sessionRepository.list()])
      .then(([profile, rows]) => {
        if (stale) return;
        setAccount(profile);
        setSessions(rows);
      }).catch(error => {
        if (stale) return;
        if (error instanceof ApiError && error.status === 401) {
          sessionStorage.removeItem('puku-token');
          enter(null, '/login');
        } else setFailure(message(error));
      });
    return () => { stale = true; };
  }, [id]);

  async function leave() {
    try { await logout(); }
    catch { window.alert('Signed out on this device. The server could not confirm logout.'); }
    enter(null, '/login');
  }

  const pendingKey = userKey('puku-pending-session');
  const [pending, setPending] = useState<Pending | null>(() => JSON.parse(sessionStorage.getItem(pendingKey) || 'null'));
  if (!account) return <main className="walkthrough">
    <p role="status">{failure || 'Loading PUKU…'}</p>
    {failure && <><button className="button dark" onClick={() => location.reload()}>Try again</button>
      <button onClick={leave}>Log out</button></>}
  </main>;
  if (hash === '#/welcome') return <Welcome name={account.name} next={path => enter(id, path)}/>;
  if (hash.split('?')[0] === '#/calibration') {
    const fromProfile = hash.endsWith('?from=profile');
    return <Calibration backLabel={fromProfile ? 'Back to profile' : undefined}
      finish={() => enter(id, fromProfile ? '/profile' : '/')}/>;
  }
  function showStep(step: Pending['step'], session: StudySession) {
    sessionStorage.setItem(pendingKey, JSON.stringify({step, session}));
    setPending({step, session});
    window.scrollTo(0, 0);
  }
  const route = parseRoute();
  const session = 'id' in route ? sessions.find(s => s.id === route.id) : undefined;
  if (pending) {
    const draft = pending.session;
    if (pending.step === 'summary') return <Summary session={draft} next={() => showStep('reflect', draft)}/>;
    return <Reflection session={draft} save={async fields => {
      const entry = {...draft, ...fields};
      await sessionRepository.add(entry);
      sessionStorage.removeItem(pendingKey);
      history.replaceState(null, '', '#/journal?date=' + draft.date);
      setSessions(rows => [entry, ...rows]);
      setPending(null);
      window.scrollTo(0, 0);
    }}/>;
  }
  if (route.page === 'setup') return <SessionSetup onCancel={() => navigate('/')} onFinish={(topic, start, seconds, end, stats) => {
    const id = crypto.getRandomValues(new Uint32Array(4)).join('-');
    const durationMinutes = seconds / 60;
    // Jika pelacakan tidak pernah berjalan (kamera/kalibrasi tidak dipakai), sesi ditandai "untracked".
    const tracked = stats.used && stats.trackedMs > 0;
    const onScreenMinutes = tracked ? durationMinutes * Math.min(1, stats.focusedMs / stats.trackedMs) : 0;
    const drowsyMinutes = tracked ? durationMinutes * Math.min(1, stats.drowsyMs / stats.trackedMs) : 0;
    showStep('summary', {
      id, topic, date: localDay(start), startedAt: start.toTimeString().slice(0,8), endedAt: end.toTimeString().slice(0,8),
      durationMinutes, untracked: !tracked, onScreenMinutes, reminders: tracked ? stats.reminders : 0,
      distractions: tracked ? { ...stats.distractions } : { lookedDown: 0, turnedSide: 0, lookedUp: 0, eyesAway: 0 },
      drowsyMinutes: tracked ? drowsyMinutes : undefined, drowsyEpisodes: tracked ? stats.drowsyEpisodes : undefined,
      studied: '', rating: '', distractedBy: [], reflection: ''
    });
  }}/>;
  return <><Header page={route.page} name={account.name}/>{route.page === 'profile' ? <Profile sessions={sessions} logout={leave} account={account} onSave={setAccount}/> : route.page === 'home' ? <Home sessions={sessions} name={account.name}/> : route.page === 'journal' ? <Journal sessions={sessions}/> : session ? <Detail key={session.id} session={session} onChanged={updated => setSessions(rows => updated
    ? rows.map(row => row.id === updated.id ? updated : row)
    : rows.filter(row => row.id !== session.id))}/> : <main className="page not-found"><h1>Entry not found</h1><p>It may have been deleted.</p><button className="button dark" onClick={() => navigate('/journal')}>Back to journal</button></main>}</>;
}

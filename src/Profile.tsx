import { message } from './data/api';
import { BubbleTrail } from './BubbleTrail';
import { userKey, saveAccount, type Account } from './data/accounts';
import { useState } from 'react';
import { BellRing, Check, ScanFace } from 'lucide-react';
import { useReminderAudio } from './ReminderAudio';
import './profile.css';

export function Profile({ account, onSave, logout }: {
  account: Account; onSave: (account: Account) => void; logout: () => void;
}) {
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(account);
  const [saved, setSaved] = useState(false);
  const [preview, setPreview] = useState(() => localStorage.getItem(userKey('puku-preview')) !== 'false');
  const [delay, setDelay] = useState(() => Number(localStorage.getItem(userKey('puku-delay')) || 5));
  const { controls, player, volume, play, unavailable } = useReminderAudio();

  return <main className="page profile-page">
    <BubbleTrail/>
    <h1>Profile</h1>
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
              {[3,5,10].map(seconds => <button key={seconds} aria-pressed={delay === seconds} onClick={() => {
                localStorage.setItem(userKey('puku-delay'), String(seconds));
                setDelay(seconds);
              }}>{seconds} sec</button>)}
            </div>
          </div>
        </section>
        <section className="calibration">
          <ScanFace size={34} aria-hidden="true"/>
          <div><h2>Face calibration</h2><p>Try the demo without turning on your camera. Tracking stays off.</p></div>
          <a className="button dark" href="#/calibration?from=profile">Recalibrate face</a>
        </section>
      </div>
    </div>
  </main>;
}

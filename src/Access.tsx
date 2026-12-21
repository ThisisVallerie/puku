import { useEffect, useRef, useState } from 'react';
import { Check, Eye, EyeOff, ShieldCheck, Video } from 'lucide-react';
import { message } from './data/api';
import { signIn } from './data/accounts';
import './access.css';

export function Auth({ signup, enter }: { signup: boolean; enter: (id: string, path: string) => void }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const form = useRef<HTMLFormElement>(null);

  return <main className="access">
    <section className="access-intro">
      <div className="jump-fish" aria-hidden="true"/>
      <h1>Stay with your study.</h1>
      <p>Make time for focus, one session at a time.</p>
    </section>
    <section className="access-panel">
      <form ref={form} onSubmit={async event => {
        event.preventDefault();
        if (busy) return;
        const data = new FormData(event.currentTarget);
        const email = String(data.get('email')).trim();
        const password = String(data.get('password'));
        setBusy(true);
        setError('');
        try {
          const { id, token } = await signIn(signup, { name: String(data.get('name') || '').trim(), email }, password);
          if (!form.current) return;
          sessionStorage.setItem('puku-token', token);
          enter(id, signup ? '/welcome' : '/');
        } catch (error) {
          setError(message(error));
        } finally {
          setBusy(false);
        }
      }}>
        <div className="brand">PUKU</div>
        <h2>{signup ? 'Create your account' : 'Welcome back!'}</h2>
        {signup && <label>Name<input name="name" autoComplete="name" required pattern=".*\S.*" maxLength={50} placeholder="Your name"/></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required placeholder="you@example.com"/></label>
        <div className="password-field">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" required minLength={8} type={visible ? 'text' : 'password'}
            autoComplete={signup ? 'new-password' : 'current-password'} placeholder={signup ? 'At least 8 characters' : 'Your password'}/>
          <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="button dark">{busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}</button>
        <p>{signup ? 'Already have an account? ' : 'New to PUKU? '}
          <a href={signup ? '#/login' : '#/register'}>{signup ? 'Log in' : 'Sign up'}</a>
        </p>
      </form>
    </section>
  </main>;
}

export function Welcome({ name }: { name: string }) {
  return <main className="walkthrough">
    <div className="jump-fish" aria-hidden="true"/>
    <h1>Welcome, {name.split(/\s+/)[0]}!</h1>
    <p>Here’s what happens during a study session.</p>
    <div className="welcome-cards">
      <section><Eye/><h2>Stay focused</h2><p>Choose a timer or stopwatch. Try a sample reminder to hear your sound. Tracking starts off.</p></section>
      <section><Video/><h2>You control the camera</h2><p>Enable the camera and calibrate during a session for focus reminders. The calibration demo skips camera access.</p></section>
      <section><ShieldCheck/><h2>Your video stays private</h2><p>Camera previews stay on your device. Your journal stores study notes and session stats. Video never leaves your device.</p></section>
    </div>
    <a href="#/calibration" className="button start">Get started</a>
    <small>Up next · A short face calibration demo</small>
  </main>;
}

export function Calibration({ profile, finish }: { profile: boolean; finish: (path: string) => void }) {
  const [seconds, setSeconds] = useState(3);
  const success = useRef<HTMLDialogElement>(null);
  const leave = () => finish(profile ? '/profile' : '/');
  useEffect(() => {
    if (!seconds) return;
    const tick = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(tick);
  }, [seconds]);

  return <main className="walkthrough face-demo">
    <h1>Calibrate your face</h1>
    <p>Sit 40–80 cm from the screen in a well-lit room and look straight ahead.</p>
    <div className="preview-frame">
      <div className="face-guide"/>
      <span>Demo preview · Camera off</span>
    </div>
    <div className="face-status" role="status">
      <span><Check size={16}/>Simulated detection</span>
      <span>{seconds ? 'Hold still… ' + seconds : 'Ready'}</span>
    </div>
    <div className="face-actions">
      <button className="button" onClick={leave}>Skip for now</button>
      <button className="button dark" disabled={seconds > 0} onClick={() => success.current?.showModal()}>Finish calibration</button>
    </div>
    <dialog className="confirm-modal face-success" ref={success} aria-labelledby="success-title" onClose={leave}>
      <div className="jump-fish" aria-hidden="true"/>
      <h2 id="success-title">Calibration successful!</h2>
      <div className="confetti" aria-hidden="true">
        {Array.from({length: 48}, (_, i) => <i key={i} style={{
          left: (i * 37 % 100) + '%', animationDelay: (i * 73 % 600) + 'ms',
          animationDuration: (1250 + i * 57 % 710) + 'ms'
        }}/>)}
      </div>
      <button className="button dark" onClick={() => success.current?.close()}>{profile ? 'Back to profile' : 'Go to home'}</button>
    </dialog>
  </main>;
}

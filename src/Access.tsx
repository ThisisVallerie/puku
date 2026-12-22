import { useCamera } from './engine/hooks/useCamera';
import useCalibration, { readCalibration } from './engine/hooks/useCalibration';
import { useEffect, useRef, useState } from 'react';
import { Camera, Eye, EyeOff, ScanFace, ShieldCheck, Video } from 'lucide-react';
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
          enter(id, '/welcome');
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

const steps: Record<string, { title: string; instruction: string }> = {
  neutral: { title: 'Neutral head position', instruction: 'Face the screen and keep your head in a natural position.' },
  eyesOpen: { title: 'Eyes open', instruction: 'Open your eyes normally, like when you read or work.' },
  eyesSquinting: { title: 'Eyes squinting', instruction: 'Squint your eyes slightly and hold it.' },
  eyesClosed: { title: 'Eyes closed', instruction: 'Press Capture, then close both eyes for about seven seconds.' },
  headLeft: { title: 'Turn head left', instruction: 'Turn your head to the left without tilting it down.' },
  headRight: { title: 'Turn head right', instruction: 'Turn your head to the right without tilting it down.' },
  headDown: { title: 'Head down', instruction: 'Tilt your head down naturally.' }
};

export function Welcome({ name, next }: { name: string; next: (path: string) => void }) {
  const saved = !!readCalibration();
  return <main className="walkthrough">
    <div className="jump-fish" aria-hidden="true"/>
    <h1>Welcome, {name.trim().split(/\s+/)[0]}!</h1>
    <p>{saved ? 'Review your saved calibration before you start studying.' : 'Calibrate your camera now so you can start future sessions right away.'}</p>
    <div className="welcome-cards">
      <section><ScanFace/><h2>Set up focus tracking</h2><p>Seven short captures help PUKU learn your usual head position and eye movements.</p></section>
      <section><Video/><h2>Control your camera</h2><p>Enable your camera during a session for focus reminders, or study with the camera off.</p></section>
      <section><ShieldCheck/><h2>Keep video private</h2><p>Video stays on your device. Your calibration is saved in this browser for your account.</p></section>
    </div>
    <button className="button start" onClick={() => next('/calibration')}>
      <ScanFace size={19}/>{saved ? 'Review calibration' : 'Start face calibration'}
    </button>
    <small>{saved ? 'Your saved calibration is ready to use.' : 'Next up · About a minute to calibrate'}</small>
  </main>;
}

export function Calibration({ backLabel, finish }: { backLabel?: string; finish: () => void }) {
  const [saved] = useState(() => !!readCalibration());
  const success = useRef<HTMLDialogElement>(null);
  const {videoRef, canvasRef, stageRef, cameraOn, opening, startCamera, stopCamera,
    cameraError, modelReady, faceDetected, faceFeatures} = useCamera();
  const calibration = useCalibration(cameraOn ? faceFeatures : null);
  const step = steps[calibration.currentCondition];
  const ready = calibration.sampleCount >= calibration.minimumSamples;
  const last = calibration.conditionIndex === calibration.totalConditions - 1;
  const result = calibration.result;
  useEffect(() => {
    if (result?.valid && !success.current?.open) {
      stopCamera();
      success.current?.showModal();
    }
  }, [result, stopCamera]);

  return <main className="walkthrough face-setup">
    <div className="current-lines" aria-hidden="true"/>
    <h1>{cameraOn ? step.title : 'Calibrate your face'}</h1>
    <p>{cameraOn ? step.instruction : 'Sit 40–80 cm from the screen in a well-lit room.'}</p>
    <div className="tracker-stage" ref={stageRef}>
      <video ref={videoRef} autoPlay muted playsInline/>
      <canvas ref={canvasRef}/>
      {!cameraOn && <div className="tracker-off">
        <div className="face-guide"/>
        <span>{opening ? 'Waiting for camera access…' : saved ? 'Calibration saved on this device' : 'Enable your camera to begin step 1 of 7'}</span>
      </div>}
    </div>
    {cameraError && <p role="alert">{cameraError}</p>}
    {calibration.error && <p role="alert">{calibration.error}</p>}
    {cameraOn && !result && <>
      <div className="face-status" role="status">
        <span>Step {calibration.conditionIndex + 1} of {calibration.totalConditions}</span>
        <span>{ready ? 'Captured' : !modelReady ? 'Loading face detection…' : !faceDetected ? 'Bring your face into view' : calibration.isCollecting ? 'Hold still…' : 'Face detected'}</span>
      </div>
      <progress aria-label="Capture progress" value={calibration.sampleCount} max={calibration.minimumSamples}/>
    </>}
    {result && !result.valid && <div role="alert">
      <strong>Let’s try again</strong>
      {result.errors.map((error: string) => <p key={error}>{error}</p>)}
    </div>}
    <div className="face-actions">
      <button className="button" onClick={finish}>{backLabel ?? (saved ? 'Use saved calibration' : 'Skip for now')}</button>
      {!cameraOn ? <button className="button dark" disabled={opening} onClick={startCamera}>
        <Camera size={18}/>{saved ? 'Recalibrate' : 'Enable camera'}
      </button> : result && !result.valid ?
        <button className="button dark" onClick={calibration.resetCalibration}>Try again</button> :
        ready ? <button className="button dark" onClick={calibration.nextCondition}>{last ? 'Finish calibration' : 'Next'}</button> :
        <button className="button dark" onClick={calibration.startCollection} disabled={!faceFeatures || calibration.isCollecting}>
          {calibration.isCollecting ? 'Capturing…' : 'Capture'}
        </button>}
    </div>
    {!cameraOn && <small>{saved ? 'Recalibrate if your camera or seating position has changed.' : 'Calibration is required before you start a study session.'}</small>}
    <dialog className="confirm-modal face-success" ref={success} aria-labelledby="success-title" onClose={finish}>
      <div className="jump-fish" aria-hidden="true"/>
      <h2 id="success-title">Calibration successful!</h2>
      <div className="confetti" aria-hidden="true">
        {Array.from({length: 48}, (_, i) => <i key={i} style={{
          left: (i * 37 % 100) + '%', animationDelay: (i * 73 % 600) + 'ms',
          animationDuration: (1250 + i * 57 % 710) + 'ms'
        }}/>)}
      </div>
      <button className="button dark" onClick={() => success.current?.close()}>{backLabel ?? 'Go to home'}</button>
    </dialog>
  </main>;
}

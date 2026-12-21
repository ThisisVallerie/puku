import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Camera, CameraOff, RotateCcw, Video } from 'lucide-react';
import useFaceLandmarker from './engine/hooks/useFaceLandmarker';
import useCalibration from './engine/hooks/useCalibration';
import usePukuModel from './engine/hooks/usePukuModel';
import { classifyFaceState } from './engine/features/classifyFaceState';
import { buildDatasetFeatures } from './engine/dataset/buildDatasetFeatures';
import {
  createTemporalTracker, resetTemporalTracker, updateTemporalTracker
} from './engine/features/temporalTracker';
import {
  CENTER_HEAD_POSE, COUNT_HIDDEN_TAB_AS_AWAY, DISTRACTION_COUNT_MS, DROWSY_EPISODE_MS, HEAD_TOLERANCE, RECOVER_MS,
  DROWSY_CONFIRM_MS, ROLL_TOLERANCE_DEG, STALE_DETECTION_MS, type ReminderKind, type TrackingStats
} from './tracking';
import type { DistractionType } from './types';
import { reminderDelay } from './settings';

const steps: Record<string, { title: string; instruction: string }> = {
  neutral: { title: 'Neutral head position', instruction: 'Face the screen and keep your head in a natural position.' },
  eyesOpen: { title: 'Eyes open', instruction: 'Open your eyes normally, like when you read or work.' },
  eyesSquinting: { title: 'Eyes squinting', instruction: 'Squint your eyes slightly and hold it.' },
  eyesClosed: { title: 'Eyes closed', instruction: 'Close both eyes normally.' },
  headLeft: { title: 'Turn head left', instruction: 'Turn your head to the left without tilting it down.' },
  headRight: { title: 'Turn head right', instruction: 'Turn your head to the right without tilting it down.' },
  headDown: { title: 'Head down', instruction: 'Tilt your head down naturally.' }
};

const labelNames: Record<string, string> = {
  focused: 'Focused', distracted: 'Distracted', drowsy: 'Drowsy'
};

type Props = {
  active: boolean;                              // false saat sesi dijeda
  statsRef: MutableRefObject<TrackingStats>;    // tempat hasil pelacakan dikumpulkan
  onReminder: (kind: ReminderKind) => void;     // dipanggil saat pop-up pengingat harus muncul
  onTrackingChange: (tracking: boolean) => void;
  onCalibrationChange?: (calibrated: boolean) => void;
};

export function FocusTracker({ active, statsRef, onReminder, onTrackingChange, onCalibrationChange }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackerRef = useRef(createTemporalTracker());

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [temporalState, setTemporalState] = useState<any>(null);
  const [tabHidden, setTabHidden] = useState(() => document.hidden);

  // Mencatat apakah tab sedang tersembunyi (opsional dihitung sebagai menjauh).
  useEffect(() => {
    const sync = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  const { faceStatus, faceFeatures } = useFaceLandmarker({ videoRef, canvasRef, stageRef, cameraOn }) as any;
  const calibration = useCalibration(faceFeatures) as any;
  const calibrationValid = calibration.result?.valid === true;
  const faceDetected = faceStatus === 'Wajah berhasil terdeteksi';
  const tracking = cameraOn && calibrationValid && active;

  const faceState = classifyFaceState(faceFeatures, calibration.result) as any;

  // Sudut kepala relatif terhadap posisi netral hasil kalibrasi (lihat CENTER_HEAD_POSE).
  const modelFeatures = useMemo(() => {
    const neutral = calibration.result?.conditions?.neutral;
    if (!CENTER_HEAD_POSE || !faceFeatures || !calibrationValid || !neutral) return faceFeatures;
    const yaw = neutral.headYaw?.median;
    const pitch = neutral.headPitch?.median;
    const roll = neutral.headRoll?.median;
    const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
    if (!ok(yaw) || !ok(pitch) || !ok(roll)) return faceFeatures;
    if (!ok(faceFeatures.headYaw) || !ok(faceFeatures.headPitch) || !ok(faceFeatures.headRoll)) return faceFeatures;
    let headYaw = faceFeatures.headYaw - yaw;
    let headPitch = faceFeatures.headPitch - pitch;
    let headRoll = faceFeatures.headRoll - roll;
    if (HEAD_TOLERANCE) {
      const state = classifyFaceState(faceFeatures, calibration.result) as any;
      if (state?.headDirection?.yaw === 'neutral') headYaw = 0;
      if (state?.headDirection?.pitch === 'neutral') headPitch = 0;
      if (Math.abs(headRoll) < ROLL_TOLERANCE_DEG) headRoll = 0;
    }
    return { ...faceFeatures, headYaw, headPitch, headRoll };
  }, [faceFeatures, calibration.result, calibrationValid]);

  const datasetFeatures = useMemo(() => {
    const state = classifyFaceState(faceFeatures, calibration.result);
    return buildDatasetFeatures(modelFeatures, state, temporalState);
  }, [modelFeatures, faceFeatures, calibration.result, temporalState]);

  const model = usePukuModel(datasetFeatures, tracking && faceDetected) as any;
  const rawLabel: string | null = model.prediction?.label ?? null;

  // Kedipan singkat tidak dianggap mengantuk: 'drowsy' baru berlaku jika bertahan DROWSY_CONFIRM_MS.
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    if (rawLabel === 'drowsy') {
      const timer = window.setTimeout(() => setLabel('drowsy'), DROWSY_CONFIRM_MS);
      return () => window.clearTimeout(timer);
    }
    setLabel(rawLabel);
  }, [rawLabel]);

  // Durasi arah kepala / kondisi mata (sama seperti proyek PUKU asli).
  useEffect(() => {
    if (!tracking) {
      resetTemporalTracker(trackerRef.current);
      setTemporalState(null);
      return;
    }
    setTemporalState(updateTemporalTracker(trackerRef.current, faceState, performance.now()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faceFeatures, tracking, calibration.result]);

  useEffect(() => { onTrackingChange(tracking); }, [tracking, onTrackingChange]);
  useEffect(() => { onCalibrationChange?.(calibrationValid); }, [calibrationValid, onCalibrationChange]);

  // Waktu terakhir ada data wajah baru (untuk mendeteksi deteksi yang macet).
  const lastFeatureAt = useRef(performance.now());
  useEffect(() => { lastFeatureAt.current = performance.now(); }, [faceFeatures]);

  // Nilai terbaru untuk dibaca oleh penghitung (interval) tanpa membuatnya dibuat ulang.
  const live = useRef({ tracking, faceDetected, label, faceState, tabHidden });
  live.current = { tracking, faceDetected, label, faceState, tabHidden };
  const reminderRef = useRef(onReminder);
  reminderRef.current = onReminder;

  // Penghitung statistik sesi: berjalan tiap 250 ms.
  useEffect(() => {
    const reminderMs = reminderDelay() * 1000;   // pilihan pengguna di Profile
    let last = performance.now();
    let badSince: number | null = null;      // sejak kapan terus-menerus tidak fokus (distracted/menjauh/drowsy)
    let goodSince: number | null = null;
    let counted = false;                     // kejadian distraksi sudah dicatat?
    let alerted = false;                     // pop-up sudah dimunculkan?
    let drowsySince: number | null = null;
    let drowsyCounted = false;

    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(now - last, 1000);
      last = now;
      const state = live.current;

      if (!state.tracking) {
        badSince = goodSince = drowsySince = null;
        counted = alerted = drowsyCounted = false;
        return;
      }

      // Wajah tidak terlihat (atau deteksi macet) = menjauh dari layar. Jika wajah terlihat
      // tetapi prediksi belum ada, frame itu dilewati (tidak dihitung).
      const stalled = state.faceDetected && now - lastFeatureAt.current > STALE_DETECTION_MS;
      const awayFromScreen = (COUNT_HIDDEN_TAB_AS_AWAY && state.tabHidden) || !state.faceDetected || stalled;
      const current = awayFromScreen ? 'away' : state.label;
      if (current === null) return;

      const stats = statsRef.current;
      stats.used = true;
      stats.trackedMs += dt;

      if (current === 'focused') stats.focusedMs += dt;
      else if (current === 'drowsy') stats.drowsyMs += dt;
      else stats.distractedMs += dt;

      if (current === 'focused') {
        if (goodSince === null) goodSince = now;
        if (now - goodSince >= RECOVER_MS) {
          badSince = null;
          counted = alerted = false;
          drowsySince = null;
          drowsyCounted = false;
        }
        return;
      }

      goodSince = null;
      if (badSince === null) badSince = now;
      const badFor = now - badSince;

      if (current === 'drowsy') {
        if (drowsySince === null) drowsySince = now;
        if (!drowsyCounted && now - drowsySince >= DROWSY_EPISODE_MS) {
          drowsyCounted = true;
          stats.drowsyEpisodes += 1;
        }
      } else if (!counted && badFor >= DISTRACTION_COUNT_MS) {
        counted = true;
        let type: DistractionType = 'eyesAway';
        if (current !== 'away') {
          if (state.faceState?.headDirection?.yaw && state.faceState.headDirection.yaw !== 'neutral') type = 'turnedSide';
          else if (state.faceState?.headDirection?.pitch === 'down') type = 'lookedDown';
        }
        stats.distractions[type] += 1;
      }

      if (!alerted && badFor >= reminderMs) {
        alerted = true;
        stats.reminders += 1;
        reminderRef.current(current === 'drowsy' ? 'drowsy' : 'distracted');
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [statsRef]);

  // Matikan kamera saat komponen ditutup.
  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    streamRef.current?.getVideoTracks().forEach(track => { track.enabled = active; });
  }, [active, cameraOn]);

  async function startCamera() {
    setCameraError('');
    // Izin notifikasi sistem, agar pengingat tetap terlihat saat pengguna membuka tab/aplikasi lain.
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('This browser cannot access the camera. Try localhost or HTTPS.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (!videoRef.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
    } catch (error) {
      stopCamera();
      setCameraError((error as Error).name === 'NotAllowedError'
        ? 'Camera permission was denied. Allow it in your browser settings.'
        : 'Camera unavailable. Make sure no other app is using it.');
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    resetTemporalTracker(trackerRef.current);
    setTemporalState(null);
    setCameraOn(false);
  }

  const step = steps[calibration.currentCondition];
  const modelProblem = model.modelError && !model.isReady;

  return <aside className="camera tracker">
    <span>Focus tracking</span>
    <div ref={stageRef} className="tracker-stage">
      <video ref={videoRef} autoPlay muted playsInline />
      <canvas ref={canvasRef} />
      {!cameraOn && <div className="tracker-off"><Video size={27} /></div>}
    </div>

    {cameraError && <small role="alert">{cameraError}</small>}
    {modelProblem && <small role="alert">{model.modelError}</small>}

    {!cameraOn && <>
      <small>Video is processed on your device and never uploaded.</small>
      <button disabled={!active} onClick={startCamera}><Camera size={16} /> Enable camera</button>
    </>}

    {cameraOn && !calibration.result && <div className="tracker-calibration">
      <b>Calibration {calibration.conditionIndex + 1}/{calibration.totalConditions}: {step.title}</b>
      <small>{step.instruction}</small>
      <small>{faceDetected ? 'Face detected' : 'Face not detected'} · {calibration.sampleCount}/{calibration.minimumSamples} samples</small>
      {calibration.error && <small role="alert">{calibration.error}</small>}
      <div className="tracker-buttons">
        <button onClick={calibration.startCollection}
          disabled={!active || calibration.isCollecting || calibration.sampleCount >= calibration.minimumSamples}>
          {calibration.isCollecting ? 'Capturing…' : 'Capture'}
        </button>
        <button onClick={calibration.nextCondition}
          disabled={!active || calibration.isCollecting || calibration.sampleCount < calibration.minimumSamples}>
          {calibration.conditionIndex === calibration.totalConditions - 1 ? 'Finish' : 'Next'}
        </button>
      </div>
    </div>}

    {cameraOn && calibration.result && !calibrationValid && <div className="tracker-calibration">
      <b>Calibration needs another try</b>
      {calibration.result.errors.map((message: string, index: number) => <small key={index}>{message}</small>)}
      <button onClick={calibration.resetCalibration}><RotateCcw size={15} /> Recalibrate</button>
    </div>}

    {cameraOn && calibrationValid && <div className="tracker-calibration">
      <b className={label ? `tracker-label ${label}` : 'tracker-label'}>
        {!active ? 'Paused' : !faceDetected ? 'Face not visible' : label ? labelNames[label] ?? label : 'Analyzing…'}
      </b>
      {datasetFeatures && <small>Head yaw {datasetFeatures.headYaw.toFixed(0)}° · pitch {datasetFeatures.headPitch.toFixed(0)}° · roll {datasetFeatures.headRoll.toFixed(0)}°</small>}
      <small>Estimate from head position and eyes. It is not a medical diagnosis.</small>
      <div className="tracker-buttons">
        <button onClick={calibration.resetCalibration}><RotateCcw size={15} /> Recalibrate</button>
        <button onClick={stopCamera}><CameraOff size={15} /> Camera off</button>
      </div>
    </div>}

    {cameraOn && !calibrationValid && <button onClick={stopCamera}><CameraOff size={15} /> Camera off</button>}
  </aside>;
}

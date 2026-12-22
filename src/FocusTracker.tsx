import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Camera, CameraOff, Video } from 'lucide-react';
import { useCamera } from './engine/hooks/useCamera';
import type { readCalibration } from './engine/hooks/useCalibration';
import usePukuModel from './engine/hooks/usePukuModel';
import { classifyFaceState } from './engine/features/classifyFaceState';
import { buildDatasetFeatures } from './engine/dataset/buildDatasetFeatures';
import {
  createTemporalTracker, resetTemporalTracker, updateTemporalTracker
} from './engine/features/temporalTracker';
import {
  CENTER_HEAD_POSE, COUNT_HIDDEN_TAB_AS_AWAY, DISTRACTION_COUNT_MS, HEAD_TOLERANCE, RECOVER_MS,
  DROWSY_CONFIRM_MS, ROLL_TOLERANCE_DEG, STALE_DETECTION_MS, type ReminderKind, type TrackingStats
} from './tracking';
import type { DistractionType } from './types';
import { reminderDelay } from './settings';

const labelNames: Record<string, string> = {
  focused: 'Focused', distracted: 'Distracted', drowsy: 'Drowsy'
};

type Props = {
  active: boolean;                              // false saat sesi dijeda
  statsRef: MutableRefObject<TrackingStats>;    // tempat hasil pelacakan dikumpulkan
  onReminder: (kind: ReminderKind) => void;     // dipanggil saat pop-up pengingat harus muncul
  onTrackingChange: (tracking: boolean) => void;
  calibration: NonNullable<ReturnType<typeof readCalibration>>;
};

export function FocusTracker({ active, statsRef, onReminder, onTrackingChange, calibration }: Props) {
  const {videoRef, canvasRef, stageRef, cameraOn, opening, startCamera, stopCamera, cameraError,
    faceDetected, faceFeatures, modelReady} = useCamera(active, false);   // titik hijau hanya dipakai saat kalibrasi
  const trackerRef = useRef(createTemporalTracker());

  const [temporalState, setTemporalState] = useState<any>(null);
  const [tabHidden, setTabHidden] = useState(() => document.hidden);

  // Mencatat apakah tab sedang tersembunyi (opsional dihitung sebagai menjauh).
  useEffect(() => {
    const sync = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  const tracking = cameraOn && modelReady && active;

  const faceState = classifyFaceState(faceFeatures, calibration) as any;

  // Sudut kepala relatif terhadap posisi netral hasil kalibrasi (lihat CENTER_HEAD_POSE).
  const modelFeatures = useMemo(() => {
    const neutral = calibration?.conditions?.neutral;
    if (!CENTER_HEAD_POSE || !faceFeatures || !neutral) return faceFeatures;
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
      const state = classifyFaceState(faceFeatures, calibration) as any;
      if (state?.headDirection?.yaw === 'neutral') headYaw = 0;
      if (state?.headDirection?.pitch === 'neutral') headPitch = 0;
      if (Math.abs(headRoll) < ROLL_TOLERANCE_DEG) headRoll = 0;
    }
    return { ...faceFeatures, headYaw, headPitch, headRoll };
  }, [faceFeatures, calibration]);

  const datasetFeatures = useMemo(() => {
    const state = classifyFaceState(faceFeatures, calibration);
    return buildDatasetFeatures(modelFeatures, state, temporalState);
  }, [modelFeatures, faceFeatures, calibration, temporalState]);

  const model = usePukuModel(datasetFeatures, tracking && faceDetected) as any;
  const rawLabel: string | null = tracking && faceDetected ? model.prediction?.label ?? null : null;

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
  }, [faceFeatures, tracking, calibration]);

  useEffect(() => { onTrackingChange(tracking); }, [tracking, onTrackingChange]);

  // Waktu terakhir ada data wajah baru (untuk mendeteksi deteksi yang macet).
  const lastFeatureAt = useRef(performance.now());
  useEffect(() => { lastFeatureAt.current = performance.now(); }, [faceFeatures]);

  // Nilai terbaru untuk dibaca oleh penghitung (interval) tanpa membuatnya dibuat ulang.
  const live = useRef({ tracking, faceDetected, label, rawLabel, faceState, tabHidden });
  live.current = { tracking, faceDetected, label, rawLabel, faceState, tabHidden };
  const reminderRef = useRef(onReminder);
  reminderRef.current = onReminder;

  // Penghitung statistik sesi: berjalan tiap 250 ms.
  useEffect(() => {
    if (!tracking) return;
    const reminderMs = reminderDelay() * 1000;   // pilihan pengguna di Profile
    let last = performance.now();
    let pendingDrowsyMs = 0;
    let drowsySince: number | null = null;   // awal kondisi mengantuk (hitungan menuju pop-up)
    let notDrowsySince: number | null = null;
    let badSince: number | null = null;
    let goodSince: number | null = null;
    let counted = false;                     // kejadian distraksi sudah dicatat?
    let alerted = false;                     // pop-up sudah dimunculkan?

    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(now - last, 1000);
      last = now;
      const state = live.current;

      if (!state.tracking) return;

      // Wajah tidak terlihat (atau deteksi macet) = menjauh dari layar. Jika wajah terlihat
      // tetapi prediksi belum ada, frame itu dilewati (tidak dihitung).
      const stalled = state.faceDetected && now - lastFeatureAt.current > STALE_DETECTION_MS;
      const awayFromScreen = (COUNT_HIDDEN_TAB_AS_AWAY && state.tabHidden) || !state.faceDetected || stalled;
      // Hold samples until confirmed so a blink cannot trigger a pause or inflate drowsy time.
      const isDrowsy = !awayFromScreen && state.rawLabel === 'drowsy';
      if (isDrowsy) { drowsySince ??= now; notDrowsySince = null; }
      else if (drowsySince !== null) {
        // Kondisi mengantuk dianggap selesai jika sudah normal selama RECOVER_MS.
        notDrowsySince ??= now;
        if (now - notDrowsySince >= RECOVER_MS) drowsySince = notDrowsySince = null;
      }
      if (isDrowsy && state.label !== 'drowsy') {
        pendingDrowsyMs += dt;
        return;
      }
      const current = awayFromScreen ? 'away' : state.rawLabel;
      const sampleMs = dt + pendingDrowsyMs;
      pendingDrowsyMs = 0;
      if (current === null) return;

      const stats = statsRef.current;
      stats.used = true;
      stats.trackedMs += sampleMs;

      // Mengantuk: pop-up baru muncul setelah bertahan selama waktu pilihan pengguna di Profile
      // (sama seperti distracted), lalu sesi dijeda meski pop-up distraksi sedang terbuka.
      if (current === 'drowsy') {
        stats.drowsyMs += sampleMs;
        goodSince = null;
        if (drowsySince !== null && now - drowsySince >= reminderMs) {
          stats.drowsyEpisodes += 1;
          stats.reminders += 1;
          window.clearInterval(timer);
          reminderRef.current('drowsy');
        }
        return;
      }

      if (current === 'focused') {
        stats.focusedMs += sampleMs;
        if (goodSince === null) goodSince = now;
        if (now - goodSince >= RECOVER_MS) {
          badSince = null;
          counted = alerted = false;
        }
        return;
      }

      stats.distractedMs += sampleMs;
      goodSince = null;
      if (badSince === null) badSince = now;
      const badFor = now - badSince;

      if (!counted && badFor >= DISTRACTION_COUNT_MS) {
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
        reminderRef.current('distracted');
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [statsRef, tracking]);

  function enableTracking() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
    }
    void startCamera();
  }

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
      <button disabled={!active || opening} onClick={enableTracking}><Camera size={16} /> Enable camera</button>
    </>}

    {cameraOn && <div className="tracker-calibration">
      <b className={label ? `tracker-label ${label}` : 'tracker-label'}>
        {!active ? 'Paused' : !faceDetected ? 'Face not visible' : label ? labelNames[label] ?? label : 'Analyzing…'}
      </b>
      {datasetFeatures && <small>Head yaw {datasetFeatures.headYaw.toFixed(0)}° · pitch {datasetFeatures.headPitch.toFixed(0)}° · roll {datasetFeatures.headRoll.toFixed(0)}°</small>}
      <small>Estimate from head position and eyes. It is not a medical diagnosis.</small>
      <div className="tracker-buttons">
        <button onClick={stopCamera}><CameraOff size={15} /> Camera off</button>
      </div>
    </div>}

  </aside>;
}

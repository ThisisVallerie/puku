import { userKey } from '../../data/accounts';
import { useEffect, useRef, useState } from "react";
import {
  createCalibrationSession,
  addCalibrationSample,
  summarizeCalibrationSession,
} from "../calibration/calibrationEngine";

const CONDITIONS = [
  "neutral",
  "eyesOpen",
  "eyesSquinting",
  "eyesClosed",
  "headLeft",
  "headRight",
  "headDown",
];

const MIN_SAMPLES = 30;
const SAMPLE_INTERVAL = 200;

const storageKey = () => userKey("puku-calibration-v1");

export function readCalibration() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()) || "null");
    if (!saved?.valid || !saved.complete) return null;
    const valid = CONDITIONS.every(key => {
      const metrics = key.startsWith("eyes") ? ["averageEAR"] : ["headYaw", "headPitch", "headRoll"];
      return metrics.every(metric => Number.isFinite(saved.conditions?.[key]?.[metric]?.median));
    });
    return valid ? saved : null;
  } catch { return null; }
}

export default function useCalibration(faceFeatures) {
  const sessionRef = useRef(createCalibrationSession());
  const lastSampleTimeRef = useRef(0);

  const [conditionIndex, setConditionIndex] = useState(0);
  const [sampleCount, setSampleCount] = useState(0);
  const [isCollecting, setIsCollecting] = useState(false);
  const [result, setResult] = useState(/** @type {ReturnType<typeof summarizeCalibrationSession>} */ (null));
  const [error, setError] = useState("");

  const currentCondition = CONDITIONS[conditionIndex];

  useEffect(() => {
    if (!isCollecting || !faceFeatures) return;

    const now = performance.now();

    if (now - lastSampleTimeRef.current < SAMPLE_INTERVAL) return;

    const added = addCalibrationSample(
      sessionRef.current,
      currentCondition,
      faceFeatures,
    );

    if (!added) return;

    lastSampleTimeRef.current = now;

    const count = sessionRef.current.conditions[currentCondition].length;

    setSampleCount(count);

    if (count >= MIN_SAMPLES) {
      setIsCollecting(false);
    }
  }, [faceFeatures, isCollecting, currentCondition]);

  function startCollection() {
    if (!faceFeatures) {
      setError("Keep your face in view before capturing.");
      return;
    }

    if (sampleCount >= MIN_SAMPLES) return;

    setError("");
    lastSampleTimeRef.current = 0;
    setIsCollecting(true);
  }

  function nextCondition() {
    if (sampleCount < MIN_SAMPLES || isCollecting) return;

    if (conditionIndex < CONDITIONS.length - 1) {
      setConditionIndex((index) => index + 1);
      setSampleCount(0);
      setError("");
      return;
    }

    const calibrationResult = summarizeCalibrationSession(sessionRef.current);

    if (calibrationResult.valid) {
      try {
        localStorage.setItem(storageKey(), JSON.stringify(calibrationResult));
      } catch {
        setError("Could not save calibration. Allow browser storage and try again.");
        return;
      }
    }
    setResult(calibrationResult);
  }

  function resetCalibration() {
    sessionRef.current = createCalibrationSession();
    lastSampleTimeRef.current = 0;
    setConditionIndex(0);
    setSampleCount(0);
    setIsCollecting(false);
    setResult(null);
    setError("");
  }

  return {
    currentCondition,
    conditionIndex,
    totalConditions: CONDITIONS.length,
    sampleCount,
    minimumSamples: MIN_SAMPLES,
    isCollecting,
    result,
    error,
    startCollection,
    nextCondition,
    resetCalibration,
  };
}

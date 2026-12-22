import { useCallback, useEffect, useRef, useState } from 'react';
import useFaceLandmarker from './useFaceLandmarker';

export function useCamera(active = true, showMesh = true) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const { faceStatus, faceFeatures, modelReady } = useFaceLandmarker({ videoRef, canvasRef, stageRef, cameraOn, showMesh });

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    streamRef.current?.getVideoTracks().forEach(track => { track.enabled = active; });
  }, [active, cameraOn]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }, []);

  async function startCamera() {
    if (opening || cameraOn) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('The camera needs localhost or HTTPS.');
      return;
    }
    setOpening(true);
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;
      stream.getVideoTracks()[0].onended = () => {
        stopCamera();
        setError('Camera disconnected. Try enabling it again.');
      };
      video.srcObject = stream;
      await video.play();
      if (streamRef.current === stream) setCameraOn(true);
    } catch (error) {
      stopCamera();
      setError((error as Error).name === 'NotAllowedError'
        ? 'Camera permission was denied. Allow it in your browser settings.'
        : 'Camera unavailable. Check whether another app is using it.');
    } finally {
      setOpening(false);
    }
  }

  const cameraError = faceStatus === 'Gagal memuat model MediaPipe'
    ? 'Face detection could not load. Check your connection and reload the page.' : error;
  return {videoRef, canvasRef, stageRef, cameraOn, opening, startCamera, stopCamera, cameraError,
    modelReady, faceFeatures, faceDetected: faceStatus === 'Wajah berhasil terdeteksi'};
}

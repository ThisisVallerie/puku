import type { DistractionType } from './types';

// Hasil pelacakan fokus yang dikumpulkan selama satu sesi belajar.
export type TrackingStats = {
  used: boolean;              // true jika kalibrasi selesai dan pelacakan benar-benar berjalan
  trackedMs: number;          // total waktu pelacakan aktif (tidak termasuk jeda)
  focusedMs: number;          // waktu model memprediksi Focused
  distractedMs: number;       // waktu model memprediksi Distracted atau wajah tidak terlihat
  drowsyMs: number;           // waktu model memprediksi Drowsy
  reminders: number;
  drowsyEpisodes: number;
  distractions: Record<DistractionType, number>;
};

export function createTrackingStats(): TrackingStats {
  return {
    used: false, trackedMs: 0, focusedMs: 0, distractedMs: 0, drowsyMs: 0,
    reminders: 0, drowsyEpisodes: 0,
    distractions: { lookedDown: 0, turnedSide: 0, lookedUp: 0, eyesAway: 0 }
  };
}

// Pengaturan waktu (milidetik). Ubah di sini jika ingin pengaturan lain.
export const DISTRACTION_COUNT_MS = 5000;   // distracted/menjauh selama ini -> dicatat 1 kejadian di jurnal
export const REMINDER_MS = 30000;           // bawaan; waktu sebenarnya dipilih pengguna di Profile (5/10/30 detik, lihat settings.ts)
export const DROWSY_EPISODE_MS = 3000;      // drowsy selama ini -> dicatat 1 episode mengantuk
export const DROWSY_CONFIRM_MS = 1500;    // prediksi drowsy harus bertahan selama ini (kedipan singkat diabaikan)
export const RECOVER_MS = 1500;             // harus fokus selama ini agar hitungan mulai dari nol lagi

// Model dilatih dengan sudut kepala yang berpusat di sekitar 0. Jika true, sudut kepala
// (yaw/pitch/roll) yang dikirim ke model dikurangi posisi netral hasil kalibrasi pengguna,
// sehingga posisi duduk normal pengguna dibaca sebagai "sudut 0". Ubah ke false untuk
// kembali memakai sudut mentah dari kamera.
export const CENTER_HEAD_POSE = true;

// Toleransi menoleh/miring sedikit: selama posisi kepala masih dianggap "netral" (di dalam
// batas hasil kalibrasi), yaw dan pitch yang dikirim ke model dibulatkan menjadi 0.
// Roll dianggap 0 jika selisihnya kurang dari ROLL_TOLERANCE_DEG derajat.
export const HEAD_TOLERANCE = true;
export const ROLL_TOLERANCE_DEG = 10;

export type ReminderKind = 'distracted' | 'drowsy';

// Jika true, pindah tab langsung dihitung sebagai "menjauh dari layar". Jika false (bawaan),
// pindah tab tidak dianggap distraksi; kondisi tetap ditentukan oleh deteksi wajah di latar belakang.
export const COUNT_HIDDEN_TAB_AS_AWAY = false;

// Jika deteksi wajah macet (tidak ada data baru) selama ini, kondisi dianggap "menjauh".
export const STALE_DETECTION_MS = 3000;

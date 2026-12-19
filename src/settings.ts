// Pengaturan pengguna (disimpan di browser). Dibaca oleh Profile, Home, dan pelacak fokus.
export const REMINDER_OPTIONS = [5, 10, 30] as const;
export type Settings = { name: string; reminderSec: number };

const KEY = 'puku-settings';
const defaults: Settings = { name: 'Angel', reminderSec: 30 };

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 30) : defaults.name;
    const reminderSec = (REMINDER_OPTIONS as readonly number[]).includes(raw.reminderSec) ? raw.reminderSec : defaults.reminderSec;
    return { name, reminderSec };
  } catch {
    return { ...defaults };
  }
}

export function saveSettings(settings: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* penyimpanan tidak tersedia */ }
}

import { userKey } from './data/accounts';

export const REMINDER_OPTIONS = [3, 5, 10, 30];

export function reminderDelay() {
  const seconds = Number(localStorage.getItem(userKey('puku-delay')));
  return REMINDER_OPTIONS.includes(seconds) ? seconds : 5;
}

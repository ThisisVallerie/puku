import { request } from './api';
import type { SessionRepository, StudySession } from '../types';

export const sessionRepository: SessionRepository = {
  async add(session) {
    await request('sessions', 'POST', session);
  },
  async list() {
    const rows = await request<StudySession[]>('sessions');
    return rows.sort((a, b) => (b.date + b.startedAt).localeCompare(a.date + a.startedAt));
  },
  async update(id, changes) {
    return request<StudySession>('sessions/' + id, 'PATCH', changes);
  },
  async remove(id) {
    await request('sessions/' + id, 'DELETE');
  }
};

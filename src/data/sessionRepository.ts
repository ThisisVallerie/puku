import type { SessionRepository, StudySession } from '../types';

const storageKey = 'fokus-demo-sessions-v1';

const seed: StudySession[] = [
  {
    id: 'ai-8-dec', date: '2026-12-08', startedAt: '09:00', topic: 'Artificial Intelligence',
    durationMinutes: 45, onScreenMinutes: 39, reminders: 2,
    distractions: { lookedDown: 1, turnedSide: 1, lookedUp: 0, eyesAway: 0 },
    studied: 'Search algorithms: BFS, DFS and A*.', rating: 'Good',
    distractedBy: ['Phone'], reflection: 'Next time I will put my phone in another room before I start.'
  },
  {
    id: 'ds-8-dec', date: '2026-12-08', startedAt: '10:30', topic: 'Data Structures',
    durationMinutes: 25, onScreenMinutes: 24, reminders: 1,
    distractions: { lookedDown: 1, turnedSide: 0, lookedUp: 0, eyesAway: 0 },
    studied: 'Binary search trees and traversal.', rating: 'Great',
    distractedBy: [], reflection: 'The practice problems helped.'
  },
  {
    id: 'math-7-dec', date: '2026-12-07', startedAt: '13:00', topic: 'Discrete Mathematics',
    durationMinutes: 30, onScreenMinutes: 26, reminders: 1,
    distractions: { lookedDown: 0, turnedSide: 1, lookedUp: 0, eyesAway: 0 },
    studied: 'Graphs and combinatorics.', rating: 'Okay',
    distractedBy: ['Noise'], reflection: 'Find a quieter place to study.'
  },
  {
    id: 'cb-4-dec', date: '2026-12-04', startedAt: '14:00', topic: 'CB Assignment',
    durationMinutes: 50, onScreenMinutes: 50, reminders: 0,
    distractions: { lookedDown: 0, turnedSide: 0, lookedUp: 0, eyesAway: 0 },
    studied: 'Finished the assignment draft.', rating: 'Great',
    distractedBy: [], reflection: 'Good progress today.'
  },
  {
    id: 'ds-2-dec', date: '2026-12-02', startedAt: '11:00', topic: 'Data Structures',
    durationMinutes: 25, onScreenMinutes: 23, reminders: 1,
    distractions: { lookedDown: 0, turnedSide: 0, lookedUp: 0, eyesAway: 1 },
    studied: 'Sorting algorithms.', rating: 'Good',
    distractedBy: ['Other'], reflection: ''
  },
  {
    id: 'ai-1-dec', date: '2026-12-01', startedAt: '15:00', topic: 'Artificial Intelligence',
    durationMinutes: 30, onScreenMinutes: 28, reminders: 1,
    distractions: { lookedDown: 0, turnedSide: 1, lookedUp: 0, eyesAway: 0 },
    studied: 'Introduction to search.', rating: 'Good',
    distractedBy: [], reflection: ''
  },
  {
    id: 'math-3-dec', date: '2026-12-03', startedAt: '09:30', topic: 'Discrete Mathematics',
    durationMinutes: 30, onScreenMinutes: 28, reminders: 0,
    distractions: { lookedDown: 0, turnedSide: 0, lookedUp: 0, eyesAway: 0 },
    studied: 'Logic exercises.', rating: 'Good', distractedBy: [], reflection: ''
  }
];

function read(): StudySession[] {
  try {
    const stored = localStorage.getItem(storageKey);
    return stored ? JSON.parse(stored) as StudySession[] : seed;
  } catch {
    return seed;
  }
}

function write(sessions: StudySession[]) {
  localStorage.setItem(storageKey, JSON.stringify(sessions));
}

export const sessionRepository: SessionRepository = {
  add: session => write([session, ...read()]),
  list: () => [...read()].sort((a, b) => `${b.date}T${b.startedAt}`.localeCompare(`${a.date}T${a.startedAt}`)),
  get: (id) => read().find((session) => session.id === id),
  update: (id, changes) => {
    const sessions = read();
    const index = sessions.findIndex((session) => session.id === id);
    if (index < 0) return undefined;
    sessions[index] = { ...sessions[index], ...changes };
    write(sessions);
    return sessions[index];
  },
  remove: (id) => write(read().filter((session) => session.id !== id))
};

export type DistractionType = 'lookedDown' | 'turnedSide' | 'lookedUp' | 'eyesAway';

export interface StudySession {
  id: string;
  date: string;
  startedAt: string;
  topic: string;
  durationMinutes: number;
  onScreenMinutes: number;
  reminders: number;
  distractions: Record<DistractionType, number>;
  studied: string;
  rating: 'Great' | 'Good' | 'Okay' | 'Hard' | '';
  distractedBy: string[];
  reflection: string;
}

export interface SessionRepository {
  list(): StudySession[];
  get(id: string): StudySession | undefined;
  update(id: string, changes: Partial<Pick<StudySession, 'studied' | 'rating' | 'distractedBy' | 'reflection'>>): StudySession | undefined;
  remove(id: string): void;
}

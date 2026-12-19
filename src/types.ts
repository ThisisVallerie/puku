export type DistractionType = 'lookedDown' | 'turnedSide' | 'lookedUp' | 'eyesAway';

export interface StudySession {
  id: string;
  date: string;
  startedAt: string;
  endedAt?: string;
  topic: string;
  durationMinutes: number;
  untracked?: boolean;
  drowsyMinutes?: number;
  drowsyEpisodes?: number;
  onScreenMinutes: number;
  reminders: number;
  distractions: Record<DistractionType, number>;
  studied: string;
  rating: 'Great' | 'Good' | 'Okay' | 'Hard' | '';
  distractedBy: string[];
  reflection: string;
  reflectionHtml?: string;
}

export interface SessionRepository {
  add(session: StudySession): void;
  list(): StudySession[];
  get(id: string): StudySession | undefined;
  update(id: string, changes: Partial<Pick<StudySession, 'studied' | 'rating' | 'distractedBy' | 'reflection' | 'reflectionHtml'>>): StudySession | undefined;
  remove(id: string): void;
}

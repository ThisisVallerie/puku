import { check } from './accounts.mjs';

const validTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);
const isText = value => typeof value === 'string' && value.length <= 100000;
const isCount = value => Number.isSafeInteger(value) && value >= 0;

function notes({studied, rating, distractedBy, reflection, reflectionHtml = ''}) {
  check(isText(studied) && isText(reflection) && isText(reflectionHtml)
    && ['Great','Good','Okay','Hard',''].includes(rating)
    && Array.isArray(distractedBy) && distractedBy.length <= 30 && distractedBy.every(isText));
  return {studied, rating, distractedBy, reflection, reflectionHtml};
}

function session(body) {
  const {id, date, startedAt, endedAt, topic, durationMinutes, onScreenMinutes, reminders, distractions, untracked} = body;
  check(typeof id === 'string' && /^[\w-]{1,100}$/.test(id));
  check(typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().startsWith(date) && validTime(startedAt) && validTime(endedAt));
  check(isText(topic) && topic.trim() && typeof untracked === 'boolean'
    && Number.isFinite(durationMinutes) && durationMinutes >= 0 && Number.isFinite(onScreenMinutes)
    && onScreenMinutes >= 0 && onScreenMinutes <= durationMinutes && isCount(reminders));
  const {drowsyMinutes, drowsyEpisodes} = body;
  check(drowsyMinutes === undefined || (Number.isFinite(drowsyMinutes)
    && drowsyMinutes >= 0 && drowsyMinutes <= durationMinutes));
  check(drowsyEpisodes === undefined || isCount(drowsyEpisodes));
  const counts = {};
  for (const key of ['lookedDown','turnedSide','lookedUp','eyesAway']) {
    check(isCount(distractions?.[key]));
    counts[key] = distractions[key];
  }
  return {id, date, startedAt, endedAt, topic, durationMinutes, onScreenMinutes, reminders,
    distractions: counts, drowsyMinutes, drowsyEpisodes, untracked, ...notes(body)};
}

export function journal(db, owner, method, id, body) {
  if (!id && method === 'GET') {
    return db.prepare('SELECT data FROM study_sessions WHERE user_id=? ORDER BY day DESC').all(owner)
      .map(row => JSON.parse(row.data));
  }
  if (!id && method === 'POST') {
    const entry = session(body);
    const result = db.prepare('INSERT OR IGNORE INTO study_sessions VALUES (?,?,?,?)')
      .run(owner, entry.id, entry.date, JSON.stringify(entry));
    check(result.changes, 409, 'This session was already saved. Refresh your journal.');
    return entry;
  }
  const row = id && db.prepare('SELECT data FROM study_sessions WHERE user_id=? AND id=?').get(owner, id);
  check(row, 404, 'Session not found.');
  const entry = JSON.parse(row.data);
  if (method === 'GET') return entry;
  if (method === 'DELETE') {
    db.prepare('DELETE FROM study_sessions WHERE user_id=? AND id=?').run(owner, id);
    return {ok:true};
  }
  check(method === 'PATCH', 405);
  const updated = {...entry, ...notes({...entry, ...body})};
  db.prepare('UPDATE study_sessions SET data=? WHERE user_id=? AND id=?').run(JSON.stringify(updated), owner, id);
  return updated;
}

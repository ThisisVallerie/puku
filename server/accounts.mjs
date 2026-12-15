import { randomBytes, randomUUID, createHash, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const digest = token => createHash('sha256').update(token).digest('hex');
const hashPassword = (password, salt) => derive(password, salt, 64, {N: 32768, maxmem: 64 * 1024 * 1024});

export function check(ok, status = 400, message = 'Invalid request.') {
  if (!ok) throw Object.assign(new Error(message), {status});
}

function profile(body) {
  const name = body.name?.trim?.();
  const email = body.email?.trim?.().toLowerCase();
  check(name && name.length <= 50 && email && email.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(email), 400, 'Check your name and email.');
  return {name, email};
}

export function updateProfile(db, id, body) {
  const {name, email} = profile(body);
  const result = db.prepare('UPDATE OR IGNORE users SET name=?, email=? WHERE id=?').run(name, email, id);
  check(result.changes, 409, 'This email is already in use.');
  return {id, name, email};
}

export async function authenticate(db, registering, body) {
  const {name, email} = profile(registering ? body : {...body, name:'Login'});
  check(typeof body.password === 'string' && body.password.length >= 8 && body.password.length <= 256,
    400, 'Use a password with 8 to 256 characters.');
  const existing = registering ? null : db.prepare('SELECT * FROM users WHERE email=?').get(email);
  const salt = existing?.salt ?? randomBytes(16).toString('hex');
  const hash = await hashPassword(body.password, salt);
  const id = existing?.id ?? randomUUID();
  if (registering) {
    const result = db.prepare('INSERT OR IGNORE INTO users (id,name,email,salt,password_hash) VALUES (?,?,?,?,?)')
      .run(id, name, email, salt, hash);
    check(result.changes, 409, 'This email is already registered.');
  } else {
    check(existing && timingSafeEqual(hash, existing.password_hash), 401, 'Check your email and password.');
  }
  const token = randomBytes(32).toString('hex');
  db.prepare('DELETE FROM logins WHERE expires_at <= unixepoch()').run();
  db.prepare('INSERT INTO logins VALUES (?, ?, unixepoch()+604800)').run(digest(token), id);
  return { token, user: {id, name: existing?.name ?? name, email} };
}

export function authorize(db, header) {
  const token = /^Bearer ([a-f0-9]{64})$/.exec(header)?.[1];
  const hash = token && digest(token);
  const user = hash && db.prepare(`SELECT id, name, email FROM users JOIN logins ON users.id=logins.user_id
    WHERE token_hash=? AND expires_at > unixepoch()`).get(hash);
  check(user, 401, 'Your login expired. Please sign in again.');
  return {user, hash};
}

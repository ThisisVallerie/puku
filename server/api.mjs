import { authenticate, authorize, check, updateProfile } from './accounts.mjs';
import { journal } from './journal.mjs';

async function readBody(req) {
  if (!['POST','PUT','PATCH'].includes(req.method)) return {};
  check(req.headers['content-type']?.split(';')[0] === 'application/json', 415);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    check(size <= 512000, 413, 'Please shorten your notes.');
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString()); } catch { check(false); }
  check(body && typeof body === 'object' && !Array.isArray(body));
  return body;
}

export function createApi(db) {
  const attempts = new Map();
  async function route(req) {
    const {method, headers} = req;
    const path = req.url.split('?')[0];
    if (method === 'GET' && path === '/api/health') return {ok:true};
    const body = await readBody(req);
    if (method === 'POST' && ['/api/register','/api/login'].includes(path)) {
      const now = Date.now();
      for (const [ip, bucket] of attempts) if (bucket.until <= now) attempts.delete(ip);
      const ip = req.socket.remoteAddress;
      const bucket = attempts.get(ip) ?? {count:0, until:now + 60000};
      attempts.set(ip, bucket);
      check(++bucket.count <= 20, 429, 'Too many attempts. Try again in a minute.');
      return authenticate(db, path === '/api/register', body);
    }
    const {user, hash} = authorize(db, headers.authorization);
    if (method === 'POST' && path === '/api/logout') {
      db.prepare('DELETE FROM logins WHERE token_hash=?').run(hash);
      return {ok:true};
    }
    if (path === '/api/me' && method === 'GET') return user;
    if (path === '/api/me' && method === 'PUT') return updateProfile(db, user.id, body);
    const match = /^\/api\/sessions(?:\/([\w-]+))?$/.exec(path);
    if (match) return journal(db, user.id, method, match[1], body);
    check(false, 404, 'Route not found.');
  }

  return async function api(req, res) {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const result = await route(req);
      res.end(JSON.stringify(result));
    } catch (error) {
      res.statusCode = error.status ?? 500;
      if (!error.status) console.error('PUKU API error', error.code);
      res.end(JSON.stringify({error:error.status ? error.message : 'Could not complete the request.'}));
    }
  };
}

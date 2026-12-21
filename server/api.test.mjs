import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createApi } from './api.mjs';
import { openDatabase } from './database.mjs';

test('account lifecycle and journal ownership', async t => {
  const db = openDatabase(':memory:');
  const server = createServer(createApi(db));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); db.close(); });

  async function call(method, path, token, body, status = 200) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method, headers: {'Content-Type':'application/json', Authorization:'Bearer ' + token},
      body: JSON.stringify(body)
    });
    const data = await response.json();
    assert.equal(response.status, status, path + ' ' + (data.error ?? ''));
    return data;
  }

  const a = {name:'A', email:'a@example.test', password:'test-only-password'};
  const b = {...a, name:'B', email:'b@example.test'};
  await call('GET','sessions',null,undefined,401);
  await call('POST','register',null,{...a,password:'bad'},400);
  const first = await call('POST','register',null,a);
  const second = await call('POST','register',null,b);
  await call('POST','register',null,{...a,email:'A@example.test'},409);
  await call('POST','login',null,{...a,password:'incorrect'},401);
  await call('PUT','me',first.token,b,409);
  await call('PUT','me',first.token,{...a,name:'Edited'});
  const login = await call('POST','login',null,a);
  assert.equal(login.user.name,'Edited');
  const session = {
    id:'study-1', date:'2026-12-15', startedAt:'09:00:00', endedAt:'09:03:00', topic:'Math',
    durationMinutes:3, untracked:true, onScreenMinutes:0, reminders:0,
    distractions:{lookedDown:0, turnedSide:0, lookedUp:0, eyesAway:0},
    studied:'Algebra', rating:'Great', distractedBy:['None'], reflection:'Done'
  };
  await call('POST','sessions',first.token,{...session,date:'2026-02-30'},400);
  await call('POST','sessions',first.token,session);
  assert.equal((await call('GET','sessions',login.token)).length,1);
  assert.deepEqual(await call('GET','sessions',second.token),[]);
  for (const method of ['GET','PATCH','DELETE']) {
    await call(method,'sessions/study-1',second.token,method === 'PATCH' ? {rating:'Hard'} : undefined,404);
  }
  const updated = await call('PATCH','sessions/study-1',first.token,{rating:'Good',durationMinutes:9});
  assert.equal(updated.rating,'Good');
  assert.equal(updated.durationMinutes,3);
  await call('DELETE','sessions/study-1',first.token);
  assert.deepEqual(await call('GET','sessions',first.token),[]);
  await call('POST','logout',first.token,{});
  await call('GET','me',first.token,undefined,401);
  db.exec('UPDATE logins SET expires_at=0');
  await call('GET','me',second.token,undefined,401);
});

test('accounts and sessions survive a database reopen', async () => {
  const {mkdtempSync, rmSync} = await import('node:fs');
  const {join} = await import('node:path');
  const {tmpdir} = await import('node:os');
  const {authenticate} = await import('./accounts.mjs');
  const {journal} = await import('./journal.mjs');
  const temp = mkdtempSync(join(tmpdir(), 'puku-test-'));
  const path = join(temp, 'test.sqlite');
  let db = openDatabase(path);
  try {
    const account = {name:'Test', email:'test@example.test', password:'dummy-password'};
    const {user} = await authenticate(db, true, account);
    journal(db, user.id, 'POST', null, {
      id:'study-2', date:'2026-12-15', startedAt:'13:00:00', endedAt:'13:01:00', topic:'History',
      durationMinutes:1, untracked:false, onScreenMinutes:0.75, reminders:1,
      drowsyMinutes:0.25, drowsyEpisodes:2,
      distractions:{lookedDown:0,turnedSide:0,lookedUp:0,eyesAway:0},
      studied:'Notes', rating:'Good', distractedBy:['None'], reflection:'Done'
    });
    db.close();
    db = openDatabase(path);
    const login = await authenticate(db, false, account);
    const saved = journal(db, login.user.id, 'GET', 'study-2');
    assert.equal(saved.topic,'History');
    assert.equal(saved.drowsyMinutes,0.25);
    assert.equal(saved.drowsyEpisodes,2);
    const {snapshot} = await import('./backup.mjs');
    const copy = await snapshot(db, temp, 'restore');
    const restored = openDatabase(copy);
    try {
      assert.equal(restored.prepare('SELECT count(*) AS n FROM logins').get().n, 0);
      const owner = await authenticate(restored, false, account);
      assert.deepEqual(journal(restored, owner.user.id, 'GET', 'study-2'), saved);
    } finally { restored.close(); }
  } finally {
    db.close();
    rmSync(temp, {recursive:true});
  }
});

test('production server only serves public files and checks private API requests', async t => {
  const {productionServer} = await import('./production.mjs');
  const {mkdtempSync, rmSync, writeFileSync} = await import('node:fs');
  const {join} = await import('node:path');
  const {tmpdir} = await import('node:os');
  const dir = mkdtempSync(join(tmpdir(), 'puku-www-'));
  writeFileSync(join(dir, 'index.html'), 'PUKU');
  writeFileSync(join(dir, 'private.sqlite'), 'private');
  const db = openDatabase(':memory:');
  const server = productionServer(db, dir);
  t.after(() => { server.close(); db.close(); rmSync(dir, {recursive:true}); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const get = path => fetch('http://127.0.0.1:' + server.address().port + path);
  assert.equal(await (await get('/')).text(), 'PUKU');
  assert.equal((await get('/private.sqlite')).status, 404);
  assert.equal((await get('/.puku/app.sqlite')).status, 404);
  assert.equal((await get('/api/me')).status, 401);
  assert.equal((await get('/api/sessions')).status, 401);
  assert.deepEqual(await (await get('/api/health')).json(), {ok:true});
});

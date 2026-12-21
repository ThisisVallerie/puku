import {openDatabase} from './database.mjs';
import {productionServer} from './production.mjs';
import {databasePath, backupDir, snapshot} from './backup.mjs';
import {statSync} from 'node:fs';
import {join} from 'node:path';

process.umask(0o077);
const db = openDatabase(databasePath);
const server = productionServer(db);
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
let saving;
function dailyBackup() {
  if (saving) return;
  const today = new Date();
  const name = 'daily-' + today.getUTCDay();
  const last = statSync(join(backupDir, name + '.sqlite'), {throwIfNoEntry:false});
  if (last?.mtime.toISOString().slice(0,10) === today.toISOString().slice(0,10)) return;
  saving = snapshot(db, backupDir, name)
    .catch(error => console.error('Backup failed', error))
    .finally(() => { saving = undefined; });
}
server.listen(port, host, () => {
  console.log('PUKU listening on http://' + host + ':' + server.address().port);
  dailyBackup();
});
const timer = setInterval(dailyBackup, 3600000);
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    clearInterval(timer);
    server.close(async () => { await saving; db.close(); });
  });
}

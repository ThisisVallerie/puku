import {DatabaseSync, backup} from 'node:sqlite';
import {mkdirSync, renameSync, rmSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {randomUUID} from 'node:crypto';

export const databasePath = resolve(process.env.PUKU_DB || '.puku/app.sqlite');
export const backupDir = resolve(process.env.PUKU_BACKUPS || join(dirname(databasePath), 'backups'));

export async function snapshot(db, dir, name) {
  mkdirSync(dir, {recursive:true, mode:0o700});
  const temp = join(dir, randomUUID() + '.sqlite.tmp');
  const destination = join(dir, name + '.sqlite');
  try {
    await backup(db, temp);
    const copy = new DatabaseSync(temp);
    try {
      copy.exec('PRAGMA journal_mode=DELETE; DELETE FROM logins; VACUUM;');
      if (copy.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') {
        throw new Error('Backup failed SQLite integrity check');
      }
    } finally { copy.close(); }
    renameSync(temp, destination);
    return destination;
  } finally { rmSync(temp, {force:true}); }
}

if (import.meta.main) {
  process.umask(0o077);
  const db = new DatabaseSync(databasePath, {readOnly:true});
  try {
    console.log(await snapshot(db, backupDir, 'manual-' + Date.now()));
  } finally { db.close(); }
}

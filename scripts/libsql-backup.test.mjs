import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createClient } from '@libsql/client';
import {
  backupLibsqlFile,
  restoreLibsqlArchive,
  verifyLibsqlArchive,
} from './libsql-backup.mjs';

test('libSQL encrypted backup, verify, isolated restore and tamper rejection', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'top1-libsql-backup-test-'));
  const sourceDbPath = join(dir, 'source.db');
  const archivePath = join(dir, 'backup.top1bak');
  const restoredDbPath = join(dir, 'restored.db');
  const key = randomBytes(32);

  try {
    const src = createClient({ url: `file:${sourceDbPath}` });
    await src.executeMultiple(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL, display_name TEXT NOT NULL);
      CREATE TABLE workout_posts (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, visibility TEXT NOT NULL);
      CREATE TABLE workout_sets (id TEXT PRIMARY KEY, post_id TEXT NOT NULL, weight_kg REAL NOT NULL, reps INTEGER NOT NULL);
      CREATE TABLE exercise_ranks (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, exercise_id TEXT NOT NULL, rating INTEGER NOT NULL);
      CREATE TABLE metric_observations (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, metric_id TEXT NOT NULL, value REAL NOT NULL);

      INSERT INTO users VALUES ('usr_1', 'athlete@top1.test', 'Test Athlete');
      INSERT INTO workout_posts VALUES ('pst_1', 'usr_1', 'Push Day', 'private');
      INSERT INTO workout_sets VALUES ('set_1', 'pst_1', 85.0, 5);
      INSERT INTO exercise_ranks VALUES ('rnk_1', 'usr_1', 'ex_bench_press', 435);
      INSERT INTO metric_observations VALUES ('obs_1', 'usr_1', 'pushups', 32);
    `);
    src.close();

    // Backup
    const bRes = await backupLibsqlFile(sourceDbPath, archivePath, key);
    assert.equal(bRes.archived, true);
    assert.equal((await stat(archivePath)).mode & 0o777, 0o600);
    assert.equal((await readFile(archivePath)).includes(Buffer.from('athlete@top1.test')), false);

    // Verify
    const vRes = await verifyLibsqlArchive(archivePath, key);
    assert.equal(vRes.authenticated, true);

    // Restore into isolated DB
    await restoreLibsqlArchive(archivePath, restoredDbPath, key);
    assert.equal((await stat(restoredDbPath)).mode & 0o777, 0o600);

    const dst = createClient({ url: `file:${restoredDbPath}` });
    for (const [table, expected] of [
      ['users', 'usr_1'],
      ['workout_posts', 'pst_1'],
      ['workout_sets', 'set_1'],
      ['exercise_ranks', 'rnk_1'],
      ['metric_observations', 'obs_1'],
    ]) {
      const r = await dst.execute(`SELECT * FROM ${table}`);
      assert.equal(r.rows.length, 1, `expected 1 row in ${table}`);
      assert.equal(r.rows[0].id, expected, `expected id ${expected} in ${table}`);
    }
    const obsRow = await dst.execute(`SELECT value FROM metric_observations WHERE id = 'obs_1'`);
    assert.equal(obsRow.rows[0].value, 32);
    dst.close();

    // Tamper rejection
    const tampered = await readFile(archivePath);
    tampered[tampered.length - 10] ^= 0xff;
    const tamperedPath = join(dir, 'tampered.top1bak');
    await writeFile(tamperedPath, tampered);
    await assert.rejects(verifyLibsqlArchive(tamperedPath, key));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

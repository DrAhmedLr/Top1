#!/usr/bin/env node
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadKey, openArchive, outsideRepository, sealStream } from './encrypted-backup.mjs';

export async function backupLibsqlFile(dbPath, archivePath, key) {
  const absDb = path.resolve(dbPath);
  const info = await stat(absDb);
  if (!info.isFile()) {
    throw new Error(`libSQL database path is not a regular file: ${absDb}`);
  }
  await sealStream(createReadStream(absDb), key, path.resolve(archivePath));
  return { archived: true, bytes: info.size, archivePath: path.resolve(archivePath) };
}

export async function verifyLibsqlArchive(archivePath, key) {
  return openArchive(path.resolve(archivePath), key);
}

export async function restoreLibsqlArchive(archivePath, outputDbPath, key) {
  return openArchive(path.resolve(archivePath), key, path.resolve(outputDbPath));
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const [, , cmd, ...args] = process.argv;
  const run = async () => {
    const keyPath = process.env.TOP1_BACKUP_KEY_FILE;
    if (!keyPath) throw new Error('TOP1_BACKUP_KEY_FILE must point to a 32-byte key file outside the repo.');
    const key = await loadKey(keyPath);

    if (cmd === 'backup') {
      const [dbPath, archivePath] = args;
      if (!dbPath || !archivePath) throw new Error('Usage: libsql-backup.mjs backup <db-file> <archive-file>');
      await outsideRepository(archivePath);
      const res = await backupLibsqlFile(dbPath, archivePath, key);
      console.log(JSON.stringify(res));
    } else if (cmd === 'verify') {
      const [archivePath] = args;
      if (!archivePath) throw new Error('Usage: libsql-backup.mjs verify <archive-file>');
      const res = await verifyLibsqlArchive(archivePath, key);
      console.log(JSON.stringify(res));
    } else if (cmd === 'restore') {
      const [archivePath, outputDbPath] = args;
      if (!archivePath || !outputDbPath) throw new Error('Usage: libsql-backup.mjs restore <archive-file> <output-db-file>');
      const res = await restoreLibsqlArchive(archivePath, outputDbPath, key);
      console.log(JSON.stringify(res));
    } else {
      throw new Error('Usage: libsql-backup.mjs <backup|verify|restore> ...');
    }
  };
  run().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}

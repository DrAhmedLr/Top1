#!/usr/bin/env node
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { link, open, readFile, realpath, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const MAGIC = Buffer.from('TOP1BK01');
const HEADER_BYTES = 20;
const TAG_BYTES = 16;
const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function keyCheck(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) {
    throw new Error('A 32-byte backup key is required.');
  }
}

async function outsideRepository(targetPath) {
  if (!targetPath || !path.isAbsolute(targetPath)) {
    throw new Error('Use an absolute path outside the repository.');
  }
  const parent = await realpath(path.dirname(targetPath));
  const root = await realpath(repository);
  const candidate = path.resolve(parent, path.basename(targetPath));
  const part = path.relative(root, candidate);
  if (part === '' || (!part.startsWith(`..${path.sep}`) && part !== '..' && !path.isAbsolute(part))) {
    throw new Error('Backup material must stay outside the repository.');
  }
  return candidate;
}

async function loadKey(keyPath) {
  const safePath = await outsideRepository(keyPath);
  const info = await stat(safePath);
  if (!info.isFile() || (info.mode & 0o077) !== 0) {
    throw new Error('The backup key must be a private file (mode 600).');
  }
  const key = await readFile(safePath);
  keyCheck(key);
  return key;
}

async function commit(partial, destination) {
  await link(partial, destination);
  await unlink(partial);
}

async function sealStream(source, key, destination, beforeCommit = async () => {}) {
  keyCheck(key);
  const partial = `${destination}.${randomBytes(8).toString('hex')}.partial`;
  const nonce = randomBytes(12);
  const header = Buffer.concat([MAGIC, nonce]);
  let created = false;
  try {
    const handle = await open(partial, 'wx', 0o600);
    created = true;
    await handle.writeFile(header);
    await handle.close();
    const cipher = createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(header);
    await pipeline(source, cipher, createWriteStream(partial, { flags: 'a', mode: 0o600 }));
    await writeFile(partial, cipher.getAuthTag(), { flag: 'a' });
    await beforeCommit();
    await commit(partial, destination);
    created = false;
  } finally {
    if (created) await unlink(partial).catch(() => {});
  }
}

async function openArchive(source, key, destination) {
  keyCheck(key);
  const info = await stat(source);
  if (info.size < HEADER_BYTES + TAG_BYTES) {
    throw new Error('Truncated backup.');
  }
  const handle = await open(source, 'r');
  const header = Buffer.alloc(HEADER_BYTES);
  const tag = Buffer.alloc(TAG_BYTES);
  try {
    await handle.read(header, 0, HEADER_BYTES, 0);
    await handle.read(tag, 0, TAG_BYTES, info.size - TAG_BYTES);
  } finally {
    await handle.close();
  }
  if (!header.subarray(0, 8).equals(MAGIC)) {
    throw new Error('Unsupported backup format.');
  }
  const decipher = createDecipheriv('aes-256-gcm', key, header.subarray(8));
  decipher.setAAD(header);
  decipher.setAuthTag(tag);
  const partial = destination ? `${destination}.${randomBytes(8).toString('hex')}.partial` : null;
  let created = false;
  let bytes = 0;
  try {
    let sink = new Writable({
      write(chunk, _encoding, done) {
        bytes += chunk.length;
        done();
      },
    });
    if (partial) {
      const file = await open(partial, 'wx', 0o600);
      await file.close();
      created = true;
      sink = createWriteStream(partial, { flags: 'a', mode: 0o600 });
    }
    await pipeline(createReadStream(source, { start: HEADER_BYTES, end: info.size - TAG_BYTES - 1 }), decipher, sink);
    // Never expose a completed plaintext archive until its GCM tag verifies.
    if (partial) {
      await commit(partial, destination);
      created = false;
    }
    return { authenticated: true, bytes: destination ? (await stat(destination)).size : bytes };
  } finally {
    if (created) await unlink(partial).catch(() => {});
  }
}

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
    if (cmd === 'init-key') {
      const [keyPath] = args;
      const safePath = await outsideRepository(keyPath);
      await writeFile(safePath, randomBytes(32), { flag: 'wx', mode: 0o600 });
      process.stdout.write(
        'Private backup key created. Keep a separate protected copy; losing it makes backups unrecoverable.\n',
      );
      return;
    }

    const keyPath = process.env.TOP1_BACKUP_KEY_FILE;
    if (!keyPath) throw new Error('TOP1_BACKUP_KEY_FILE must point to a 32-byte key file outside the repo.');
    const key = await loadKey(keyPath);

    if (cmd === 'backup') {
      const [dbPath, archivePath] = args;
      if (!dbPath || !archivePath) throw new Error('Usage: libsql-backup.mjs backup <db-file> <archive-file>');
      await outsideRepository(archivePath);
      const res = await backupLibsqlFile(dbPath, archivePath, key);
      process.stdout.write(`${JSON.stringify(res)}\n`);
    } else if (cmd === 'verify') {
      const [archivePath] = args;
      if (!archivePath) throw new Error('Usage: libsql-backup.mjs verify <archive-file>');
      const res = await verifyLibsqlArchive(archivePath, key);
      process.stdout.write(`${JSON.stringify(res)}\n`);
    } else if (cmd === 'restore') {
      const [archivePath, outputDbPath] = args;
      if (!archivePath || !outputDbPath) throw new Error('Usage: libsql-backup.mjs restore <archive-file> <output-db-file>');
      const res = await restoreLibsqlArchive(archivePath, outputDbPath, key);
      process.stdout.write(`${JSON.stringify(res)}\n`);
    } else {
      throw new Error('Usage: libsql-backup.mjs <init-key|backup|verify|restore> ...');
    }
  };
  run().catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}

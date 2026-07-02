'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

const LegacyMigrator = require('../src/adapters/token-store/legacy-migrator');
const EncryptedFileTokenStoreAdapter = require('../src/adapters/token-store/encrypted-file-token-store.adapter');

const TEST_KEY = 'migration-test-key-32-chars-ok!!';

function tmpDir() {
  const dir = path.join(os.tmpdir(), `meli-migrate-${crypto.randomBytes(8).toString('hex')}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function makeLegacyFile(dir, data = {}) {
  const legacyPath = path.join(dir, 'test-token.json');
  const payload = {
    accessToken: 'plain-access-token',
    refreshToken: 'plain-refresh-token',
    expiresIn: 21600,
    issuedAt: Date.now(),
    userId: 'user-99',
    ...data,
  };
  fs.writeFileSync(legacyPath, JSON.stringify(payload), 'utf8');
  return legacyPath;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

test('migrate retorna false si no hay archivo legacy', async () => {
  const dir = tmpDir();
  const legacyPath = path.join(dir, 'nonexistent.json');
  const encPath = path.join(dir, 'tokens.enc');

  const store = new EncryptedFileTokenStoreAdapter({ filePath: encPath, encryptionKey: TEST_KEY });
  const migrator = new LegacyMigrator({ legacyFilePath: legacyPath, tokenStore: store });

  const result = await migrator.migrate();
  assert.equal(result, false);
  assert.equal(fs.existsSync(encPath), false);

  fs.rmSync(dir, { recursive: true, force: true });
});

test('migrate detecta, cifra y elimina el archivo legacy', async () => {
  const dir = tmpDir();
  const legacyPath = makeLegacyFile(dir);
  const encPath = path.join(dir, 'tokens.enc');

  const store = new EncryptedFileTokenStoreAdapter({ filePath: encPath, encryptionKey: TEST_KEY });
  const migrator = new LegacyMigrator({ legacyFilePath: legacyPath, tokenStore: store });

  const result = await migrator.migrate();
  assert.equal(result, true);

  // Legacy plaintext file must be gone
  assert.equal(fs.existsSync(legacyPath), false, 'archivo legacy debe ser eliminado');

  // Encrypted file must be readable and contain correct tokens
  const loaded = await store.load();
  assert.equal(loaded.accessToken, 'plain-access-token');
  assert.equal(loaded.refreshToken, 'plain-refresh-token');
  assert.equal(loaded.userId, 'user-99');

  fs.rmSync(dir, { recursive: true, force: true });
});

test('el archivo cifrado resultado de migración no contiene tokens en claro', async () => {
  const dir = tmpDir();
  const legacyPath = makeLegacyFile(dir);
  const encPath = path.join(dir, 'tokens.enc');

  const store = new EncryptedFileTokenStoreAdapter({ filePath: encPath, encryptionKey: TEST_KEY });
  const migrator = new LegacyMigrator({ legacyFilePath: legacyPath, tokenStore: store });

  await migrator.migrate();

  const raw = fs.readFileSync(encPath, 'utf8');
  assert.equal(raw.includes('plain-access-token'), false);
  assert.equal(raw.includes('plain-refresh-token'), false);

  fs.rmSync(dir, { recursive: true, force: true });
});

test('migrate retorna false y no lanza si el JSON está malformado', async () => {
  const dir = tmpDir();
  const legacyPath = path.join(dir, 'bad.json');
  fs.writeFileSync(legacyPath, 'not valid json', 'utf8');

  const encPath = path.join(dir, 'tokens.enc');
  const store = new EncryptedFileTokenStoreAdapter({ filePath: encPath, encryptionKey: TEST_KEY });
  const migrator = new LegacyMigrator({ legacyFilePath: legacyPath, tokenStore: store });

  const result = await migrator.migrate();
  assert.equal(result, false);

  fs.rmSync(dir, { recursive: true, force: true });
});

test('migrate retorna false si el JSON no tiene accessToken', async () => {
  const dir = tmpDir();
  const legacyPath = path.join(dir, 'no-access.json');
  fs.writeFileSync(legacyPath, JSON.stringify({ refreshToken: 'ref' }), 'utf8');

  const encPath = path.join(dir, 'tokens.enc');
  const store = new EncryptedFileTokenStoreAdapter({ filePath: encPath, encryptionKey: TEST_KEY });
  const migrator = new LegacyMigrator({ legacyFilePath: legacyPath, tokenStore: store });

  const result = await migrator.migrate();
  assert.equal(result, false);

  fs.rmSync(dir, { recursive: true, force: true });
});

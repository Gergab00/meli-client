'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

const EncryptedFileTokenStoreAdapter = require('../src/adapters/token-store/encrypted-file-token-store.adapter');
const OAuthTokens = require('../src/domain/auth/oauth-tokens');
const AuthError = require('../src/domain/errors/auth-error');

// 32-char key for tests
const TEST_KEY = 'test-encryption-key-32-chars-ok!';

function tmpFilePath() {
  return path.join(os.tmpdir(), `meli-test-${crypto.randomBytes(8).toString('hex')}.enc`);
}

function makeTokens(overrides = {}) {
  return new OAuthTokens({
    accessToken: 'access-token-value',
    refreshToken: 'refresh-token-value',
    expiresIn: 21600,
    issuedAt: Date.now(),
    userId: 'user-123',
    tokenType: 'bearer',
    ...overrides,
  });
}

test('save y load hacen roundtrip correcto', async () => {
  const filePath = tmpFilePath();
  try {
    const store = new EncryptedFileTokenStoreAdapter({ filePath, encryptionKey: TEST_KEY });
    const original = makeTokens();
    await store.save(original);
    const loaded = await store.load();

    assert.equal(loaded.accessToken, original.accessToken);
    assert.equal(loaded.refreshToken, original.refreshToken);
    assert.equal(loaded.expiresIn, original.expiresIn);
    assert.equal(loaded.issuedAt, original.issuedAt);
    assert.equal(loaded.userId, original.userId);
  } finally {
    fs.rmSync(filePath, { force: true });
  }
});

test('load retorna null cuando el archivo no existe', async () => {
  const store = new EncryptedFileTokenStoreAdapter({
    filePath: tmpFilePath(), // path that doesn't exist
    encryptionKey: TEST_KEY,
  });
  const result = await store.load();
  assert.equal(result, null);
});

test('el archivo escrito no contiene tokens en claro', async () => {
  const filePath = tmpFilePath();
  try {
    const store = new EncryptedFileTokenStoreAdapter({ filePath, encryptionKey: TEST_KEY });
    await store.save(makeTokens());
    const raw = fs.readFileSync(filePath, 'utf8');
    assert.equal(raw.includes('access-token-value'), false, 'access token found in plaintext');
    assert.equal(raw.includes('refresh-token-value'), false, 'refresh token found in plaintext');
  } finally {
    fs.rmSync(filePath, { force: true });
  }
});

test('escritura atómica: el archivo .tmp no queda si save tiene éxito', async () => {
  const filePath = tmpFilePath();
  const tmpPath = `${filePath}.tmp`;
  try {
    const store = new EncryptedFileTokenStoreAdapter({ filePath, encryptionKey: TEST_KEY });
    await store.save(makeTokens());
    assert.equal(fs.existsSync(tmpPath), false, 'tmp file should not exist after save');
    assert.equal(fs.existsSync(filePath), true, 'final file should exist');
  } finally {
    fs.rmSync(filePath, { force: true });
    fs.rmSync(tmpPath, { force: true });
  }
});

test('load lanza AuthError si el archivo está alterado', async () => {
  const filePath = tmpFilePath();
  try {
    const store = new EncryptedFileTokenStoreAdapter({ filePath, encryptionKey: TEST_KEY });
    await store.save(makeTokens());

    // Corrupt the file
    fs.writeFileSync(filePath, 'tampered:data:here', 'utf8');

    await assert.rejects(() => store.load(), AuthError);
  } finally {
    fs.rmSync(filePath, { force: true });
  }
});

test('load lanza AuthError con clave incorrecta', async () => {
  const filePath = tmpFilePath();
  try {
    const storeA = new EncryptedFileTokenStoreAdapter({ filePath, encryptionKey: TEST_KEY });
    await storeA.save(makeTokens());

    const wrongKey = 'wrong-encryption-key-32-chars!!!';
    const storeB = new EncryptedFileTokenStoreAdapter({ filePath, encryptionKey: wrongKey });
    await assert.rejects(() => storeB.load(), AuthError);
  } finally {
    fs.rmSync(filePath, { force: true });
  }
});

test('load lanza AuthError si el formato del archivo es inválido (2 segmentos)', async () => {
  const filePath = tmpFilePath();
  try {
    fs.writeFileSync(filePath, 'only:two', 'utf8');
    const store = new EncryptedFileTokenStoreAdapter({ filePath, encryptionKey: TEST_KEY });
    await assert.rejects(() => store.load(), AuthError);
  } finally {
    fs.rmSync(filePath, { force: true });
  }
});

test('constructor lanza TypeError si encryptionKey tiene menos de 32 bytes', () => {
  assert.throws(
    () => new EncryptedFileTokenStoreAdapter({ filePath: '/tmp/test.enc', encryptionKey: 'short' }),
    TypeError,
  );
});

test('constructor lanza TypeError si encryptionKey está ausente', () => {
  assert.throws(
    () => new EncryptedFileTokenStoreAdapter({ filePath: '/tmp/test.enc' }),
    TypeError,
  );
});

test('constructor lanza TypeError si filePath está ausente', () => {
  assert.throws(
    () => new EncryptedFileTokenStoreAdapter({ encryptionKey: TEST_KEY }),
    TypeError,
  );
});

test('clear elimina el archivo de tokens', async () => {
  const filePath = tmpFilePath();
  try {
    const store = new EncryptedFileTokenStoreAdapter({ filePath, encryptionKey: TEST_KEY });
    await store.save(makeTokens());
    assert.equal(fs.existsSync(filePath), true);
    await store.clear();
    assert.equal(fs.existsSync(filePath), false);
  } finally {
    fs.rmSync(filePath, { force: true });
  }
});

test('clear no lanza error si el archivo no existe', async () => {
  const store = new EncryptedFileTokenStoreAdapter({
    filePath: tmpFilePath(),
    encryptionKey: TEST_KEY,
  });
  await assert.doesNotReject(() => store.clear());
});

test('claves de 32 bytes exactos son aceptadas', () => {
  const exactly32 = 'a'.repeat(32);
  assert.doesNotThrow(
    () => new EncryptedFileTokenStoreAdapter({ filePath: '/tmp/x.enc', encryptionKey: exactly32 }),
  );
});

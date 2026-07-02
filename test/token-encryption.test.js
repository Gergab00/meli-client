const test = require('node:test');
const assert = require('node:assert/strict');

const TokenEncryption = require('../src/auth/TokenEncryption');

test('TokenEncryption encripta y desencripta cuando la clave es valida', () => {
  const encryption = new TokenEncryption('0123456789abcdef0123456789abcdef');
  const plainToken = 'access-token-123';

  const encrypted = encryption.encrypt(plainToken);
  const decrypted = encryption.decrypt(encrypted);

  assert.notEqual(encrypted, plainToken);
  assert.equal(decrypted, plainToken);
});

test('TokenEncryption deja valor intacto si cifrado esta deshabilitado', () => {
  const encryption = new TokenEncryption('short-key');
  const plainToken = 'refresh-token-123';

  assert.equal(encryption.encrypt(plainToken), plainToken);
  assert.equal(encryption.decrypt(plainToken), plainToken);
});

test('TokenEncryption devuelve valor original para entradas no cifradas', () => {
  const encryption = new TokenEncryption('0123456789abcdef0123456789abcdef');
  const notEncrypted = 'plain-token-value';

  assert.equal(encryption.decrypt(notEncrypted), notEncrypted);
});

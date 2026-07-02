'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { validateConfig } = require('../src/config/meli-api-client-config');
const MeliClientError = require('../src/domain/errors/meli-client-error');

// ── validateConfig tests ───────────────────────────────────────────────────

test('validateConfig lanza INVALID_CONFIG si falta clientId', () => {
  assert.throws(
    () => validateConfig({ clientSecret: 'sec', redirectUri: 'https://r.io', encryptionKey: 'a'.repeat(32) }),
    (err) => {
      assert.ok(err instanceof MeliClientError);
      assert.equal(err.code, 'INVALID_CONFIG');
      return true;
    },
  );
});

test('validateConfig lanza INVALID_CONFIG si falta clientSecret', () => {
  assert.throws(
    () => validateConfig({ clientId: 'id', redirectUri: 'https://r.io', encryptionKey: 'a'.repeat(32) }),
    MeliClientError,
  );
});

test('validateConfig lanza INVALID_CONFIG si falta redirectUri', () => {
  assert.throws(
    () => validateConfig({ clientId: 'id', clientSecret: 'sec', encryptionKey: 'a'.repeat(32) }),
    MeliClientError,
  );
});

test('validateConfig lanza INVALID_CONFIG si falta encryptionKey sin tokenStore', () => {
  assert.throws(
    () => validateConfig({ clientId: 'id', clientSecret: 'sec', redirectUri: 'https://r.io' }),
    (err) => {
      assert.ok(err instanceof MeliClientError);
      assert.equal(err.code, 'INVALID_CONFIG');
      assert.ok(err.message.includes('encryptionKey'));
      return true;
    },
  );
});

test('validateConfig lanza INVALID_CONFIG si encryptionKey tiene menos de 32 chars', () => {
  assert.throws(
    () => validateConfig({ clientId: 'id', clientSecret: 'sec', redirectUri: 'https://r.io', encryptionKey: 'short' }),
    MeliClientError,
  );
});

test('validateConfig acepta tokenStore personalizado sin encryptionKey', () => {
  const config = validateConfig({
    clientId: 'id',
    clientSecret: 'sec',
    redirectUri: 'https://r.io',
    tokenStore: { save: async () => {}, load: async () => null, clear: async () => {} },
  });
  assert.equal(config.clientId, 'id');
  assert.equal(config.tokenStore !== null, true);
});

test('validateConfig aplica valores por defecto correctos', () => {
  const config = validateConfig({
    clientId: 'id',
    clientSecret: 'sec',
    redirectUri: 'https://r.io',
    encryptionKey: 'a'.repeat(32),
  });
  assert.equal(config.baseUrl, 'https://api.mercadolibre.com');
  assert.equal(config.refreshBufferSeconds, 120);
  assert.equal(config.tokenFilePath, './meli-tokens.enc');
});

test('validateConfig usa baseUrl personalizada y recorta trailing slash', () => {
  const config = validateConfig({
    clientId: 'id',
    clientSecret: 'sec',
    redirectUri: 'https://r.io',
    encryptionKey: 'a'.repeat(32),
    baseUrl: 'https://custom.api.io/',
  });
  assert.equal(config.baseUrl, 'https://custom.api.io');
});

test('validateConfig usa refreshBufferSeconds personalizado', () => {
  const config = validateConfig({
    clientId: 'id',
    clientSecret: 'sec',
    redirectUri: 'https://r.io',
    encryptionKey: 'a'.repeat(32),
    refreshBufferSeconds: 60,
  });
  assert.equal(config.refreshBufferSeconds, 60);
});

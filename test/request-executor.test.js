'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const RequestExecutor = require('../src/application/http/request-executor');
const TokenManager = require('../src/application/auth/token-manager');
const OAuthTokens = require('../src/domain/auth/oauth-tokens');
const AuthError = require('../src/domain/errors/auth-error');
const HttpError = require('../src/domain/errors/http-error');

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeTokens(overrides = {}) {
  return new OAuthTokens({
    accessToken: 'access-v1',
    refreshToken: 'refresh-v1',
    expiresIn: 21600,
    issuedAt: Date.now(),
    ...overrides,
  });
}

function makeOAuth() {
  return {
    async exchange() { return makeTokens({ accessToken: 'access-new', refreshToken: 'refresh-new' }); },
    async refresh() { return makeTokens({ accessToken: 'access-refreshed', refreshToken: 'refresh-rotated' }); },
    getAuthorizationUrl() { return 'https://auth.example.com'; },
  };
}

function makeStore(tokens = null) {
  let stored = tokens;
  return {
    async save(t) { stored = t; },
    async load() { return stored; },
    async clear() { stored = null; },
  };
}

function makeTokenManager(tokens) {
  return new TokenManager({
    oauthAdapter: makeOAuth(),
    tokenStore: makeStore(tokens || makeTokens()),
    refreshBufferSeconds: 120,
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

test('execute envía Authorization header correcto', async () => {
  const tokenManager = makeTokenManager();
  let capturedHeaders;

  const httpClient = {
    async request({ headers }) {
      capturedHeaders = headers;
      return { status: 200, data: { ok: true }, headers: {} };
    },
  };

  const executor = new RequestExecutor({ tokenManager, httpClient });
  await executor.execute({ url: 'https://api.example.com/test', method: 'GET' });

  assert.equal(capturedHeaders.Authorization, 'Bearer access-v1');
});

test('execute retorna los datos de respuesta correctos', async () => {
  const tokenManager = makeTokenManager();
  const httpClient = {
    async request() {
      return { status: 200, data: { items: [1, 2, 3] }, headers: {} };
    },
  };

  const executor = new RequestExecutor({ tokenManager, httpClient });
  const result = await executor.execute({ url: 'https://api.example.com/items', method: 'GET' });

  assert.deepEqual(result.data, { items: [1, 2, 3] });
});

test('execute reintenta con token renovado en 401', async () => {
  const tokenManager = makeTokenManager();
  let callCount = 0;
  const seenTokens = [];

  const httpClient = {
    async request({ headers }) {
      callCount++;
      seenTokens.push(headers.Authorization);

      if (callCount === 1) {
        throw new HttpError('Unauthorized', 401);
      }
      return { status: 200, data: { ok: true }, headers: {} };
    },
  };

  const executor = new RequestExecutor({ tokenManager, httpClient });
  const result = await executor.execute({ url: 'https://api.example.com/test', method: 'GET' });

  assert.equal(callCount, 2, 'debe haber exactamente 2 llamadas HTTP');
  assert.equal(seenTokens[0], 'Bearer access-v1');
  assert.equal(seenTokens[1], 'Bearer access-refreshed'); // token rotado
  assert.equal(result.data.ok, true);
});

test('execute lanza AuthError si el retry también devuelve 401', async () => {
  const tokenManager = makeTokenManager();
  const httpClient = {
    async request() {
      throw new HttpError('Unauthorized', 401);
    },
  };

  const executor = new RequestExecutor({ tokenManager, httpClient });
  await assert.rejects(() => executor.execute({ url: 'https://api.example.com/test', method: 'GET' }), AuthError);
});

test('execute no reintenta en errores distintos de 401', async () => {
  const tokenManager = makeTokenManager();
  let callCount = 0;

  const httpClient = {
    async request() {
      callCount++;
      throw new HttpError('Bad Request', 400);
    },
  };

  const executor = new RequestExecutor({ tokenManager, httpClient });
  await assert.rejects(
    () => executor.execute({ url: 'https://api.example.com/test', method: 'GET' }),
    HttpError,
  );
  assert.equal(callCount, 1, 'no debe reintentar en 400');
});

test('execute no reintenta en errores de red', async () => {
  const tokenManager = makeTokenManager();
  let callCount = 0;

  const httpClient = {
    async request() {
      callCount++;
      throw new HttpError('ECONNREFUSED', 0);
    },
  };

  const executor = new RequestExecutor({ tokenManager, httpClient });
  await assert.rejects(
    () => executor.execute({ url: 'https://api.example.com/test', method: 'GET' }),
    HttpError,
  );
  assert.equal(callCount, 1);
});

test('constructor lanza TypeError si falta tokenManager', () => {
  assert.throws(
    () => new RequestExecutor({ httpClient: {} }),
    TypeError,
  );
});

test('constructor lanza TypeError si falta httpClient', () => {
  assert.throws(
    () => new RequestExecutor({ tokenManager: makeTokenManager() }),
    TypeError,
  );
});

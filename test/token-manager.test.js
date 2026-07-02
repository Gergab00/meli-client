'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const TokenManager = require('../src/application/auth/token-manager');
const OAuthTokens = require('../src/domain/auth/oauth-tokens');
const AuthError = require('../src/domain/errors/auth-error');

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

/** Build a mock token store. Starts with `initial` tokens (or empty). */
function makeStore(initial = null) {
  let stored = initial;
  return {
    saved: [],
    async save(tokens) { stored = tokens; this.saved.push(tokens); },
    async load() { return stored; },
    async clear() { stored = null; },
  };
}

/** Build a mock OAuth adapter. */
function makeOAuth({ exchangeResult, refreshResult } = {}) {
  return {
    exchangeCalls: 0,
    refreshCalls: 0,
    async exchange() {
      this.exchangeCalls++;
      if (exchangeResult instanceof Error) throw exchangeResult;
      return exchangeResult || makeTokens({ accessToken: 'access-exchanged', refreshToken: 'refresh-exchanged' });
    },
    async refresh() {
      this.refreshCalls++;
      if (refreshResult instanceof Error) throw refreshResult;
      return refreshResult || makeTokens({ accessToken: 'access-refreshed', refreshToken: 'refresh-rotated' });
    },
    getAuthorizationUrl() { return 'https://auth.example.com'; },
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

test('getValidToken lanza AuthError sin token ni AUTHORIZATION_CODE', async () => {
  const manager = new TokenManager({
    oauthAdapter: makeOAuth(),
    tokenStore: makeStore(null),
  });

  const prev = process.env.AUTHORIZATION_CODE;
  delete process.env.AUTHORIZATION_CODE;

  try {
    await assert.rejects(() => manager.getValidToken(), AuthError);
  } finally {
    if (prev !== undefined) process.env.AUTHORIZATION_CODE = prev;
  }
});

test('getValidToken hace bootstrap via AUTHORIZATION_CODE cuando no hay token', async () => {
  const oauth = makeOAuth();
  const store = makeStore(null);

  const manager = new TokenManager({ oauthAdapter: oauth, tokenStore: store });

  const prev = process.env.AUTHORIZATION_CODE;
  process.env.AUTHORIZATION_CODE = 'auth-code-123';

  try {
    const token = await manager.getValidToken();
    assert.equal(token, 'access-exchanged');
    assert.equal(oauth.exchangeCalls, 1);
    assert.equal(store.saved.length, 1);
  } finally {
    if (prev !== undefined) process.env.AUTHORIZATION_CODE = prev;
    else delete process.env.AUTHORIZATION_CODE;
  }
});

test('getValidToken retorna token vigente sin refrescar', async () => {
  const oauth = makeOAuth();
  const tokens = makeTokens({
    accessToken: 'access-valid',
    expiresIn: 21600,
    issuedAt: Date.now(), // far from expiry
  });
  const store = makeStore(tokens);

  const manager = new TokenManager({ oauthAdapter: oauth, tokenStore: store });
  const token = await manager.getValidToken();

  assert.equal(token, 'access-valid');
  assert.equal(oauth.refreshCalls, 0);
});

test('getValidToken refresca token cuando está cerca de expirar', async () => {
  const oauth = makeOAuth();
  // Issued 21600 - 60 seconds ago (well within the 120s buffer)
  const tokens = makeTokens({
    accessToken: 'access-old',
    expiresIn: 21600,
    issuedAt: Date.now() - (21600 - 60) * 1000,
  });
  const store = makeStore(tokens);

  const manager = new TokenManager({ oauthAdapter: oauth, tokenStore: store, refreshBufferSeconds: 120 });
  const token = await manager.getValidToken();

  assert.equal(token, 'access-refreshed');
  assert.equal(oauth.refreshCalls, 1);
  // New tokens must be persisted (rotation)
  assert.equal(store.saved.length, 1);
  assert.equal(store.saved[0].refreshToken, 'refresh-rotated');
});

test('getValidToken deduplica refresh concurrente (solo 1 llamada HTTP)', async () => {
  const oauth = makeOAuth();
  const tokens = makeTokens({
    expiresIn: 21600,
    issuedAt: Date.now() - (21600 - 60) * 1000, // near expiry
  });
  const store = makeStore(tokens);

  const manager = new TokenManager({ oauthAdapter: oauth, tokenStore: store, refreshBufferSeconds: 120 });

  // Fire 5 concurrent getValidToken calls
  const results = await Promise.all([
    manager.getValidToken(),
    manager.getValidToken(),
    manager.getValidToken(),
    manager.getValidToken(),
    manager.getValidToken(),
  ]);

  // All should resolve to the same refreshed token
  assert.equal(oauth.refreshCalls, 1, 'debe haber exactamente 1 llamada de refresh HTTP');
  for (const token of results) {
    assert.equal(token, 'access-refreshed');
  }
});

test('handleUnauthorized refresca y retorna nuevo access token', async () => {
  const oauth = makeOAuth();
  const store = makeStore(makeTokens());

  const manager = new TokenManager({ oauthAdapter: oauth, tokenStore: store });
  const newToken = await manager.handleUnauthorized('refresh-v1');

  assert.equal(newToken, 'access-refreshed');
  assert.equal(oauth.refreshCalls, 1);
});

test('handleUnauthorized lanza AuthError sin refreshToken', async () => {
  const manager = new TokenManager({
    oauthAdapter: makeOAuth(),
    tokenStore: makeStore(makeTokens()),
  });
  await assert.rejects(() => manager.handleUnauthorized(null), AuthError);
  await assert.rejects(() => manager.handleUnauthorized(''), AuthError);
});

test('constructor lanza TypeError si falta oauthAdapter', () => {
  assert.throws(
    () => new TokenManager({ tokenStore: makeStore() }),
    TypeError,
  );
});

test('constructor lanza TypeError si falta tokenStore', () => {
  assert.throws(
    () => new TokenManager({ oauthAdapter: makeOAuth() }),
    TypeError,
  );
});

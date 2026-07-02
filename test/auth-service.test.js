const test = require('node:test');
const assert = require('node:assert/strict');

const MercadoLibreAuthService = require('../src/auth/MercadoLibreAuthService');

test('authorize falla con mensaje claro si no hay token inicial ni AUTHORIZATION_CODE', async () => {
  const originalAuthorizationCode = process.env.AUTHORIZATION_CODE;
  delete process.env.AUTHORIZATION_CODE;

  const mercadoLibreAuthAPI = {
    getAuthorizationUrl: () => 'https://auth.example.com/authorize',
  };

  const tokenStore = {
    getTokenData: async () => false,
  };

  const authService = new MercadoLibreAuthService(mercadoLibreAuthAPI, tokenStore);

  await assert.rejects(
    () => authService.authorize(),
    (error) => {
      assert.match(error.message, /AUTHORIZATION_CODE/);
      assert.match(error.message, /https:\/\/auth.example.com\/authorize/);
      return true;
    }
  );

  if (originalAuthorizationCode !== undefined) {
    process.env.AUTHORIZATION_CODE = originalAuthorizationCode;
  }
});

test('authorize usa AUTHORIZATION_CODE para bootstrap inicial', async () => {
  const originalAuthorizationCode = process.env.AUTHORIZATION_CODE;
  process.env.AUTHORIZATION_CODE = 'bootstrap-code';

  const storedToken = {
    accessToken: 'new-access',
    refreshToken: 'new-refresh',
    expiresIn: Date.now() + 300000,
  };

  const mercadoLibreAuthAPI = {
    getAuthorizationUrl: () => 'unused-url',
    getAccessToken: async (code) => {
      assert.equal(code, 'bootstrap-code');
      return {
        access_token: 'new-access',
        refresh_token: 'new-refresh',
        expires_in: 300,
      };
    },
  };

  const tokenStore = {
    getTokenData: async () => false,
    storeToken: async (tokenData) => {
      assert.equal(tokenData.access_token, 'new-access');
      assert.equal(tokenData.refresh_token, 'new-refresh');
      return storedToken;
    },
  };

  const authService = new MercadoLibreAuthService(mercadoLibreAuthAPI, tokenStore);
  const result = await authService.authorize();

  assert.deepEqual(result, storedToken);

  if (originalAuthorizationCode === undefined) {
    delete process.env.AUTHORIZATION_CODE;
  } else {
    process.env.AUTHORIZATION_CODE = originalAuthorizationCode;
  }
});

test('authorize refresca token cuando expirado', async () => {
  const tokenStore = {
    getTokenData: async () => ({
      accessToken: 'old-access',
      refreshToken: 'old-refresh',
      expiresIn: Date.now() - 1000,
    }),
    isTokenExpired: () => true,
    storeToken: async (tokenData) => ({
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresIn: Date.now() + 500000,
    }),
  };

  const mercadoLibreAuthAPI = {
    refreshToken: async (refreshToken) => {
      assert.equal(refreshToken, 'old-refresh');
      return {
        access_token: 'new-access',
        refresh_token: 'new-refresh',
        expires_in: 500,
      };
    },
  };

  const authService = new MercadoLibreAuthService(mercadoLibreAuthAPI, tokenStore);
  const result = await authService.authorize();

  assert.equal(result.accessToken, 'new-access');
  assert.equal(result.refreshToken, 'new-refresh');
});

test('authorize retorna token vigente sin refrescar', async () => {
  const currentToken = {
    accessToken: 'active-access',
    refreshToken: 'active-refresh',
    expiresIn: Date.now() + 120000,
  };

  const tokenStore = {
    getTokenData: async () => currentToken,
    isTokenExpired: () => false,
  };

  const mercadoLibreAuthAPI = {};
  const authService = new MercadoLibreAuthService(mercadoLibreAuthAPI, tokenStore);

  const result = await authService.authorize();
  assert.deepEqual(result, currentToken);
});

const test = require('node:test');
const assert = require('node:assert/strict');

const axios = require('axios');
const MercadoLibreClient = require('../src/MercadoLibreClient');

function createClient() {
  const tokenModel = {
    findOneAndUpdate: async () => ({}),
    findOne: () => ({ lean: async () => null }),
  };

  return new MercadoLibreClient({
    appId: 'app-id',
    secretKey: 'secret-key',
    redirectUri: 'https://redirect.example.com',
    tokenModel,
  });
}

test('callAPI normaliza endpoint y reintenta una vez en 401', async () => {
  const originalGet = axios.get;

  const client = createClient();
  const providedTokens = ['token-v1', 'token-v2'];
  let tokenIndex = 0;
  client.getAccessToken = async () => providedTokens[tokenIndex++];

  let callCount = 0;
  axios.get = async (url, config) => {
    callCount += 1;

    if (callCount === 1) {
      const error = new Error('Unauthorized');
      error.response = { status: 401 };
      throw error;
    }

    return {
      data: {
        ok: true,
        url,
        authorization: config.headers.Authorization,
      },
    };
  };

  const result = await client.callAPI('/users/me', 'GET');

  assert.equal(callCount, 2);
  assert.equal(result.ok, true);
  assert.equal(result.url, 'https://api.mercadolibre.com/users/me');
  assert.equal(result.authorization, 'Bearer token-v2');

  axios.get = originalGet;
});

test('callAPI no reintenta en errores distintos de 401', async () => {
  const originalGet = axios.get;
  const originalError = console.error;

  const client = createClient();
  client.getAccessToken = async () => 'single-token';

  let callCount = 0;
  axios.get = async () => {
    callCount += 1;
    const error = new Error('Bad Request');
    error.response = { status: 400, data: { message: 'bad request' } };
    throw error;
  };

  console.error = () => {};

  await assert.rejects(() => client.callAPI('users/me', 'GET'));
  assert.equal(callCount, 1);

  axios.get = originalGet;
  console.error = originalError;
});

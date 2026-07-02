'use strict';

const { validateConfig } = require('../config/meli-api-client-config');
const DefaultOAuthAdapter = require('../adapters/oauth/default-oauth.adapter');
const AxiosHttpClientAdapter = require('../adapters/http/axios-http-client.adapter');
const ConsoleLoggerAdapter = require('../adapters/logger/console-logger.adapter');
const EncryptedFileTokenStoreAdapter = require('../adapters/token-store/encrypted-file-token-store.adapter');
const LegacyMigrator = require('../adapters/token-store/legacy-migrator');
const TokenManager = require('../application/auth/token-manager');
const RequestExecutor = require('../application/http/request-executor');

/**
 * MeliAPIClient — primary entry point for the meli-client library.
 *
 * Wires together the hexagonal architecture layers into a ready-to-use client.
 * By default uses AES-256-GCM encrypted file storage with atomic writes.
 *
 * @example
 * const { MeliAPIClient } = require('meli-client');
 *
 * const client = new MeliAPIClient({
 *   clientId:      process.env.MELI_CLIENT_ID,
 *   clientSecret:  process.env.MELI_CLIENT_SECRET,
 *   redirectUri:   process.env.MELI_REDIRECT_URI,
 *   encryptionKey: process.env.TOKEN_ENCRYPTION_KEY,   // ≥32 chars
 * });
 *
 * const data = await client.callAPI('users/me', 'GET');
 */
class MeliAPIClient {
  /**
   * @param {object} options
   * @param {string} options.clientId
   * @param {string} options.clientSecret
   * @param {string} options.redirectUri
   * @param {string} [options.baseUrl='https://api.mercadolibre.com']
   * @param {object} [options.tokenStore]           - Custom TokenStorePort; skip encryptionKey if provided
   * @param {string} [options.encryptionKey]         - Required when tokenStore is absent (≥32 chars)
   * @param {string} [options.tokenFilePath]         - Path for the encrypted file (default: ./meli-tokens.enc)
   * @param {number} [options.refreshBufferSeconds=120]
   * @param {object} [options.logger]                - LoggerPort implementation
   * @param {object} [options.httpClient]            - HttpClientPort implementation
   */
  constructor(options = {}) {
    const config = validateConfig(options);

    const logger = config.logger || new ConsoleLoggerAdapter();

    // Build the token store (custom or default encrypted-file)
    const tokenStore =
      config.tokenStore ||
      new EncryptedFileTokenStoreAdapter({
        filePath: config.tokenFilePath,
        encryptionKey: config.encryptionKey,
        logger,
      });

    const oauthAdapter = new DefaultOAuthAdapter({
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      redirectUri: config.redirectUri,
      logger,
    });

    const httpClient =
      config.httpClient ||
      new AxiosHttpClientAdapter({
        baseUrl: config.baseUrl,
      });

    this._tokenManager = new TokenManager({
      oauthAdapter,
      tokenStore,
      logger,
      refreshBufferSeconds: config.refreshBufferSeconds,
    });

    this._requestExecutor = new RequestExecutor({
      tokenManager: this._tokenManager,
      httpClient,
      logger,
    });

    this._config = config;
    this._logger = logger;

    // Attempt one-shot legacy migration (best-effort, non-blocking)
    // Only applies when using the default file store
    if (!config.tokenStore) {
      this._runLegacyMigration(tokenStore, logger).catch(() => {
        // Migration failures are non-fatal — the client continues normally
      });
    }
  }

  /**
   * Obtain a valid access token string.
   * Triggers proactive refresh if the stored token is near expiry.
   * @returns {Promise<string>}
   */
  async getAccessToken() {
    return this._tokenManager.getValidToken();
  }

  /**
   * Call a MercadoLibre API endpoint.
   * Automatically handles authentication and 401 recovery.
   *
   * @param {string} endpoint - Relative endpoint (e.g. 'users/me' or '/items/123')
   * @param {string} [method='GET']
   * @param {object} [data={}]   - Request body (for POST/PUT/PATCH)
   * @returns {Promise<object>}  - Parsed JSON response body
   */
  async callAPI(endpoint, method = 'GET', data = {}) {
    const normalizedEndpoint = String(endpoint || '').replace(/^\/+/, '');
    const url = `${this._config.baseUrl}/${normalizedEndpoint}`;
    const result = await this._requestExecutor.execute({ url, method, data });
    return result.data;
  }

  /**
   * Return the OAuth authorization URL to redirect users to.
   * @returns {string}
   */
  getAuthorizationUrl() {
    return this._tokenManager._oauthAdapter.getAuthorizationUrl();
  }

  // ---------------------------------------------------------------------------
  // Private
  // ---------------------------------------------------------------------------

  async _runLegacyMigration(tokenStore, logger) {
    // Look for legacy plaintext JSON files in common locations
    const fs = require('node:fs');
    const path = require('node:path');

    const candidateDirs = [
      path.join(__dirname, '..', 'auth'),   // src/auth/ (old TokenStore location)
      process.cwd(),
    ];

    const appId = this._config.clientId;
    const legacyFileNames = [`${appId}-token.json`, 'meli-token.json'];

    for (const dir of candidateDirs) {
      for (const fileName of legacyFileNames) {
        const legacyPath = path.join(dir, fileName);
        if (fs.existsSync(legacyPath)) {
          const migrator = new LegacyMigrator({
            legacyFilePath: legacyPath,
            tokenStore,
            logger,
          });
          await migrator.migrate();
          return; // Only migrate the first match found
        }
      }
    }
  }
}

module.exports = MeliAPIClient;

'use strict';

const AuthError = require('../../domain/errors/auth-error');

/**
 * Application service: TokenManager
 *
 * Responsible for:
 * - Loading stored tokens and returning a valid access token
 * - Proactively refreshing tokens approaching expiry (configurable buffer)
 * - Handling 401 responses by triggering a single refresh
 * - Deduplicating concurrent refresh calls (only one in-flight refresh at a time)
 * - Rotating the refresh token on every successful refresh (MercadoLibre pattern)
 */
class TokenManager {
  /**
   * @param {object} options
   * @param {object} options.oauthAdapter        - OAuthPort implementation
   * @param {object} options.tokenStore          - TokenStorePort implementation
   * @param {object} [options.logger]            - LoggerPort implementation
   * @param {number} [options.refreshBufferSeconds=120] - Proactive refresh buffer
   */
  constructor({ oauthAdapter, tokenStore, logger, refreshBufferSeconds = 120 } = {}) {
    if (!oauthAdapter) throw new TypeError('TokenManager: oauthAdapter es requerido');
    if (!tokenStore) throw new TypeError('TokenManager: tokenStore es requerido');

    this._oauthAdapter = oauthAdapter;
    this._tokenStore = tokenStore;
    this._logger = logger || null;
    this._refreshBufferSeconds = refreshBufferSeconds;

    /**
     * Deduplication promise. While a refresh is in flight, all concurrent
     * callers await the same promise instead of making multiple OAuth calls.
     * @type {Promise<OAuthTokens>|null}
     */
    this._refreshPromise = null;
  }

  /**
   * Returns a valid access token string.
   *
   * Flow:
   *   1. Load persisted tokens
   *   2. If none → attempt OAuth bootstrap via AUTHORIZATION_CODE env var
   *   3. If near expiry → refresh (deduplicated)
   *   4. Return access token
   *
   * @returns {Promise<string>}
   */
  async getValidToken() {
    let tokens = await this._tokenStore.load();

    if (!tokens) {
      const code = process.env.AUTHORIZATION_CODE;
      if (!code) {
        throw new AuthError(
          'No hay tokens almacenados. Proporciona AUTHORIZATION_CODE en el entorno para el bootstrap inicial.',
        );
      }
      tokens = await this._exchange(code);
    } else if (tokens.isExpiredOrNear(Date.now(), this._refreshBufferSeconds)) {
      tokens = await this._deduplicatedRefresh(tokens.refreshToken);
    }

    return tokens.accessToken;
  }

  /**
   * Called by RequestExecutor when a 401 is received mid-request.
   * Triggers a deduplicated refresh and returns the new access token.
   *
   * @param {string} currentRefreshToken - The refresh token currently persisted
   * @returns {Promise<string>} new access token
   */
  async handleUnauthorized(currentRefreshToken) {
    if (!currentRefreshToken) {
      throw new AuthError('No hay refresh token disponible para recuperarse del error 401');
    }
    const tokens = await this._deduplicatedRefresh(currentRefreshToken);
    return tokens.accessToken;
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  async _exchange(code) {
    this._logger?.info('[TokenManager] Intercambiando código de autorización por tokens');
    const tokens = await this._oauthAdapter.exchange(code);
    await this._tokenStore.save(tokens);
    return tokens;
  }

  /**
   * Ensure only one refresh HTTP call is in flight regardless of how many
   * concurrent callers request a refresh simultaneously.
   *
   * @param {string} refreshToken
   * @returns {Promise<OAuthTokens>}
   */
  _deduplicatedRefresh(refreshToken) {
    if (!this._refreshPromise) {
      this._refreshPromise = this._doRefresh(refreshToken).finally(() => {
        this._refreshPromise = null;
      });
    }
    return this._refreshPromise;
  }

  async _doRefresh(refreshToken) {
    this._logger?.info('[TokenManager] Refrescando token de acceso');
    try {
      const tokens = await this._oauthAdapter.refresh(refreshToken);
      await this._tokenStore.save(tokens);
      return tokens;
    } catch (err) {
      // Propagate — callers will surface this as AuthError
      this._logger?.warn('[TokenManager] Fallo al refrescar token: ' + err.message);
      throw err;
    }
  }
}

module.exports = TokenManager;

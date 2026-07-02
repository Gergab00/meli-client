'use strict';

const AuthError = require('../../domain/errors/auth-error');
const HttpError = require('../../domain/errors/http-error');

/**
 * Application service: RequestExecutor
 *
 * Executes authenticated HTTP requests with automatic 401 recovery:
 *   1. Obtain a valid access token from TokenManager
 *   2. Send the request with an Authorization header
 *   3. On 401: refresh the token once, then retry the request
 *   4. On second 401: throw AuthError (credentials are truly invalid)
 */
class RequestExecutor {
  /**
   * @param {object} options
   * @param {object} options.tokenManager - TokenManager instance
   * @param {object} options.httpClient   - HttpClientPort implementation
   * @param {object} [options.logger]     - LoggerPort implementation
   */
  constructor({ tokenManager, httpClient, logger } = {}) {
    if (!tokenManager) throw new TypeError('RequestExecutor: tokenManager es requerido');
    if (!httpClient) throw new TypeError('RequestExecutor: httpClient es requerido');

    this._tokenManager = tokenManager;
    this._httpClient = httpClient;
    this._logger = logger || null;
  }

  /**
   * Execute an authenticated HTTP request.
   *
   * @param {object} spec
   * @param {string} spec.url
   * @param {string} [spec.method='GET']
   * @param {object} [spec.data]
   * @returns {Promise<{ status: number, data: any, headers: object }>}
   * @throws {AuthError} if authentication cannot be recovered
   * @throws {HttpError} for other HTTP failures
   */
  async execute({ url, method = 'GET', data }) {
    const accessToken = await this._tokenManager.getValidToken();

    const headers = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    };

    let result;
    try {
      result = await this._httpClient.request({ url, method, headers, data });
      return result;
    } catch (err) {
      // Only intercept 401 — all other errors propagate immediately
      if (!(err instanceof HttpError) || err.status !== 401) {
        throw err;
      }
    }

    // — 401 path: refresh and retry exactly once —
    this._logger?.warn('[RequestExecutor] Recibido 401. Refrescando token y reintentando...');

    let newAccessToken;
    try {
      const storedTokens = await this._tokenManager._tokenStore.load();
      newAccessToken = await this._tokenManager.handleUnauthorized(storedTokens?.refreshToken);
    } catch {
      throw new AuthError('El token fue rechazado y no se pudo refrescar. Verifica tus credenciales.');
    }

    const retriedHeaders = { ...headers, Authorization: `Bearer ${newAccessToken}` };

    try {
      return await this._httpClient.request({ url, method, headers: retriedHeaders, data });
    } catch (retryErr) {
      if (retryErr instanceof HttpError && retryErr.status === 401) {
        throw new AuthError(
          'El servidor rechazó el token renovado (segunda 401). Las credenciales pueden haber sido revocadas.',
        );
      }
      throw retryErr;
    }
  }
}

module.exports = RequestExecutor;

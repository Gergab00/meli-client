'use strict';

const axios = require('axios');
const OAuthTokens = require('../../domain/auth/oauth-tokens');
const AuthError = require('../../domain/errors/auth-error');

const AUTHORIZATION_ENDPOINT = 'https://auth.mercadolibre.com.mx/authorization';
const TOKEN_ENDPOINT = 'https://api.mercadolibre.com/oauth/token';
const USER_DATA_ENDPOINT = 'https://api.mercadolibre.com/users/me';

/**
 * Default OAuth adapter for MercadoLibre.
 *
 * Wraps the MercadoLibre token exchange/refresh API.
 * SECURITY: never logs error.response?.data — it may contain secrets.
 *
 * @implements {OAuthPort}
 */
class DefaultOAuthAdapter {
  /**
   * @param {object} options
   * @param {string} options.clientId
   * @param {string} options.clientSecret
   * @param {string} options.redirectUri
   * @param {object} [options.logger] - LoggerPort-compatible instance
   */
  constructor({ clientId, clientSecret, redirectUri, logger } = {}) {
    if (!clientId) throw new TypeError('DefaultOAuthAdapter: clientId es requerido');
    if (!clientSecret) throw new TypeError('DefaultOAuthAdapter: clientSecret es requerido');
    if (!redirectUri) throw new TypeError('DefaultOAuthAdapter: redirectUri es requerido');

    this._clientId = clientId;
    this._clientSecret = clientSecret;
    this._redirectUri = redirectUri;
    this._logger = logger || null;
  }

  /**
   * Build the authorization URL to redirect the user to.
   * @returns {string}
   */
  getAuthorizationUrl() {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this._clientId,
      redirect_uri: this._redirectUri,
    });
    return `${AUTHORIZATION_ENDPOINT}?${params}`;
  }

  /**
   * Exchange an authorization code for tokens.
   * @param {string} code
   * @param {string} [codeVerifier] - PKCE code verifier
   * @returns {Promise<OAuthTokens>}
   */
  async exchange(code, codeVerifier) {
    const body = new URLSearchParams();
    body.append('grant_type', 'authorization_code');
    body.append('client_id', this._clientId);
    body.append('client_secret', this._clientSecret);
    body.append('code', code);
    body.append('redirect_uri', this._redirectUri);
    if (codeVerifier) {
      body.append('code_verifier', codeVerifier);
    }

    try {
      const response = await axios.post(TOKEN_ENDPOINT, body, { timeout: 10000 });
      return OAuthTokens.fromApiResponse(response.data);
    } catch (err) {
      // SECURITY: log only the HTTP status — never log error.response?.data
      this._logger?.warn(
        `[OAuth] Error al intercambiar código (HTTP ${err.response?.status ?? 'network'})`,
      );
      throw new AuthError('No se pudo obtener el token de acceso de MercadoLibre');
    }
  }

  /**
   * Refresh an existing token pair using the refresh token.
   * MercadoLibre rotates the refresh token on each successful refresh.
   * @param {string} refreshToken
   * @returns {Promise<OAuthTokens>}
   */
  async refresh(refreshToken) {
    const body = new URLSearchParams();
    body.append('grant_type', 'refresh_token');
    body.append('client_id', this._clientId);
    body.append('client_secret', this._clientSecret);
    body.append('refresh_token', refreshToken);

    try {
      const response = await axios.post(TOKEN_ENDPOINT, body, { timeout: 10000 });
      return OAuthTokens.fromApiResponse(response.data);
    } catch (err) {
      // SECURITY: log only the HTTP status
      this._logger?.warn(
        `[OAuth] Error al refrescar token (HTTP ${err.response?.status ?? 'network'})`,
      );
      throw new AuthError('No se pudo refrescar el token de acceso');
    }
  }

  /**
   * Retrieve authenticated user info from MercadoLibre.
   * @param {string} accessToken
   * @returns {Promise<object>}
   */
  async getUserData(accessToken) {
    try {
      const response = await axios.get(USER_DATA_ENDPOINT, {
        headers: { Authorization: `Bearer ${accessToken}` },
        timeout: 10000,
      });
      return response.data;
    } catch (err) {
      this._logger?.warn(
        `[OAuth] Error al obtener datos del usuario (HTTP ${err.response?.status ?? 'network'})`,
      );
      throw new AuthError('No se pudieron obtener los datos del usuario de MercadoLibre');
    }
  }
}

module.exports = DefaultOAuthAdapter;

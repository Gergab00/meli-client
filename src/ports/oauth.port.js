'use strict';

/**
 * Port: OAuthPort
 *
 * Contract for MercadoLibre OAuth operations.
 * All adapters must implement this interface.
 *
 * @interface
 */
class OAuthPort {
  /**
   * Exchange an authorization code for an OAuthTokens pair.
   * @param {string} code
   * @param {string} [codeVerifier] - PKCE code verifier
   * @returns {Promise<import('../domain/auth/oauth-tokens')>}
   */
  // eslint-disable-next-line no-unused-vars
  async exchange(code, codeVerifier) {
    throw new Error('OAuthPort.exchange() must be implemented');
  }

  /**
   * Refresh an existing token pair using the refresh token.
   * MUST return a full new OAuthTokens (access + refresh) — refresh token rotation.
   * @param {string} refreshToken
   * @returns {Promise<import('../domain/auth/oauth-tokens')>}
   */
  // eslint-disable-next-line no-unused-vars
  async refresh(refreshToken) {
    throw new Error('OAuthPort.refresh() must be implemented');
  }

  /**
   * Build the authorization URL to redirect the user to.
   * @returns {string}
   */
  getAuthorizationUrl() {
    throw new Error('OAuthPort.getAuthorizationUrl() must be implemented');
  }
}

module.exports = OAuthPort;

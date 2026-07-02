'use strict';

/**
 * Port: TokenStorePort
 *
 * Contract for persisting and recovering OAuth tokens.
 * All adapters must implement this interface.
 * Methods are async to support both sync (file) and async (DB) implementations.
 *
 * @interface
 */
class TokenStorePort {
  /**
   * Persist an OAuthTokens instance.
   * @param {import('../domain/auth/oauth-tokens')} tokens
   * @returns {Promise<void>}
   */
  // eslint-disable-next-line no-unused-vars
  async save(tokens) {
    throw new Error('TokenStorePort.save() must be implemented');
  }

  /**
   * Recover the stored OAuthTokens instance, or null if none exists.
   * @returns {Promise<import('../domain/auth/oauth-tokens')|null>}
   */
  async load() {
    throw new Error('TokenStorePort.load() must be implemented');
  }

  /**
   * Remove the stored token (e.g. on logout or revocation).
   * @returns {Promise<void>}
   */
  async clear() {
    throw new Error('TokenStorePort.clear() must be implemented');
  }
}

module.exports = TokenStorePort;

'use strict';

const MeliClientError = require('./meli-client-error');

/**
 * Thrown when authentication fails — bad credentials, token exchange failure,
 * refresh failure, or server-side 401 that couldn't be recovered.
 */
class AuthError extends MeliClientError {
  /**
   * @param {string} message
   * @param {object} [options]
   * @param {string} [options.code]
   * @param {Error}  [options.cause]
   */
  constructor(message, options = {}) {
    super(message, { code: 'AUTH_ERROR', ...options });
  }
}

module.exports = AuthError;

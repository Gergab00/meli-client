'use strict';

/**
 * Base error class for all meli-client errors.
 * Extends native Error with a stable `code` machine-readable identifier.
 */
class MeliClientError extends Error {
  /**
   * @param {string} message
   * @param {object} [options]
   * @param {string} [options.code]
   * @param {Error}  [options.cause]
   */
  constructor(message, options = {}) {
    super(message);
    this.name = this.constructor.name;
    this.code = options.code || 'MELI_CLIENT_ERROR';
    if (options.cause) {
      this.cause = options.cause;
    }
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

module.exports = MeliClientError;

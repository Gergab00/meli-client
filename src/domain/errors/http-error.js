'use strict';

const MeliClientError = require('./meli-client-error');

/**
 * Thrown when an HTTP request fails with a non-recoverable status code.
 */
class HttpError extends MeliClientError {
  /**
   * @param {string} message
   * @param {number} status  - HTTP status code (0 for network errors)
   * @param {object} [options]
   * @param {string} [options.code]
   * @param {Error}  [options.cause]
   */
  constructor(message, status, options = {}) {
    super(message, { code: 'HTTP_ERROR', ...options });
    this.status = status;
  }
}

module.exports = HttpError;

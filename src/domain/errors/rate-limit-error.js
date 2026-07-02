'use strict';

const HttpError = require('./http-error');

/**
 * Thrown when the API responds with 429 Too Many Requests.
 */
class RateLimitError extends HttpError {
  /**
   * @param {string} message
   * @param {number|null} retryAfterSeconds  - From Retry-After header, or null if absent
   * @param {object} [options]
   */
  constructor(message, retryAfterSeconds = null, options = {}) {
    super(message, 429, { code: 'RATE_LIMIT_ERROR', ...options });
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

module.exports = RateLimitError;

'use strict';

/**
 * Port: LoggerPort
 *
 * Contract for structured, sanitized logging.
 * Implementations MUST redact sensitive fields (access_token, refresh_token,
 * Authorization header, client_secret) before emitting any log.
 *
 * @interface
 */
class LoggerPort {
  /**
   * @param {string} message
   */
  // eslint-disable-next-line no-unused-vars
  info(message) {
    throw new Error('LoggerPort.info() must be implemented');
  }

  /**
   * @param {string} message
   */
  // eslint-disable-next-line no-unused-vars
  warn(message) {
    throw new Error('LoggerPort.warn() must be implemented');
  }

  /**
   * @param {string} message
   */
  // eslint-disable-next-line no-unused-vars
  error(message) {
    throw new Error('LoggerPort.error() must be implemented');
  }
}

module.exports = LoggerPort;

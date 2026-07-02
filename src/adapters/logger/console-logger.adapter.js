'use strict';

/**
 * Fields whose values must be redacted in log output.
 * Matches JSON key names as well as header names.
 */
const SENSITIVE_KEYS = new Set([
  'access_token',
  'refresh_token',
  'Authorization',
  'client_secret',
  'code',
  'password',
  'token',
]);

/**
 * Redact known sensitive field values in a stringified message.
 * This is a best-effort safeguard — structured logging with a serializer
 * (e.g. pino redact) is preferred for production systems.
 *
 * @param {string} message
 * @returns {string}
 */
function redactMessage(message) {
  if (typeof message !== 'string') return String(message);

  let result = message;
  for (const key of SENSITIVE_KEYS) {
    // Match JSON-serialized key: "key": "value"
    result = result.replace(
      new RegExp(`("${key}"\\s*:\\s*")[^"]*(")`,'gi'),
      `"${key}": "[REDACTED]"`,
    );
    // Match URL query param: key=value
    result = result.replace(
      new RegExp(`((?:^|[?&])${key}=)[^&]*((?:&|$))`, 'gi'),
      `$1[REDACTED]$2`,
    );
  }
  return result;
}

/**
 * Console-based logger adapter with sensitive field redaction.
 *
 * @implements {LoggerPort}
 */
class ConsoleLoggerAdapter {
  /**
   * @param {string} message
   */
  info(message) {
    console.info('[meli-client:INFO]', redactMessage(message));
  }

  /**
   * @param {string} message
   */
  warn(message) {
    console.warn('[meli-client:WARN]', redactMessage(message));
  }

  /**
   * @param {string} message
   */
  error(message) {
    console.error('[meli-client:ERROR]', redactMessage(message));
  }
}

module.exports = ConsoleLoggerAdapter;

'use strict';

const MeliClientError = require('../domain/errors/meli-client-error');

/**
 * Validate and normalize MeliAPIClient configuration.
 *
 * Required fields:
 *   - clientId, clientSecret, redirectUri
 *   - encryptionKey (≥32 chars) IF no custom tokenStore is provided
 *
 * @param {object} options
 * @returns {object} Validated config object
 * @throws {MeliClientError} with code INVALID_CONFIG on any validation failure
 */
function validateConfig(options = {}) {
  const requiredStrings = ['clientId', 'clientSecret', 'redirectUri'];

  for (const field of requiredStrings) {
    if (!options[field] || typeof options[field] !== 'string' || !options[field].trim()) {
      throw new MeliClientError(
        `MeliAPIClient: '${field}' es requerido y debe ser un string no vacío`,
        { code: 'INVALID_CONFIG' },
      );
    }
  }

  // encryptionKey is required when no custom tokenStore is provided
  if (!options.tokenStore) {
    if (!options.encryptionKey) {
      throw new MeliClientError(
        "MeliAPIClient: 'encryptionKey' es requerido cuando no se proporciona un 'tokenStore' personalizado. " +
          'Debe tener al menos 32 caracteres.',
        { code: 'INVALID_CONFIG' },
      );
    }

    const keyLen = Buffer.isBuffer(options.encryptionKey)
      ? options.encryptionKey.length
      : Buffer.from(options.encryptionKey, 'utf8').length;

    if (keyLen < 32) {
      throw new MeliClientError(
        "MeliAPIClient: 'encryptionKey' debe tener al menos 32 caracteres/bytes",
        { code: 'INVALID_CONFIG' },
      );
    }
  }

  return {
    clientId: options.clientId.trim(),
    clientSecret: options.clientSecret.trim(),
    redirectUri: options.redirectUri.trim(),
    baseUrl: (options.baseUrl || 'https://api.mercadolibre.com').replace(/\/+$/, ''),
    tokenStore: options.tokenStore || null,
    encryptionKey: options.encryptionKey || null,
    tokenFilePath: options.tokenFilePath || './meli-tokens.enc',
    refreshBufferSeconds:
      typeof options.refreshBufferSeconds === 'number' ? options.refreshBufferSeconds : 120,
    logger: options.logger || null,
    httpClient: options.httpClient || null,
  };
}

module.exports = { validateConfig };

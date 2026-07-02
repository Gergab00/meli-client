'use strict';

const crypto = require('node:crypto');
const OAuthTokens = require('../../domain/auth/oauth-tokens');
const AuthError = require('../../domain/errors/auth-error');

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 16;

/**
 * Optional MongoDB-backed encrypted token store adapter.
 *
 * Tokens are encrypted with AES-256-GCM before being written to the database.
 * Wire format in the document field: <iv_hex>:<ciphertext_hex>:<auth_tag_hex>
 *
 * This adapter is NEVER the default. Use EncryptedFileTokenStoreAdapter unless
 * you explicitly need shared/distributed token storage.
 *
 * @implements {TokenStorePort}
 */
class MongoEncryptedTokenStoreAdapter {
  /**
   * @param {object} options
   * @param {object}        options.tokenModel    - Mongoose model (must support findOneAndUpdate, findOne, deleteOne)
   * @param {string}        options.appId         - Used as the document identifier
   * @param {string|Buffer} options.encryptionKey - Must be at least 32 bytes/chars
   * @param {object}        [options.logger]
   */
  constructor({ tokenModel, appId, encryptionKey, logger } = {}) {
    if (!tokenModel) throw new TypeError('MongoEncryptedTokenStoreAdapter: tokenModel es requerido');
    if (!appId) throw new TypeError('MongoEncryptedTokenStoreAdapter: appId es requerido');
    if (!encryptionKey) throw new TypeError('MongoEncryptedTokenStoreAdapter: encryptionKey es requerido');

    const keyMaterial = Buffer.isBuffer(encryptionKey)
      ? encryptionKey
      : Buffer.from(encryptionKey, 'utf8');

    if (keyMaterial.length < 32) {
      throw new TypeError('MongoEncryptedTokenStoreAdapter: encryptionKey debe tener al menos 32 bytes');
    }

    this._key = crypto.createHash('sha256').update(keyMaterial).digest();
    this._tokenModel = tokenModel;
    this._appId = appId;
    this._logger = logger || null;
  }

  /**
   * Encrypt and persist tokens in MongoDB.
   * @param {OAuthTokens} tokens
   * @returns {Promise<void>}
   */
  async save(tokens) {
    const plaintext = JSON.stringify(tokens.toPlain());
    const iv = crypto.randomBytes(IV_BYTES);
    const cipher = crypto.createCipheriv(ALGORITHM, this._key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    const encryptedPayload = `${iv.toString('hex')}:${encrypted.toString('hex')}:${tag.toString('hex')}`;

    await this._tokenModel.findOneAndUpdate(
      { appId: this._appId },
      { appId: this._appId, encryptedPayload, updatedAt: new Date() },
      { upsert: true },
    );

    this._logger?.info('[MongoTokenStore] Tokens guardados de forma segura en MongoDB');
  }

  /**
   * Load and decrypt tokens from MongoDB.
   * @returns {Promise<OAuthTokens|null>}
   */
  async load() {
    const doc = await this._tokenModel.findOne({ appId: this._appId });
    if (!doc || !doc.encryptedPayload) return null;

    const segments = doc.encryptedPayload.split(':');
    if (segments.length !== 3) {
      throw new AuthError('Documento de tokens en MongoDB con formato inválido');
    }

    const [ivHex, encryptedHex, tagHex] = segments;

    try {
      const decipher = crypto.createDecipheriv(ALGORITHM, this._key, Buffer.from(ivHex, 'hex'));
      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));

      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(encryptedHex, 'hex')),
        decipher.final(),
      ]);

      return OAuthTokens.fromPlain(JSON.parse(decrypted.toString('utf8')));
    } catch (err) {
      throw new AuthError('No se pudo descifrar el token almacenado en MongoDB', { cause: err });
    }
  }

  /**
   * Remove the token document from MongoDB.
   * @returns {Promise<void>}
   */
  async clear() {
    await this._tokenModel.deleteOne({ appId: this._appId });
  }
}

module.exports = MongoEncryptedTokenStoreAdapter;

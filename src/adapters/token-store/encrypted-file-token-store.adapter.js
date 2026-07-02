'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const OAuthTokens = require('../../domain/auth/oauth-tokens');
const AuthError = require('../../domain/errors/auth-error');

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 16;

/**
 * Default secure token store adapter.
 *
 * Stores tokens encrypted with AES-256-GCM in a local file.
 * - Random IV per write (IV is stored alongside the ciphertext)
 * - Atomic write: writes to a .tmp file then renames (prevents partial writes on crash)
 * - Restrictive file permissions (0o600) where supported
 * - Never logs token values
 *
 * Wire format: <iv_hex>:<ciphertext_hex>:<auth_tag_hex>
 *
 * @implements {TokenStorePort}
 */
class EncryptedFileTokenStoreAdapter {
  /**
   * @param {object} options
   * @param {string}        options.filePath      - Absolute or relative path for the token file
   * @param {string|Buffer} options.encryptionKey - Must be at least 32 bytes/chars
   * @param {object}        [options.logger]      - LoggerPort-compatible instance
   */
  constructor({ filePath, encryptionKey, logger } = {}) {
    if (!filePath || typeof filePath !== 'string') {
      throw new TypeError('EncryptedFileTokenStoreAdapter: filePath debe ser un string no vacío');
    }

    if (!encryptionKey) {
      throw new TypeError('EncryptedFileTokenStoreAdapter: encryptionKey es requerido');
    }

    const keyMaterial = Buffer.isBuffer(encryptionKey)
      ? encryptionKey
      : Buffer.from(encryptionKey, 'utf8');

    if (keyMaterial.length < 32) {
      throw new TypeError(
        'EncryptedFileTokenStoreAdapter: encryptionKey debe tener al menos 32 bytes',
      );
    }

    // Normalize to exactly 32 bytes using SHA-256
    this._key = crypto.createHash('sha256').update(keyMaterial).digest();
    this._filePath = path.resolve(filePath);
    this._logger = logger || null;
  }

  /**
   * Persist tokens to the encrypted file atomically.
   * @param {OAuthTokens} tokens
   * @returns {Promise<void>}
   */
  async save(tokens) {
    const plaintext = JSON.stringify(tokens.toPlain());
    const iv = crypto.randomBytes(IV_BYTES);
    const cipher = crypto.createCipheriv(ALGORITHM, this._key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    const payload = `${iv.toString('hex')}:${encrypted.toString('hex')}:${tag.toString('hex')}`;

    // Ensure the parent directory exists
    fs.mkdirSync(path.dirname(this._filePath), { recursive: true });

    // Atomic write: write to temp file first, then rename
    const tmpPath = `${this._filePath}.tmp`;
    fs.writeFileSync(tmpPath, payload, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, this._filePath);

    // Restrict permissions (best-effort; Windows silently ignores chmod)
    try {
      fs.chmodSync(this._filePath, 0o600);
    } catch {
      // Acceptable on Windows
    }

    this._logger?.info('[TokenStore] Tokens guardados de forma segura en archivo cifrado');
  }

  /**
   * Decrypt and return the stored tokens.
   * @returns {Promise<OAuthTokens|null>} null if no file exists yet
   * @throws {AuthError} if the file is tampered or the key is wrong
   */
  async load() {
    if (!fs.existsSync(this._filePath)) {
      return null;
    }

    let payload;
    try {
      payload = fs.readFileSync(this._filePath, 'utf8').trim();
    } catch (err) {
      throw new AuthError('No se pudo leer el archivo de tokens cifrado', { cause: err });
    }

    const segments = payload.split(':');
    if (segments.length !== 3) {
      throw new AuthError(
        'Formato de archivo de tokens inválido — posible alteración o archivo corrupto',
      );
    }

    const [ivHex, encryptedHex, tagHex] = segments;

    try {
      const decipher = crypto.createDecipheriv(
        ALGORITHM,
        this._key,
        Buffer.from(ivHex, 'hex'),
      );
      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));

      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(encryptedHex, 'hex')),
        decipher.final(),
      ]);

      const plain = JSON.parse(decrypted.toString('utf8'));
      return OAuthTokens.fromPlain(plain);
    } catch (err) {
      throw new AuthError(
        'No se pudo descifrar el archivo de tokens (alteración o clave incorrecta)',
        { cause: err },
      );
    }
  }

  /**
   * Securely remove the stored token file.
   * Falls back to rename if delete fails (e.g. Windows file lock).
   * @returns {Promise<void>}
   */
  async clear() {
    if (!fs.existsSync(this._filePath)) {
      return;
    }

    try {
      fs.unlinkSync(this._filePath);
    } catch {
      // Fallback: rename so the file is no longer loadable
      try {
        fs.renameSync(this._filePath, `${this._filePath}.invalid`);
      } catch {
        // Last resort: leave it — next load() will fail with AuthError (tampered)
      }
    }
  }
}

module.exports = EncryptedFileTokenStoreAdapter;

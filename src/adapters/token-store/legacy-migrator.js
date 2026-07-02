'use strict';

const fs = require('node:fs');
const OAuthTokens = require('../../domain/auth/oauth-tokens');

/**
 * One-shot migrator that converts a legacy plaintext JSON token file
 * to the new encrypted file store format.
 *
 * Migration steps:
 *   1. Detect the legacy JSON file
 *   2. Parse and validate minimum required fields
 *   3. Save through the new EncryptedFileTokenStoreAdapter
 *   4. Delete (or rename) the legacy file so it can't be reused
 */
class LegacyMigrator {
  /**
   * @param {object} options
   * @param {string} options.legacyFilePath  - Absolute path to the legacy JSON file
   * @param {object} options.tokenStore      - EncryptedFileTokenStoreAdapter instance
   * @param {object} [options.logger]        - LoggerPort-compatible instance
   */
  constructor({ legacyFilePath, tokenStore, logger } = {}) {
    if (!legacyFilePath) throw new TypeError('LegacyMigrator: legacyFilePath es requerido');
    if (!tokenStore) throw new TypeError('LegacyMigrator: tokenStore es requerido');

    this._legacyFilePath = legacyFilePath;
    this._tokenStore = tokenStore;
    this._logger = logger || null;
  }

  /**
   * Run the migration if a legacy file is present.
   * @returns {Promise<boolean>} true if migration occurred
   */
  async migrate() {
    if (!fs.existsSync(this._legacyFilePath)) {
      return false;
    }

    this._logger?.info('[LegacyMigrator] Detectado archivo de tokens legacy. Iniciando migración...');

    let legacyData;
    try {
      const raw = fs.readFileSync(this._legacyFilePath, 'utf8');
      legacyData = JSON.parse(raw);
    } catch {
      this._logger?.warn('[LegacyMigrator] No se pudo leer o parsear el archivo legacy. Migración omitida.');
      return false;
    }

    // Minimum fields needed to build an OAuthTokens
    if (!legacyData.accessToken || !legacyData.refreshToken) {
      this._logger?.warn('[LegacyMigrator] Archivo legacy sin tokens válidos. Migración omitida.');
      return false;
    }

    let tokens;
    try {
      tokens = new OAuthTokens({
        accessToken: legacyData.accessToken,
        refreshToken: legacyData.refreshToken,
        expiresIn: typeof legacyData.expiresIn === 'number' ? legacyData.expiresIn : 21600,
        issuedAt: typeof legacyData.issuedAt === 'number' ? legacyData.issuedAt : Date.now(),
        userId: legacyData.userId,
        tokenType: legacyData.tokenType || 'bearer',
      });

      await this._tokenStore.save(tokens);
    } catch (err) {
      this._logger?.warn('[LegacyMigrator] Error al guardar tokens migrados: ' + err.message);
      return false;
    }

    this._deleteLegacyFile();
    this._logger?.info('[LegacyMigrator] Migración completada. Tokens ahora en almacenamiento cifrado.');
    return true;
  }

  /**
   * Delete the legacy file.
   * Falls back to rename (.legacy.invalid) on Windows file-lock errors.
   */
  _deleteLegacyFile() {
    try {
      fs.unlinkSync(this._legacyFilePath);
    } catch {
      try {
        fs.renameSync(this._legacyFilePath, `${this._legacyFilePath}.legacy.invalid`);
      } catch {
        // If even rename fails, leave in place — it will simply be re-detected
        // on next startup. The encrypted store already has the tokens.
      }
    }
  }
}

module.exports = LegacyMigrator;

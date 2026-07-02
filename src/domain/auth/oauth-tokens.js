'use strict';

/**
 * Value object that represents an immutable OAuth token pair.
 * All fields are validated at construction time.
 */
class OAuthTokens {
  /**
   * @param {object} params
   * @param {string} params.accessToken
   * @param {string} params.refreshToken
   * @param {number} params.expiresIn  - seconds until expiry from issuedAt
   * @param {number} params.issuedAt   - Unix timestamp in ms when the token was issued
   * @param {string} [params.userId]
   * @param {string} [params.tokenType]
   */
  constructor({ accessToken, refreshToken, expiresIn, issuedAt, userId, tokenType = 'bearer' }) {
    if (!accessToken || typeof accessToken !== 'string') {
      throw new TypeError('OAuthTokens: accessToken debe ser un string no vacío');
    }
    if (!refreshToken || typeof refreshToken !== 'string') {
      throw new TypeError('OAuthTokens: refreshToken debe ser un string no vacío');
    }
    if (typeof expiresIn !== 'number' || expiresIn <= 0) {
      throw new TypeError('OAuthTokens: expiresIn debe ser un número positivo');
    }
    if (typeof issuedAt !== 'number') {
      throw new TypeError('OAuthTokens: issuedAt debe ser un número (timestamp Unix en ms)');
    }

    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    this.expiresIn = expiresIn;
    this.issuedAt = issuedAt;
    this.userId = userId || null;
    this.tokenType = tokenType || 'bearer';
  }

  /** Expiry timestamp in ms */
  get expiresAt() {
    return this.issuedAt + this.expiresIn * 1000;
  }

  /**
   * Returns true if the token expires within `bufferSeconds` from `nowMs`.
   * @param {number} nowMs - Current time in ms (e.g. Date.now())
   * @param {number} [bufferSeconds=120]
   * @returns {boolean}
   */
  isExpiredOrNear(nowMs, bufferSeconds = 120) {
    return nowMs >= this.expiresAt - bufferSeconds * 1000;
  }

  /**
   * Serialize to a plain object for storage.
   * @returns {object}
   */
  toPlain() {
    return {
      accessToken: this.accessToken,
      refreshToken: this.refreshToken,
      expiresIn: this.expiresIn,
      issuedAt: this.issuedAt,
      userId: this.userId,
      tokenType: this.tokenType,
    };
  }

  /**
   * Reconstruct from a persisted plain object.
   * @param {object} plain
   * @returns {OAuthTokens}
   */
  static fromPlain(plain) {
    return new OAuthTokens({
      accessToken: plain.accessToken,
      refreshToken: plain.refreshToken,
      expiresIn: plain.expiresIn,
      issuedAt: plain.issuedAt,
      userId: plain.userId,
      tokenType: plain.tokenType,
    });
  }

  /**
   * Build from a raw MercadoLibre API response (snake_case fields).
   * @param {object} apiResponse
   * @param {number} [nowMs] - Override for the current time (useful in tests)
   * @returns {OAuthTokens}
   */
  static fromApiResponse(apiResponse, nowMs = Date.now()) {
    return new OAuthTokens({
      accessToken: apiResponse.access_token,
      refreshToken: apiResponse.refresh_token,
      expiresIn: apiResponse.expires_in,
      issuedAt: nowMs,
      userId: apiResponse.user_id != null ? String(apiResponse.user_id) : undefined,
      tokenType: apiResponse.token_type || 'bearer',
    });
  }
}

module.exports = OAuthTokens;

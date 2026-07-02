'use strict';

const axios = require('axios');
const HttpError = require('../../domain/errors/http-error');
const RateLimitError = require('../../domain/errors/rate-limit-error');

/**
 * HTTP client adapter backed by axios.
 *
 * @implements {HttpClientPort}
 */
class AxiosHttpClientAdapter {
  /**
   * @param {object} [options]
   * @param {string} [options.baseUrl] - Prepended to relative URLs
   * @param {number} [options.timeout=30000] - Request timeout in ms
   */
  constructor({ baseUrl = '', timeout = 30000 } = {}) {
    this._baseUrl = baseUrl;
    this._timeout = timeout;
  }

  /**
   * Execute an HTTP request.
   * @param {object} spec
   * @param {string} spec.url
   * @param {string} spec.method
   * @param {object} [spec.headers]
   * @param {object} [spec.data]
   * @returns {Promise<{ status: number, data: any, headers: object }>}
   */
  async request({ url, method, headers, data }) {
    const fullUrl = /^https?:\/\//i.test(url)
      ? url
      : `${this._baseUrl}/${url.replace(/^\/+/, '')}`;

    try {
      const response = await axios.request({
        url: fullUrl,
        method: (method || 'GET').toUpperCase(),
        headers,
        data,
        timeout: this._timeout,
      });

      return {
        status: response.status,
        data: response.data,
        headers: response.headers,
      };
    } catch (err) {
      if (!err.response) {
        // Network error or timeout
        throw new HttpError(err.message || 'Error de red o timeout', 0, { cause: err });
      }

      const status = err.response.status;

      if (status === 429) {
        const retryAfterRaw = err.response.headers?.['retry-after'];
        const retryAfter = retryAfterRaw ? parseInt(retryAfterRaw, 10) || null : null;
        throw new RateLimitError('Límite de solicitudes excedido', retryAfter);
      }

      throw new HttpError(`Error HTTP ${status}`, status, { cause: err });
    }
  }
}

module.exports = AxiosHttpClientAdapter;

'use strict';

/**
 * Port: HttpClientPort
 *
 * Contract for making HTTP requests.
 * Isolates the application from the specific HTTP library (axios, fetch, etc.).
 *
 * @interface
 */
class HttpClientPort {
  /**
   * Execute an HTTP request.
   * @param {object} spec
   * @param {string} spec.url     - Full URL
   * @param {string} spec.method  - HTTP method (GET, POST, PUT, DELETE, PATCH)
   * @param {object} [spec.headers]
   * @param {object} [spec.data]  - Request body (for POST/PUT/PATCH)
   * @returns {Promise<{ status: number, data: any, headers: object }>}
   * @throws {import('../domain/errors/http-error')} on non-2xx responses
   * @throws {import('../domain/errors/rate-limit-error')} on 429
   */
  // eslint-disable-next-line no-unused-vars
  async request(spec) {
    throw new Error('HttpClientPort.request() must be implemented');
  }
}

module.exports = HttpClientPort;

// src/MercadoLibreClient.js
//
// Backward-compatibility facade.
//
// NEW USAGE (recommended):
//   Use MeliAPIClient from './facade/meli-api-client' directly.
//
// LEGACY USAGE (deprecated):
//   Pass a Mongoose tokenModel in the constructor options.
//   A deprecation warning is emitted and the old code path is used.
//
// BRIDGED USAGE:
//   Pass encryptionKey (without tokenModel) to delegate to MeliAPIClient.

'use strict';

const axios = require('axios');
const MercadoLibreAuthAPI = require('./auth/MercadoLibreAuthAPI');
const TokenStore = require('./auth/TokenStore');
const MercadoLibreAuthService = require('./auth/MercadoLibreAuthService');
const Token = require('./models/Token');

class MercadoLibreClient {
    /**
     * @param {object} [options]
     * @param {string} [options.appId]       - App ID (falls back to APP_ID env var)
     * @param {string} [options.secretKey]   - Secret key (falls back to SECRET_KEY env var)
     * @param {string} [options.redirectUri] - Redirect URI (falls back to REDIRECT_URI env var)
     * @param {object} [options.tokenModel]  - Mongoose model — DEPRECATED, triggers legacy path
     * @param {object} [options.mongoose]    - Mongoose instance — DEPRECATED, triggers legacy path
     * @param {string} [options.encryptionKey] - Encryption key (≥32 chars); enables new secure path
     */
    constructor(options = {}) {
        const {
            appId = process.env.APP_ID,
            secretKey = process.env.SECRET_KEY,
            redirectUri = process.env.REDIRECT_URI,
            encryptionKey = process.env.TOKEN_ENCRYPTION_KEY,
        } = options;

        const resolvedTokenModel =
            options.tokenModel || (options.mongoose ? Token(options.mongoose) : null);

        if (resolvedTokenModel) {
            // ── LEGACY PATH (Mongoose tokenModel provided) ──────────────────────
            console.warn(
                '[MercadoLibreClient] DEPRECADO: El uso de tokenModel/mongoose está obsoleto. ' +
                'Migra a MeliAPIClient con EncryptedFileTokenStoreAdapter.',
            );
            const mercadoLibreAuthAPI = new MercadoLibreAuthAPI(appId, secretKey, redirectUri);
            const tokenStore = new TokenStore(resolvedTokenModel, appId);
            this.authService = new MercadoLibreAuthService(mercadoLibreAuthAPI, tokenStore);
            this._legacyMode = true;
        } else if (encryptionKey) {
            // ── NEW PATH: delegate to MeliAPIClient ──────────────────────────────
            const MeliAPIClient = require('./facade/meli-api-client');
            this._client = new MeliAPIClient({
                clientId: appId,
                clientSecret: secretKey,
                redirectUri,
                encryptionKey,
                ...options,
            });
            this._legacyMode = false;
        } else {
            throw new Error(
                'MercadoLibreClient: proporciona encryptionKey para el almacenamiento seguro por defecto, ' +
                'o tokenModel para el modo legacy (obsoleto).',
            );
        }
    }

    /**
     * Obtiene el token de acceso válido.
     * @returns {Promise<string>}
     */
    async getAccessToken() {
        if (!this._legacyMode) {
            return this._client.getAccessToken();
        }
        const tokenData = await this.authService.authorize();
        if (!tokenData) {
            throw new Error('Token no disponible.');
        }
        return tokenData.accessToken;
    }

    /**
     * Realiza una llamada a la API de MercadoLibre.
     * @param {string} endpoint
     * @param {string} method
     * @param {object} [data={}]
     * @returns {Promise<object>}
     */
    async callAPI(endpoint, method, data = {}) {
        if (!this._legacyMode) {
            return this._client.callAPI(endpoint, method, data);
        }

        try {
            const accessToken = await this.getAccessToken();
            const normalizedEndpoint = String(endpoint || '').replace(/^\/+/, '');
            const url = `https://api.mercadolibre.com/${normalizedEndpoint}`;
            const headers = {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            };

            return await this.executeRequest(url, method, headers, data);
        } catch (error) {
            // SECURITY: log only the error message — not error.response?.data which may contain tokens
            console.error('Error al llamar a la API de MercadoLibre:', error.message);
            throw error;
        }
    }

    /**
     * Execute a request with automatic 401 retry.
     * Kept public for backward compatibility.
     */
    async executeRequest(url, method, headers, data) {
        if (!this._legacyMode) {
            const result = await this._client._requestExecutor.execute({ url, method, data });
            return result.data;
        }

        try {
            return await this.performRequest(url, method, headers, data);
        } catch (error) {
            if (error.response?.status !== 401) {
                throw error;
            }

            const accessToken = await this.getAccessToken();
            const retriedHeaders = {
                ...headers,
                Authorization: `Bearer ${accessToken}`,
            };

            return await this.performRequest(url, method, retriedHeaders, data);
        }
    }

    /**
     * Dispatch the HTTP call via axios.
     * Kept public for backward compatibility.
     */
    async performRequest(url, method, headers, data) {
        let response;
        switch (method.toUpperCase()) {
            case 'GET':
                response = await axios.get(url, { headers });
                break;
            case 'POST':
                response = await axios.post(url, data, { headers });
                break;
            case 'PUT':
                response = await axios.put(url, data, { headers });
                break;
            case 'DELETE':
                response = await axios.delete(url, { headers });
                break;
            case 'PATCH':
                response = await axios.patch(url, data, { headers });
                break;
            default:
                throw new Error(`Método HTTP no soportado: ${method}`);
        }

        return response.data;
    }
}

module.exports = MercadoLibreClient;


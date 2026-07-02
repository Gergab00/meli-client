# meli-client

[![Repositorio en GitHub](https://img.shields.io/badge/GitHub-Gergab00%2Fmeli--client-blue?logo=github)](https://github.com/Gergab00/meli-client)

<span style="color:red"><b>EL PRESENTE PAQUETE SE ENCUENTRA EN DESARROLLO. CUALQUIER DUDA O COMENTARIO SE AGRADECE AL CORREO [gergab00@hotmail.com](mailto:gergab00@hotmail.com) o [gergab00@gmail.com](mailto:gergab00@gmail.com)</b></span>

`meli-client` es un paquete de Node.js que proporciona un cliente para interactuar con la API de MercadoLibre. Maneja la autenticación, el almacenamiento de tokens cifrado y facilita las solicitudes a la API de MercadoLibre de manera sencilla y segura.

## Características

- **Almacenamiento cifrado por defecto**: Tokens guardados con AES-256-GCM en archivo local. Sin base de datos requerida.
- **Escritura atómica**: Las escrituras de tokens nunca dejan archivos parciales ante fallos.
- **Refresh token rotation**: Cada refresh persiste el par completo nuevo.
- **Concurrencia segura**: Múltiples solicitudes simultáneas disparan solo 1 llamada OAuth de refresh.
- **Recuperación de 401**: Reintento automático con token renovado exactamente una vez.
- **Cero fugas en logs**: Los valores de tokens nunca aparecen en salidas de error.
- **Arquitectura hexagonal**: Ports & Adapters — fácil de extender con stores/HTTP/loggers personalizados.
- **MongoDB opcional**: Disponible como adapter, nunca como ruta por defecto.

## Requisitos

- Node.js 18 o superior
- MongoDB (solo si usas `MongoEncryptedTokenStoreAdapter` — opcional)

## Instalación

```bash
npm install meli-client
```

## Pruebas

```bash
npm test
```

## Uso Recomendado — `MeliAPIClient`

### 1. Configuración del archivo `.env`

```ini
MELI_CLIENT_ID=tu_app_id_de_mercadolibre
MELI_CLIENT_SECRET=tu_secret_key_de_mercadolibre
MELI_REDIRECT_URI=tu_redirect_uri_configurada_en_mercadolibre
TOKEN_ENCRYPTION_KEY=una_clave_de_al_menos_32_caracteres_aqui
AUTHORIZATION_CODE=codigo_inicial_de_oauth   # Solo para el primer bootstrap
```

> **Seguridad**: `TOKEN_ENCRYPTION_KEY` debe tener al menos 32 caracteres y mantenerse fuera del repositorio. Agrégala a `.gitignore` junto con `.env`.

### 2. Instanciar el cliente

```javascript
const { MeliAPIClient } = require('meli-client');
require('dotenv').config();

const client = new MeliAPIClient({
  clientId:      process.env.MELI_CLIENT_ID,
  clientSecret:  process.env.MELI_CLIENT_SECRET,
  redirectUri:   process.env.MELI_REDIRECT_URI,
  encryptionKey: process.env.TOKEN_ENCRYPTION_KEY,  // ≥32 caracteres
  // Opcionales:
  // tokenFilePath: './tokens/meli.enc',         // ruta del archivo cifrado
  // refreshBufferSeconds: 120,                  // margen proactivo de refresh
});
```

El constructor **falla inmediatamente** (`INVALID_CONFIG`) si falta algún campo requerido, evitando errores silenciosos en runtime.

### 3. Realizar solicitudes a la API

```javascript
// GET
const userData = await client.callAPI('users/me', 'GET');

// POST
const item = await client.callAPI('items', 'POST', { title: 'Mi producto', price: 100 });

// Obtener el access token directamente
const accessToken = await client.getAccessToken();
```

### 4. Opción avanzada: Usar MongoDB como store

Solo si necesitas almacenamiento compartido o distribuido:

```javascript
const { MeliAPIClient, MongoEncryptedTokenStoreAdapter } = require('meli-client');
const mongoose = require('mongoose');
const TokenModel = require('./models/Token'); // tu modelo Mongoose

const tokenStore = new MongoEncryptedTokenStoreAdapter({
  tokenModel:    TokenModel(mongoose),
  appId:         process.env.MELI_CLIENT_ID,
  encryptionKey: process.env.TOKEN_ENCRYPTION_KEY,
});

const client = new MeliAPIClient({
  clientId:     process.env.MELI_CLIENT_ID,
  clientSecret: process.env.MELI_CLIENT_SECRET,
  redirectUri:  process.env.MELI_REDIRECT_URI,
  tokenStore,  // custom store — encryptionKey no requerida al pasar tokenStore
});
```

### 5. Logger y HTTP client personalizados

```javascript
const client = new MeliAPIClient({
  clientId:     '...',
  clientSecret: '...',
  redirectUri:  '...',
  encryptionKey: '...',
  logger: {
    info: (msg) => myLogger.info(msg),
    warn: (msg) => myLogger.warn(msg),
    error: (msg) => myLogger.error(msg),
  },
});
```

## Opciones de configuración de `MeliAPIClient`

| Opción | Tipo | Requerido | Descripción |
|--------|------|-----------|-------------|
| `clientId` | `string` | Sí | App ID de MercadoLibre |
| `clientSecret` | `string` | Sí | Secret key de MercadoLibre |
| `redirectUri` | `string` | Sí | Redirect URI registrada en la app |
| `encryptionKey` | `string` | Si no hay `tokenStore` | Clave de cifrado (≥32 caracteres) |
| `tokenStore` | `object` | No | Implementación de `TokenStorePort` (ej. MongoDB) |
| `baseUrl` | `string` | No | Base URL de la API (default: `https://api.mercadolibre.com`) |
| `tokenFilePath` | `string` | No | Ruta del archivo de tokens (default: `./meli-tokens.enc`) |
| `refreshBufferSeconds` | `number` | No | Margen proactivo de refresh en segundos (default: `120`) |
| `logger` | `object` | No | Logger con métodos `info`, `warn`, `error` |
| `httpClient` | `object` | No | Cliente HTTP personalizado que impl. `HttpClientPort` |

## Flujo OAuth (primer uso)

1. El usuario accede a la URL de autorización: `client.getAuthorizationUrl()`
2. MercadoLibre redirige a `redirectUri` con `?code=AUTHORIZATION_CODE`
3. Configura `AUTHORIZATION_CODE` en el entorno o pásalo directamente
4. En el primer `callAPI()` o `getAccessToken()`, el cliente intercambia el código por tokens
5. Los tokens se cifran y persisten automáticamente
6. En el siguiente arranque, el cliente carga y renueva los tokens silenciosamente

## Migración desde la versión legacy

Si usabas `MercadoLibreClient` con `mongoose`/`tokenModel`:

### Opción A: Migrar a `MeliAPIClient` (recomendado)

```javascript
// Antes (obsoleto)
const client = new MercadoLibreClient({ appId, secretKey, redirectUri, mongoose });

// Ahora
const { MeliAPIClient } = require('meli-client');
const client = new MeliAPIClient({
  clientId: appId,
  clientSecret: secretKey,
  redirectUri,
  encryptionKey: process.env.TOKEN_ENCRYPTION_KEY,
});
```

### Opción B: Modo de compatibilidad (temporal)

`MercadoLibreClient` sigue aceptando las opciones antiguas con una advertencia de deprecación:

```javascript
// Sigue funcionando pero emite advertencia en consola
const client = new MercadoLibreClient({
  appId, secretKey, redirectUri,
  tokenModel: myMongoModel,  // deprecado
});
```

### Migración automática de tokens

Si tienes un archivo JSON legacy (`{appId}-token.json`), `MeliAPIClient` lo detecta en el primer arranque, cifra los tokens y elimina el archivo original automáticamente.

## Variables de entorno

| Variable | Descripción |
|----------|-------------|
| `MELI_CLIENT_ID` (o `APP_ID`) | App ID de MercadoLibre |
| `MELI_CLIENT_SECRET` (o `SECRET_KEY`) | Secret key |
| `MELI_REDIRECT_URI` (o `REDIRECT_URI`) | Redirect URI |
| `TOKEN_ENCRYPTION_KEY` | Clave de cifrado ≥32 chars |
| `AUTHORIZATION_CODE` | Código OAuth para bootstrap inicial |

## Pruebas

```bash
npm test
```

La suite incluye 53 tests que cubren:

- Roundtrip de cifrado/descifrado de tokens en archivo
- Atomicidad de escritura (sin archivos `.tmp` residuales)
- Detección de alteración (GCM auth tag validation)
- Deduplicación de refresh concurrente
- Retry en 401 (exactamente una vez)
- Migración automática desde JSON legacy
- Validación de configuración fail-fast

## Arquitectura

```
src/
├── domain/
│   ├── auth/oauth-tokens.js          # Value object — par de tokens inmutable
│   └── errors/                       # MeliClientError, AuthError, HttpError, RateLimitError
├── ports/
│   ├── token-store.port.js           # Contrato de persistencia
│   ├── oauth.port.js                 # Contrato OAuth
│   ├── http-client.port.js           # Contrato HTTP
│   └── logger.port.js                # Contrato de logging
├── adapters/
│   ├── token-store/
│   │   ├── encrypted-file-token-store.adapter.js  # Default — AES-256-GCM + atomic write
│   │   ├── mongo-encrypted-token-store.adapter.js # Opcional — MongoDB cifrado
│   │   └── legacy-migrator.js                     # Migración one-shot JSON → cifrado
│   ├── oauth/default-oauth.adapter.js             # MercadoLibre OAuth API
│   ├── http/axios-http-client.adapter.js          # HTTP con axios
│   └── logger/console-logger.adapter.js           # Logger con redacción de secretos
├── application/
│   ├── auth/token-manager.js         # Ciclo de vida del token + lock de concurrencia
│   └── http/request-executor.js     # Ejecución autenticada + retry 401
├── facade/meli-api-client.js         # Punto de entrada principal
├── config/meli-api-client-config.js  # Validación fail-fast de opciones
└── MercadoLibreClient.js             # Puente de compatibilidad (legacy)
```

## Licencia

Este proyecto está bajo la Licencia MIT.

## Autor

Creado por [Gerardo Gabriel Gonzalez Velazquez](https://www.linkedin.com/in/gerardo-gabriel-gonzalez-velazquez/).

## Contribución

¡Nos encantaría recibir contribuciones de la comunidad! Si tienes alguna idea, sugerencia o corrección, por favor abre un issue o envía un pull request en el [repositorio de GitHub](https://github.com/Gergab00/meli-client).


Notas de seguridad:

* `TOKEN_ENCRYPTION_KEY` habilita cifrado en reposo para `access_token` y `refresh_token`.
* `AUTHORIZATION_CODE` se usa para el primer intercambio OAuth cuando no hay token guardado.
* Después del bootstrap inicial, el cliente utiliza refresh token automáticamente.

## Uso del Cliente

### 1. Configuración de la Conexión con MongoDB

Para almacenar los tokens en la base de datos, es necesario proporcionar una instancia de `mongoose` al cliente `meli-client`.

Ejemplo de conexión a MongoDB en tu aplicación principal:

```javascript
const mongoose = require('mongoose');
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('MongoDB connected successfully');
  } catch (error) {
    console.error('Error connecting to MongoDB:', error.message);
    process.exit(1);
  }
};

connectDB();
```

### 2. Importar e Instanciar el Cliente

Importa e instancia `MercadoLibreClient` en tu aplicación principal, asegurándote de pasar `mongoose` como una opción de configuración si deseas almacenar los tokens en la base de datos.

```javascript
const MercadoLibreClient = require('meli-client');
const mongoose = require('mongoose');
require('dotenv').config();

const meliClient = new MercadoLibreClient({
  appId: process.env.APP_ID,
  secretKey: process.env.SECRET_KEY,
  redirectUri: process.env.REDIRECT_URI,
  mongoose: mongoose,  // Es necesario pasar mongoose si se quiere guardar en la BD
});
```

### 3. Realizar una Llamada a la API

Utiliza el método `callAPI` para realizar una solicitud a la API de MercadoLibre:

```javascript
// Llamar a la API de MercadoLibre
meliClient.callAPI('users/me', 'GET')
    .then(response => {
        console.log('Datos del usuario:', response);
    })
    .catch(error => {
        console.error('Error al llamar a la API:', error);
    });
```

### 4. Configuración Alternativa

Si prefieres no usar variables de entorno, puedes pasar los parámetros directamente al instanciar el cliente:

```javascript
const meliClient = new MercadoLibreClient({
    appId: 'your_app_id',
    secretKey: 'your_secret_key',
    redirectUri: 'your_redirect_uri',
    mongoose: mongoose,  // Asegúrate de pasar la instancia de mongoose si deseas almacenar en BD
});
```

## Licencia

Este proyecto está bajo la Licencia MIT.

## Autor

Creado por [Gerardo Gabriel Gonzalez Velazquez](https://www.linkedin.com/in/gerardo-gabriel-gonzalez-velazquez/).

## Contribución

¡Nos encantaría recibir contribuciones de la comunidad! Si tienes alguna idea, sugerencia o corrección, por favor abre un issue o envía un pull request en el [repositorio de GitHub](https://github.com/Gergab00/meli-client).

## Soporte

Si tienes alguna pregunta o necesitas ayuda con el paquete `meli-client`, puedes consultar la documentación oficial en el [repositorio de GitHub](https://github.com/Gergab00/meli-client) o unirte a nuestra comunidad en el canal de Slack.

## Versiones Disponibles

Puedes encontrar las versiones disponibles del paquete `meli-client` en el [repositorio de GitHub](https://github.com/Gergab00/meli-client). Asegúrate de utilizar la versión más reciente para acceder a las últimas características y mejoras.

## Problemas Conocidos

En el [repositorio de GitHub](https://github.com/Gergab00/meli-client) también encontrarás una lista de problemas conocidos y soluciones alternativas. Si encuentras algún problema que no esté documentado, por favor abre un issue para que podamos solucionarlo.

## Contribuidores

Agradecemos a todos los contribuidores que han ayudado a mejorar el paquete `meli-client`. Puedes encontrar una lista completa de los contribuidores en el archivo `CONTRIBUTORS.md` del repositorio de GitHub.

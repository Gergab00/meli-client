const crypto = require('crypto');

class TokenEncryption {
  constructor(secret = process.env.TOKEN_ENCRYPTION_KEY) {
    this.secret = secret;
  }

  isEnabled() {
    return typeof this.secret === 'string' && this.secret.length >= 32;
  }

  encrypt(value) {
    if (!this.isEnabled() || typeof value !== 'string' || value.length === 0) {
      return value;
    }

    const iv = crypto.randomBytes(16);
    const key = crypto.createHash('sha256').update(this.secret).digest();
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    return `${iv.toString('hex')}:${encrypted.toString('hex')}:${tag.toString('hex')}`;
  }

  decrypt(value) {
    if (!this.isEnabled() || typeof value !== 'string' || value.length === 0) {
      return value;
    }

    const segments = value.split(':');
    if (segments.length !== 3) {
      return value;
    }

    const [ivHex, encryptedHex, tagHex] = segments;
    const key = crypto.createHash('sha256').update(this.secret).digest();

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedHex, 'hex')),
      decipher.final(),
    ]);

    return decrypted.toString('utf8');
  }
}

module.exports = TokenEncryption;
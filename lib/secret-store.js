'use strict';

/**
 * Encrypts short secrets with the operating system's key store (DPAPI on Windows).
 * `safeStorage` is passed in so the logic can be tested without Electron.
 */
function createSecretStore(safeStorage) {
  return {
    async protect(plainText) {
      if (typeof plainText !== 'string' || !plainText) return { ok: false };
      try {
        if (!(await safeStorage.isAsyncEncryptionAvailable())) return { ok: false };
        const encrypted = await safeStorage.encryptStringAsync(plainText);
        return { ok: true, data: encrypted.toString('base64') };
      } catch {
        return { ok: false };
      }
    },

    async unprotect(data) {
      if (typeof data !== 'string' || !data) return { ok: false };
      try {
        const { result } = await safeStorage.decryptStringAsync(Buffer.from(data, 'base64'));
        return typeof result === 'string' && result ? { ok: true, value: result } : { ok: false };
      } catch {
        return { ok: false };
      }
    }
  };
}

module.exports = { createSecretStore };

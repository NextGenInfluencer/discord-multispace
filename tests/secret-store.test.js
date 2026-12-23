'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSecretStore } = require('../lib/secret-store');
const { parseAndValidateProxy, LOCKED_PROXY } = require('../lib/security');

function fakeSafeStorage({ available = true } = {}) {
  return {
    isAsyncEncryptionAvailable: async () => available,
    encryptStringAsync: async (text) => Buffer.from(`key1:${Buffer.from(text).toString('hex')}`),
    decryptStringAsync: async (buf) => {
      const text = buf.toString();
      if (!text.startsWith('key1:')) throw new Error('wrong key');
      return { shouldReEncrypt: false, result: Buffer.from(text.slice(5), 'hex').toString() };
    }
  };
}

test('Secret store round-trips a proxy without exposing the password', async () => {
  const store = createSecretStore(fakeSafeStorage());
  const proxy = 'http://user:p%40ss@10.0.0.1:8080';
  const saved = await store.protect(proxy);
  assert.equal(saved.ok, true);
  assert.equal(Buffer.from(saved.data, 'base64').toString().includes('p%40ss'), false);
  assert.deepEqual(await store.unprotect(saved.data), { ok: true, value: proxy });
});

test('Secret store reports failure instead of throwing', async () => {
  const store = createSecretStore(fakeSafeStorage());
  assert.deepEqual(await store.unprotect(Buffer.from('other-pc').toString('base64')), { ok: false });
  assert.deepEqual(await store.unprotect(undefined), { ok: false });
  assert.deepEqual(await createSecretStore(fakeSafeStorage({ available: false })).protect('x'), { ok: false });
});

test('A locked proxy is invalid, so its account is blocked rather than connected directly', () => {
  const res = parseAndValidateProxy(LOCKED_PROXY);
  assert.equal(res.valid, false);
  assert.match(res.error, /enter it again/);
});

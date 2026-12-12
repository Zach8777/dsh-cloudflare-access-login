import assert from 'node:assert/strict'
import { generateKeyPairSync } from 'node:crypto'
import { test } from 'node:test'
import { JwksCache, parseJwks } from '../jwks.js'

const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'kid-1', alg: 'RS256', use: 'sig' }

function response(body, ok = true, status = 200) {
  return { ok, status, json: async () => body }
}

test('parses usable RSA signing keys and ignores malformed entries', () => {
  const keys = parseJwks({
    keys: [
      jwk,
      { ...jwk, kid: 'ed25519', kty: 'OKP' },
      { ...jwk, kid: 'hs', alg: 'HS256' },
      { ...jwk, kid: 'no-n', n: undefined },
    ],
  })
  assert.deepEqual([...keys.keys()], ['kid-1'])
})

test('refreshes a JWKS document and exposes the matching key', async () => {
  let called = 0
  const cache = new JwksCache({
    fetchImpl: async () => { called += 1; return response({ keys: [jwk] }) },
    now: () => 1_000_000,
  })
  cache.sync({ teamDomain: 'https://team.cloudflareaccess.com', refreshMs: 3_600_000, timeoutMs: 5_000 })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(called, 1)
  assert.notEqual(cache.getKey('kid-1'), undefined)
  assert.equal(cache.getKey('missing'), undefined)
})

test('keeps the previous keys when a refresh fails', async () => {
  let fail = false
  let clock = 1_000_000
  const cache = new JwksCache({
    fetchImpl: async () => (fail ? response({}, false, 503) : response({ keys: [jwk] })),
    now: () => clock,
  })
  cache.sync({ teamDomain: 'https://team.cloudflareaccess.com', refreshMs: 3_600_000, timeoutMs: 5_000 })
  await new Promise(resolve => setImmediate(resolve))
  assert.notEqual(cache.getKey('kid-1'), undefined)
  fail = true
  clock += 31_000
  // Move past the retry floor without replacing the cache object.
  cache.sync({ teamDomain: 'https://team.cloudflareaccess.com', refreshMs: 3_600_000, timeoutMs: 5_000 })
  await cache.refresh()
  assert.notEqual(cache.getKey('kid-1'), undefined)
})

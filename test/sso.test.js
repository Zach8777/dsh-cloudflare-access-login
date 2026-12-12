import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shouldNormalizeSsoReturn } from '../config.js'

function headers(overrides = {}) {
  return {
    host: 'a.cf.xxx',
    'sec-fetch-site': 'cross-site',
    'sec-fetch-mode': 'navigate',
    'sec-fetch-dest': 'document',
    ...overrides,
  }
}

const base = {
  method: 'GET',
  url: '/',
  cfHosts: ['a.cf.xxx'],
}

test('matches the CF Access login return navigation', () => {
  assert.equal(shouldNormalizeSsoReturn({ ...base, headers: headers() }), true)
  assert.equal(shouldNormalizeSsoReturn({ ...base, url: '/index.html', headers: headers() }), true)
})

test('does not touch API, mutation, origin, or same-site requests', () => {
  assert.equal(shouldNormalizeSsoReturn({ ...base, url: '/api/session', headers: headers() }), false)
  assert.equal(shouldNormalizeSsoReturn({ ...base, method: 'POST', headers: headers() }), false)
  assert.equal(shouldNormalizeSsoReturn({ ...base, headers: headers({ origin: 'https://a.cf.xxx' }) }), false)
  assert.equal(shouldNormalizeSsoReturn({ ...base, headers: headers({ 'sec-fetch-site': 'same-origin' }) }), false)
})

test('does not touch other hosts or a non-document navigation', () => {
  assert.equal(shouldNormalizeSsoReturn({ ...base, headers: headers({ host: 'b.cf.xxx' }) }), false)
  assert.equal(shouldNormalizeSsoReturn({ ...base, headers: headers({ 'sec-fetch-mode': 'cors' }) }), false)
  assert.equal(shouldNormalizeSsoReturn({ ...base, headers: headers({ 'sec-fetch-dest': 'empty' }) }), false)
})

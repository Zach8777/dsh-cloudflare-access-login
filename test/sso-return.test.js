import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerSsoReturn } from '../sso-return.js'

function mount() {
  let handler
  const webCtx = {
    on(name, listener) {
      assert.equal(name, 'webserver/request')
      handler = listener
      return () => {}
    },
  }
  registerSsoReturn(webCtx, {
    getConfig: () => ({
      teamDomain: 'https://team.cloudflareaccess.com',
      audiences: ['aud'],
      allowedEmails: ['user@example.com'],
      cfHosts: ['a.cf.xxx'],
      clockSkewSeconds: 30,
      jwksRefreshMs: 21_600_000,
      jwksTimeoutMs: 5_000,
    }),
  })
  return handler
}

function request(overrides = {}) {
  return {
    method: 'GET',
    url: '/',
    headers: {
      host: 'a.cf.xxx',
      'cf-access-jwt-assertion': 'header.payload.signature',
      'sec-fetch-site': 'cross-site',
      'sec-fetch-mode': 'navigate',
      'sec-fetch-dest': 'document',
    },
    ...overrides,
  }
}

test('rewrites a CF login-return document navigation when an assertion is present', async () => {
  const handler = mount()
  const incoming = request()
  let nextCalled = false
  await handler(incoming, { destroyed: false }, async () => { nextCalled = true })
  assert.equal(nextCalled, true)
  assert.equal(incoming.headers['sec-fetch-site'], 'same-origin')
})

test('does not rewrite a request without a CF assertion, an API path, or an origin', async () => {
  const handler = mount()
  let incoming = request()
  delete incoming.headers['cf-access-jwt-assertion']
  await handler(incoming, { destroyed: false }, async () => {})
  assert.equal(incoming.headers['sec-fetch-site'], 'cross-site')

  incoming = request({ url: '/api/session' })
  await handler(incoming, { destroyed: false }, async () => {})
  assert.equal(incoming.headers['sec-fetch-site'], 'cross-site')

  incoming = request({ headers: { host: 'a.cf.xxx', 'cf-access-jwt-assertion': 'header.payload.signature', 'sec-fetch-site': 'cross-site', 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document', origin: 'https://a.cf.xxx' } })
  await handler(incoming, { destroyed: false }, async () => {})
  assert.equal(incoming.headers['sec-fetch-site'], 'cross-site')
})

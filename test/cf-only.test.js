import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkCfOnly, registerCfOnly } from '../cf-only.js'

const base = {
  teamName: 'example-team',
  teamDomain: 'https://example-team.cloudflareaccess.com',
  allowTokenFallback: false,
  audiences: ['aud'],
  allowedEmails: ['user@example.com'],
  cfHosts: ['a.cf.xxx'],
  clockSkewSeconds: 30,
  jwksRefreshMs: 21_600_000,
  jwksTimeoutMs: 5_000,
}

const headers = {
  host: 'a.cf.xxx',
  'cf-access-jwt-assertion': 'header.payload.signature',
}

function mount(config, verifyToken) {
  const handlers = {}
  const options = {}
  const webCtx = {
    on(name, listener, opts) {
      handlers[name] = listener
      options[name] = opts
      return () => {}
    },
  }
  registerCfOnly(webCtx, { getConfig: () => config, verifyToken })
  return { handlers, options }
}

function response() {
  return {
    destroyed: false,
    headersSent: false,
    status: undefined,
    body: undefined,
    writeHead(status) { this.status = status; this.headersSent = true },
    end(body) { this.body = body },
  }
}

test('CF-only is bypassed for non-CF hosts and when fallback is enabled', () => {
  const allow = (token) => ({ email: 'user@example.com', sub: 'user', token })
  assert.deepEqual(checkCfOnly({ host: 'local.test' }, base, allow), { applies: false, allowed: true })
  assert.deepEqual(checkCfOnly(headers, { ...base, allowTokenFallback: true }, allow), { applies: false, allowed: true })
  assert.deepEqual(checkCfOnly(headers, { ...base, teamDomain: undefined }, allow), { applies: false, allowed: true })
})

test('CF-only accepts only an allowed CF identity and rejects missing or wrong identities', () => {
  const allow = () => ({ email: 'user@example.com', sub: 'user' })
  const wrongEmail = () => ({ email: 'other@example.com', sub: 'user' })
  const invalid = () => undefined

  assert.deepEqual(checkCfOnly(headers, base, allow), { applies: true, allowed: true })
  assert.deepEqual(checkCfOnly(headers, base, wrongEmail), { applies: true, allowed: false })
  assert.deepEqual(checkCfOnly(headers, base, invalid), { applies: true, allowed: false })
  assert.deepEqual(checkCfOnly({ host: 'a.cf.xxx' }, base, allow), { applies: true, allowed: false })
})

test('HTTP CF-only mode answers invalid requests with a 403 page', async () => {
  const { handlers } = mount(base, () => undefined)
  const output = response()
  let next = false
  await handlers['webserver/request']({ headers, method: 'GET' }, output, async () => { next = true })
  assert.equal(next, false)
  assert.equal(output.status, 403)
  assert.match(String(output.body), /Cloudflare Access authentication required/)
})

test('HTTP CF-only mode passes valid and non-CF requests', async () => {
  const { handlers } = mount(base, () => ({ email: 'user@example.com', sub: 'user' }))
  let next = false
  await handlers['webserver/request']({ headers, method: 'GET' }, response(), async () => { next = true })
  assert.equal(next, true)

  next = false
  await handlers['webserver/request']({ headers: { host: 'local.test' }, method: 'GET' }, response(), async () => { next = true })
  assert.equal(next, true)
})

test('upgrade CF-only mode denies invalid requests before token/remote auth', () => {
  const { handlers, options } = mount(base, () => undefined)
  assert.deepEqual(options['webserver/authorize'], { prepend: true })
  assert.deepEqual(
    handlers['webserver/authorize']({ transport: 'upgrade', headers }),
    { kind: 'deny', status: 403 },
  )
})

test('upgrade CF-only mode passes valid and non-CF requests', () => {
  const { handlers } = mount(base, () => ({ email: 'user@example.com', sub: 'user' }))
  assert.equal(handlers['webserver/authorize']({ transport: 'upgrade', headers }), undefined)
  assert.equal(handlers['webserver/authorize']({
    transport: 'upgrade',
    headers: { host: 'local.test' },
  }), undefined)
  assert.equal(handlers['webserver/authorize']({ transport: 'http', headers }), undefined)
})

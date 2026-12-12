import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { test } from 'node:test'
import { verifyJwt } from '../jwt.js'

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const keyProvider = { getKey: kid => (kid === 'kid-1' ? publicKey : undefined) }
const now = 1_700_000_000_000
const seconds = Math.floor(now / 1000)
const config = {
  teamDomain: 'https://team.cloudflareaccess.com',
  audiences: ['aud-1'],
  clockSkewSeconds: 30,
}

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

function makeToken(claims, header = { alg: 'RS256', kid: 'kid-1', typ: 'JWT' }) {
  const encodedHeader = encode(header)
  const encodedClaims = encode(claims)
  const input = `${encodedHeader}.${encodedClaims}`
  return `${input}.${sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')}`
}

function claims(overrides = {}) {
  return {
    iss: config.teamDomain,
    aud: ['aud-1'],
    exp: seconds + 300,
    nbf: seconds - 1,
    iat: seconds,
    type: 'app',
    email: 'user@example.com',
    sub: 'user-id',
    ...overrides,
  }
}

test('accepts a valid RS256 application token and string audience', () => {
  const token = makeToken(claims({ aud: 'aud-1' }))
  const verified = verifyJwt(token, config, keyProvider, now)
  assert.equal(verified.email, 'user@example.com')
})

test('rejects an expired token beyond the configured skew', () => {
  assert.equal(verifyJwt(makeToken(claims({ exp: seconds - 31 })), config, keyProvider, now), undefined)
})

test('rejects a future nbf beyond the configured skew', () => {
  assert.equal(verifyJwt(makeToken(claims({ nbf: seconds + 31 })), config, keyProvider, now), undefined)
})

test('rejects a wrong audience', () => {
  assert.equal(verifyJwt(makeToken(claims({ aud: ['other'] })), config, keyProvider, now), undefined)
})

test('rejects a wrong issuer', () => {
  assert.equal(verifyJwt(makeToken(claims({ iss: 'https://evil.example' })), config, keyProvider, now), undefined)
})

test('rejects a bad signature', () => {
  const token = makeToken(claims())
  const parts = token.split('.')
  parts[2] = Buffer.from('not-a-signature').toString('base64url')
  assert.equal(verifyJwt(parts.join('.'), config, keyProvider, now), undefined)
})

test('rejects alg none and HS256', () => {
  assert.equal(verifyJwt(makeToken(claims(), { alg: 'none', kid: 'kid-1' }), config, keyProvider, now), undefined)
  assert.equal(verifyJwt(makeToken(claims(), { alg: 'HS256', kid: 'kid-1' }), config, keyProvider, now), undefined)
})

test('rejects an unknown kid', () => {
  assert.equal(verifyJwt(makeToken(claims(), { alg: 'RS256', kid: 'other' }), config, keyProvider, now), undefined)
})

test('rejects a non-app token type', () => {
  assert.equal(verifyJwt(makeToken(claims({ type: 'org' })), config, keyProvider, now), undefined)
})

test('rejects a token without an app type', () => {
  const value = claims()
  delete value.type
  assert.equal(verifyJwt(makeToken(value), config, keyProvider, now), undefined)
})

test('rejects a token without exp', () => {
  const value = claims()
  delete value.exp
  assert.equal(verifyJwt(makeToken(value), config, keyProvider, now), undefined)
})

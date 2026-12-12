import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  emailAllowed,
  getHeader,
  isConfigured,
  isServiceToken,
  matchHost,
  normalizeTeamName,
  parseAuthority,
  readCfJwt,
  readConfig,
  teamDomainFromName,
} from '../config.js'

test('normalizes a team name and derives the HTTPS team origin', () => {
  assert.equal(normalizeTeamName(' Example-Team '), 'example-team')
  assert.equal(teamDomainFromName('example-team'), 'https://example-team.cloudflareaccess.com')
  assert.equal(normalizeTeamName('example-team.cloudflareaccess.com'), undefined)
  assert.equal(normalizeTeamName('https://example-team.cloudflareaccess.com'), undefined)
  assert.equal(normalizeTeamName(''), undefined)
})

test('parses bare host authorities and treats :443 as the default', () => {
  assert.deepEqual(parseAuthority('a.cf.xxx'), { hostname: 'a.cf.xxx', port: '' })
  assert.deepEqual(parseAuthority('a.cf.xxx:443'), { hostname: 'a.cf.xxx', port: '' })
  assert.deepEqual(parseAuthority('a.cf.xxx:8443'), { hostname: 'a.cf.xxx', port: '8443' })
  assert.equal(parseAuthority('https://a.cf.xxx'), undefined)
  assert.equal(parseAuthority('*.cf.xxx'), undefined)
})

test('matches only the exact configured host and port policy', () => {
  const hosts = ['a.cf.xxx']
  assert.equal(matchHost('a.cf.xxx', hosts), true)
  assert.equal(matchHost('A.CF.XXX:443', hosts), true)
  assert.equal(matchHost('a.cf.xxx:3080', hosts), false)
  assert.equal(matchHost('b.cf.xxx', hosts), false)
  assert.equal(matchHost('a.cf.xxx.evil', hosts), false)
  assert.equal(matchHost('a.cf.xxx/evil', hosts), false)
  assert.equal(matchHost('a.cf.xxx?query=1', hosts), false)
  assert.equal(matchHost('a.cf.xxx#fragment', hosts), false)
  assert.equal(matchHost('a.cf.xxx:8443', ['a.cf.xxx:8443']), true)
  assert.equal(matchHost('a.cf.xxx', ['a.cf.xxx:8443']), false)
})

test('allowed emails are full-string, trimmed and case-insensitive', () => {
  const allowed = ['User@Example.com']
  assert.equal(emailAllowed(' user@example.com ', allowed), true)
  assert.equal(emailAllowed('user@example.com.evil', allowed), false)
  assert.equal(emailAllowed('other@example.com', allowed), false)
  assert.equal(emailAllowed(undefined, allowed), false)
  assert.equal(emailAllowed('user@example.com', []), false)
})

test('service tokens are not human identities', () => {
  assert.equal(isServiceToken({ sub: 's', common_name: 'client.access' }), true)
  assert.equal(isServiceToken({ sub: '' }), true)
  assert.equal(isServiceToken({ sub: 's' }), false)
  assert.equal(isServiceToken(undefined), true)
})

test('readConfig supports plain and Volatile-like values', () => {
  const plain = readConfig({
    teamName: 'Team',
    audiences: ['aud-1'],
    allowedEmails: ['user@example.com'],
    cfHosts: ['a.cf.xxx'],
  })
  assert.equal(plain.teamName, 'team')
  assert.equal(plain.teamDomain, 'https://team.cloudflareaccess.com')
  assert.equal(plain.allowTokenFallback, true)
  assert.equal(isConfigured(plain), true)

  const volatile = readConfig({
    teamName: { get: () => 'Team' },
    allowTokenFallback: { get: () => false },
    audiences: { get: () => ['aud-1'] },
    allowedEmails: { get: () => ['user@example.com'] },
    cfHosts: { get: () => ['a.cf.xxx'] },
    clockSkewSeconds: { get: () => 45 },
  })
  assert.equal(volatile.clockSkewSeconds, 45)
  assert.equal(volatile.allowTokenFallback, false)
  assert.equal(isConfigured(volatile), true)
})

test('headers and JWT extraction reject duplicates and malformed values', () => {
  assert.equal(getHeader({ host: 'a.cf.xxx' }, 'host'), 'a.cf.xxx')
  assert.equal(getHeader({ host: ['a.cf.xxx', 'b.cf.xxx'] }, 'host'), undefined)
  const jwt = 'a.b.c'
  assert.equal(readCfJwt({ 'cf-access-jwt-assertion': jwt }), jwt)
  assert.equal(readCfJwt({ 'cf-access-jwt-assertion': `${jwt}, ${jwt}` }), undefined)
  assert.equal(readCfJwt({ 'cf-access-jwt-assertion': 'not a jwt' }), undefined)
  assert.equal(readCfJwt({}), undefined)
})

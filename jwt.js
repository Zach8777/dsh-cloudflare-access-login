/** Synchronous RS256 verification for a Cloudflare Access application token. */
import { verify as cryptoVerify } from 'node:crypto'

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function decodeJson(part) {
  try {
    const text = Buffer.from(part, 'base64url').toString('utf8')
    const value = JSON.parse(text)
    return isRecord(value) ? value : undefined
  } catch {
    return undefined
  }
}

function audienceMatches(audience, configured) {
  const values = Array.isArray(audience) ? audience : [audience]
  if (!values.some(value => typeof value === 'string' && configured.includes(value))) return false
  return true
}

/**
 * Verify one compact JWT against the configured team and audience.
 *
 * @param token - compact JWT from `Cf-Access-Jwt-Assertion`
 * @param config - normalized config from `readConfig`
 * @param keyProvider - `{ getKey(kid): KeyObject | undefined }`; may trigger a
 *   background JWKS refresh but never reserves a Peer
 * @param now - epoch milliseconds, injectable for tests
 * @returns verified claims, or undefined for every rejection
 */
export function verifyJwt(token, config, keyProvider, now = Date.now()) {
  if (typeof token !== 'string' || typeof config?.teamDomain !== 'string') return undefined
  const parts = token.split('.')
  if (parts.length !== 3) return undefined
  const header = decodeJson(parts[0])
  const claims = decodeJson(parts[1])
  if (header === undefined || claims === undefined) return undefined
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || header.kid === '') return undefined
  if (header.typ !== undefined && header.typ !== 'JWT') return undefined

  let key
  try {
    key = keyProvider.getKey(header.kid)
  } catch {
    return undefined
  }
  if (key === undefined || key === null) return undefined

  let valid = false
  try {
    valid = cryptoVerify(
      'RSA-SHA256',
      Buffer.from(`${parts[0]}.${parts[1]}`),
      key,
      Buffer.from(parts[2], 'base64url'),
    )
  } catch {
    return undefined
  }
  if (!valid) return undefined

  if (claims.iss !== config.teamDomain) return undefined
  if (!audienceMatches(claims.aud, config.audiences)) return undefined
  if (claims.type !== 'app') return undefined

  const skewMs = (config.clockSkewSeconds ?? 30) * 1000
  if (typeof claims.exp !== 'number' || !Number.isFinite(claims.exp)) return undefined
  if (now >= claims.exp * 1000 + skewMs) return undefined
  if (claims.nbf !== undefined) {
    if (typeof claims.nbf !== 'number' || !Number.isFinite(claims.nbf)) return undefined
    if (now < claims.nbf * 1000 - skewMs) return undefined
  }
  if (claims.iat !== undefined && (typeof claims.iat !== 'number' || !Number.isFinite(claims.iat))) return undefined
  return claims
}

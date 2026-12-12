/**
 * Configuration and request-fact helpers.
 *
 * These functions are intentionally independent of Cordis so the security
 * decisions can be unit-tested without a running DSH Host.
 */

/** Return a plain string header value, rejecting duplicate/array values. */
export function getHeader(headers, name) {
  if (headers === undefined || headers === null) return undefined
  if (typeof headers.get === 'function') {
    const value = headers.get(name)
    return typeof value === 'string' ? value : undefined
  }
  const lower = name.toLowerCase()
  const value = headers[lower]
  if (Array.isArray(value)) return value.length === 1 && typeof value[0] === 'string' ? value[0] : undefined
  return typeof value === 'string' ? value : undefined
}

const TEAM_SUFFIX = '.cloudflareaccess.com'

/** Normalize the customizable Zero Trust team name (a single DNS label). */
export function normalizeTeamName(value) {
  if (typeof value !== 'string') return undefined
  const name = value.trim().toLowerCase()
  if (name === '' || name.length > 63) return undefined
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u.test(name)) return undefined
  return name
}

/** Derive the canonical Cloudflare Access team origin from a team name. */
export function teamDomainFromName(teamName) {
  return teamName === undefined ? undefined : `https://${teamName}${TEAM_SUFFIX}`
}

/** Trim, drop non-strings and empty strings from a configured list. */
export function normalizeList(value) {
  if (!Array.isArray(value)) return []
  const out = []
  for (const entry of value) {
    if (typeof entry !== 'string') continue
    const text = entry.trim()
    if (text !== '') out.push(text)
  }
  return out
}

/**
 * Parse one configured CF host authority. Entries are bare `host` or
 * `host:port`; the port is normalized against HTTPS (so `:443` is the default).
 * @returns {{ hostname: string, port: string } | undefined}
 */
export function parseAuthority(entry) {
  if (typeof entry !== 'string') return undefined
  const text = entry.trim().toLowerCase()
  if (text === '' || text.includes('*')) return undefined
  if (/[/\\?#@\s]/u.test(text)) return undefined
  let url
  try {
    // https: strips the default 443 and keeps a non-default port.
    url = new URL(`https://${text}`)
  } catch {
    return undefined
  }
  if (url.username !== '' || url.password !== '' || url.pathname !== '/' || url.search !== '' || url.hash !== '') return undefined
  const hostname = url.hostname.replace(/\.$/u, '')
  if (hostname === '') return undefined
  return { hostname, port: url.port }
}

/**
 * Match a request Host header against `cfHosts`.
 * A port-less entry matches no port or :443; an entry with a port matches that
 * exact port. Wildcards and domain suffixes are not accepted.
 */
export function matchHost(hostHeader, cfHosts) {
  if (typeof hostHeader !== 'string' || hostHeader.trim() === '') return false
  let requestUrl
  try {
    // The listener is HTTP; :443 must stay distinguishable from no port.
    requestUrl = new URL(`http://${hostHeader.trim()}`)
  } catch {
    return false
  }
  if (requestUrl.username !== '' || requestUrl.password !== '') return false
  if (requestUrl.pathname !== '/' || requestUrl.search !== '' || requestUrl.hash !== '') return false
  const requestHostname = requestUrl.hostname.replace(/\.$/u, '')
  const requestPort = requestUrl.port
  if (requestHostname === '') return false
  for (const entry of cfHosts) {
    const authority = parseAuthority(entry)
    if (authority === undefined) continue
    if (authority.port === '') {
      if (authority.hostname === requestHostname && (requestPort === '' || requestPort === '443')) return true
    } else if (authority.hostname === requestHostname && authority.port === requestPort) {
      return true
    }
  }
  return false
}

/** True only when the JWT carries one of the configured emails, exactly. */
export function emailAllowed(email, allowedEmails) {
  if (allowedEmails.length === 0) return false
  if (typeof email !== 'string') return false
  const candidate = email.trim().toLowerCase()
  if (candidate === '') return false
  return allowedEmails.some(entry => entry.trim().toLowerCase() === candidate)
}

/** This plugin excludes machine identities: service tokens have no human sub. */
export function isServiceToken(claims) {
  if (claims === undefined || claims === null || typeof claims !== 'object') return true
  if (typeof claims.common_name === 'string') return true
  return typeof claims.sub !== 'string' || claims.sub.trim() === ''
}

/** Read one Volatile field, or a plain value in tests and hand-built trees. */
function readValue(reference, fallback) {
  if (reference !== undefined && reference !== null && typeof reference.get === 'function') {
    return reference.get()
  }
  return reference ?? fallback
}

function readNumber(reference, fallback, min, max) {
  const value = readValue(reference, fallback)
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  if (value < min || value > max) return fallback
  return value
}

/**
 * Read the live plugin configuration into the plain shape the request path
 * uses. Empty values stay empty; the provider treats that as not configured.
 */
export function readConfig(config) {
  const source = config ?? {}
  const teamName = normalizeTeamName(readValue(source.teamName, ''))
  return {
    teamName,
    teamDomain: teamDomainFromName(teamName),
    allowTokenFallback: readValue(source.allowTokenFallback, true) !== false,
    audiences: normalizeList(readValue(source.audiences, [])),
    allowedEmails: normalizeList(readValue(source.allowedEmails, [])),
    cfHosts: normalizeList(readValue(source.cfHosts, [])),
    clockSkewSeconds: readNumber(source.clockSkewSeconds, 30, 0, 300),
    jwksRefreshMs: readNumber(source.jwksRefreshMs, 21_600_000, 60_000, Number.MAX_SAFE_INTEGER),
    jwksTimeoutMs: readNumber(source.jwksTimeoutMs, 5_000, 1_000, 300_000),
  }
}

/** All four security inputs must be present before CF authentication runs. */
export function isConfigured(config) {
  return config.teamDomain !== undefined
    && config.audiences.length > 0
    && config.allowedEmails.length > 0
    && config.cfHosts.length > 0
}

/** The CF Access assertion header, exactly once and syntactically a JWT. */
export function readCfJwt(headers) {
  const value = getHeader(headers, 'cf-access-jwt-assertion')
  if (typeof value !== 'string') return undefined
  const token = value.trim()
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u.test(token)) return undefined
  return token
}

/**
 * A CF Access login return is a cross-site top-level document navigation from
 * the team domain. This predicate describes only that read-only navigation;
 * API, POST, upload, and WebSocket requests never match it.
 */
export function shouldNormalizeSsoReturn({ method, url, headers, hostHeader, cfHosts }) {
  if (method !== 'GET') return false
  let pathname
  try {
    pathname = new URL(url ?? '/', 'http://dsh.invalid').pathname
  } catch {
    return false
  }
  if (pathname !== '/' && pathname !== '/index.html') return false
  if (getHeader(headers, 'sec-fetch-mode')?.toLowerCase() !== 'navigate') return false
  if (getHeader(headers, 'sec-fetch-dest')?.toLowerCase() !== 'document') return false
  if (getHeader(headers, 'sec-fetch-site')?.toLowerCase() !== 'cross-site') return false
  if (getHeader(headers, 'origin') !== undefined) return false
  return matchHost(hostHeader ?? getHeader(headers, 'host'), cfHosts)
}

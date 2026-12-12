/** Cloudflare Access JWKS cache with non-blocking refresh and rotation support. */
import { createPublicKey } from 'node:crypto'

const MIN_RETRY_MS = 30_000

/** Parse the team's JWKS document into usable RSA verification keys. */
export function parseJwks(document) {
  const keys = new Map()
  if (typeof document !== 'object' || document === null || !Array.isArray(document.keys)) return keys
  for (const value of document.keys) {
    if (typeof value !== 'object' || value === null) continue
    if (typeof value.kid !== 'string' || value.kid === '') continue
    if (value.kty !== 'RSA') continue
    if (value.alg !== undefined && value.alg !== 'RS256') continue
    if (value.use !== undefined && value.use !== 'sig') continue
    if (typeof value.n !== 'string' || typeof value.e !== 'string') continue
    try {
      keys.set(value.kid, createPublicKey({ key: value, format: 'jwk' }))
    } catch {
      // One malformed key must not discard the usable ones.
    }
  }
  return keys
}

export class JwksCache {
  #fetch
  #logger
  #now
  #keys = new Map()
  #teamDomain
  #refreshMs = 21_600_000
  #timeoutMs = 5_000
  #lastFetch = 0
  #lastAttempt = 0
  #refreshing = false

  constructor({ fetchImpl = globalThis.fetch, logger, now = Date.now } = {}) {
    this.#fetch = fetchImpl
    this.#logger = logger
    this.#now = now
  }

  /** Point the cache at the current team and trigger a refresh when due. */
  sync({ teamDomain, refreshMs, timeoutMs }) {
    if (teamDomain !== this.#teamDomain) {
      this.#teamDomain = teamDomain
      this.#keys = new Map()
      this.#lastFetch = 0
      this.#lastAttempt = 0
    }
    if (typeof refreshMs === 'number' && Number.isFinite(refreshMs)) this.#refreshMs = refreshMs
    if (typeof timeoutMs === 'number' && Number.isFinite(timeoutMs)) this.#timeoutMs = timeoutMs
    if (this.#teamDomain === undefined || this.#teamDomain === '') return
    const due = this.#keys.size === 0 || this.#now() - this.#lastFetch >= this.#refreshMs
    if (due) void this.refresh()
  }

  /** Return a key for `kid`; an unknown key schedules one background refresh. */
  getKey(kid) {
    const key = this.#keys.get(kid)
    if (key === undefined && this.#teamDomain !== undefined) void this.refresh()
    return key
  }

  /** Fetch and atomically replace the key set. Failures retain old keys. */
  async refresh() {
    if (this.#teamDomain === undefined || this.#teamDomain === '' || this.#refreshing) return
    if (this.#now() - this.#lastAttempt < MIN_RETRY_MS) return
    this.#refreshing = true
    this.#lastAttempt = this.#now()
    try {
      const url = new URL('/cdn-cgi/access/certs', this.#teamDomain)
      const response = await this.#fetch(url, {
        redirect: 'error',
        signal: AbortSignal.timeout(this.#timeoutMs),
      })
      if (!response.ok) throw new Error(`JWKS request failed with ${response.status}`)
      const keys = parseJwks(await response.json())
      if (keys.size === 0) throw new Error('JWKS contained no usable RSA signing key')
      this.#keys = keys
      this.#lastFetch = this.#now()
    } catch (error) {
      // Fail closed for new requests; keep the previous keys during rotation.
      this.#logger?.warn?.(`cloudflare-access-auth: JWKS refresh failed: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      this.#refreshing = false
    }
  }
}

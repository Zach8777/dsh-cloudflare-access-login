/**
 * Host plugin: verify Cloudflare Access JWTs for configured public hosts,
 * plus the narrow Access-login-return compatibility shim.
 */
import z from '@deepseek-ai/schemastery'
import {
  emailAllowed,
  getHeader,
  isConfigured,
  isServiceToken,
  matchHost,
  readCfJwt,
  readConfig,
} from './config.js'
import { JwksCache } from './jwks.js'
import { verifyJwt } from './jwt.js'
import { registerCfOnly } from './cf-only.js'
import { registerSsoReturn } from './sso-return.js'

export const name = 'cloudflare-access-auth'
export const inject = ['connection', 'connection.authentication']

/**
 * Empty defaults keep the row active on first install so the Plugins
 * configuration page is reachable. The provider denies public CF requests
 * until teamDomain, audiences, cfHosts, and at least one allowed email exist.
 */
export const Config = z.object({
  teamName: z.string().default('').volatile(),
  allowTokenFallback: z.boolean().default(true).volatile(),
  audiences: z.array(String).default([]).volatile(),
  allowedEmails: z.array(String).default([]).volatile(),
  cfHosts: z.array(String).default([]).volatile(),
  clockSkewSeconds: z.natural().max(300).default(30).volatile(),
  jwksRefreshMs: z.natural().min(60_000).default(21_600_000).volatile(),
  jwksTimeoutMs: z.natural().min(1_000).max(300_000).default(5_000).volatile(),
})

export function apply(ctx, config) {
  const cache = new JwksCache({ logger: ctx.logger })
  const peer = ctx.connection.createPeer({ principal: { kind: 'owner' } })

  const getConfig = () => readConfig(config)

  const verifyToken = (token, cfg) => {
    if (cfg.teamDomain === undefined || cfg.audiences.length === 0) return undefined
    cache.sync({
      teamDomain: cfg.teamDomain,
      refreshMs: cfg.jwksRefreshMs,
      timeoutMs: cfg.jwksTimeoutMs,
    })
    return verifyJwt(token, cfg, { getKey: kid => cache.getKey(kid) })
  }

  ctx.connection.authentication.register({
    authenticate(request) {
      const cfg = getConfig()
      if (!isConfigured(cfg)) return undefined
      const host = getHeader(request.headers, 'host')
      if (!matchHost(host, cfg.cfHosts)) return undefined
      const token = readCfJwt(request.headers)
      if (token === undefined) return undefined
      const claims = verifyToken(token, cfg)
      if (claims === undefined) return undefined
      if (isServiceToken(claims)) return undefined
      if (!emailAllowed(claims.email, cfg.allowedEmails)) return undefined
      return peer
    },
  })

  const timer = setInterval(() => {
    const cfg = getConfig()
    if (cfg.teamDomain === undefined) return
    cache.sync({
      teamDomain: cfg.teamDomain,
      refreshMs: cfg.jwksRefreshMs,
      timeoutMs: cfg.jwksTimeoutMs,
    })
  }, 60_000)
  ctx.effect(() => () => clearInterval(timer), 'cloudflare-access-auth: JWKS refresh timer')

  ctx.inject(['webServer'], (webCtx) => {
    registerSsoReturn(webCtx, { getConfig })
    registerCfOnly(webCtx, { getConfig, verifyToken })
  })

  ctx.inject(['settings'], (settingsCtx) => {
    settingsCtx.effect(
      () => settingsCtx.settings.configure({ auto: false }, ctx.fiber),
      'cloudflare-access-auth: custom configuration page',
    )
  })

  const initial = getConfig()
  if (isConfigured(initial)) {
    cache.sync({
      teamDomain: initial.teamDomain,
      refreshMs: initial.jwksRefreshMs,
      timeoutMs: initial.jwksTimeoutMs,
    })
    ctx.logger?.info?.(
      `cloudflare-access-auth: configured for ${String(initial.cfHosts.length)} host(s), `
      + `${String(initial.audiences.length)} audience(s), ${String(initial.allowedEmails.length)} email(s)`,
    )
  } else {
    ctx.logger?.warn?.(
      'cloudflare-access-auth: not configured; open Plugins -> this bundle to set teamDomain, audiences, cfHosts, and at least one email',
    )
  }
}

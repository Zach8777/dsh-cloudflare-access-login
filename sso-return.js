/**
 * Narrow compatibility shim for the Cloudflare Access login return.
 *
 * Access logs the user in on the team domain and redirects back to the public
 * app host. That top-level document navigation is cross-site, and DSH's fence
 * rejects cross-site before a provider can run. This shim rewrites only that
 * one read-only navigation when a CF Access JWT is present; it never grants a
 * Peer and never touches API, POST, upload, or WebSocket traffic. The provider
 * still validates the JWT and the identity; if that fails, normal DSH auth
 * (the token login page) can take over instead of the fence returning a raw
 * 403.
 */
import { getHeader, readCfJwt, shouldNormalizeSsoReturn } from './config.js'

/**
 * @param webCtx - context carrying the WebServer service
 * @param options.getConfig - current normalized plugin configuration
 */
export function registerSsoReturn(webCtx, { getConfig }) {
  webCtx.on('webserver/request', async (request, response, next) => {
    if (response.destroyed) return
    const config = getConfig()
    if (config.teamDomain === undefined || config.cfHosts.length === 0) {
      await next()
      return
    }
    const hostHeader = getHeader(request.headers, 'host')
    if (!shouldNormalizeSsoReturn({
      method: request.method,
      url: request.url ?? '/',
      headers: request.headers,
      hostHeader,
      cfHosts: config.cfHosts,
    })) {
      await next()
      return
    }
    const token = readCfJwt(request.headers)
    if (token === undefined) {
      await next()
      return
    }
    request.headers['sec-fetch-site'] = 'same-origin'
    await next()
  })
}

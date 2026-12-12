/**
 * Optional CF-only enforcement for configured CF hosts.
 *
 * With `allowTokenFallback: false`, every HTTP request and WebSocket upgrade
 * for a CF host must carry a valid CF Access assertion and an allowed email.
 * Invalid or missing assertions are answered with a 403 page (HTTP) or a 403
 * upgrade refusal (WebSocket); they never reach DSH token/remote providers.
 * Hosts outside `cfHosts` are untouched.
 */
import {
  emailAllowed,
  getHeader,
  isConfigured,
  isServiceToken,
  matchHost,
  readCfJwt,
} from './config.js'

const ERROR_HTML = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Cloudflare Access authentication required</title>
<style>
  body { font: 15px/1.6 system-ui, sans-serif; margin: 40px; color: #111; }
  main { max-width: 640px; }
  p { color: #444; }
</style>
<main>
  <h1>Cloudflare Access authentication required</h1>
  <p>This host accepts only requests authenticated by Cloudflare Access.
  DSH token login is disabled for this host.</p>
</main>
</html>`

/**
 * @param headers - incoming HTTP/upgrade headers
 * @param config - normalized plugin configuration
 * @param verifyToken - synchronous CF JWT verifier
 * @returns whether this request is subject to CF-only enforcement, and whether
 *   it carries an allowed CF identity
 */
export function checkCfOnly(headers, config, verifyToken) {
  if (config.allowTokenFallback !== false || !isConfigured(config)) {
    return { applies: false, allowed: true }
  }
  const host = getHeader(headers, 'host')
  if (!matchHost(host, config.cfHosts)) {
    return { applies: false, allowed: true }
  }
  const token = readCfJwt(headers)
  if (token === undefined) return { applies: true, allowed: false }
  let claims
  try {
    claims = verifyToken(token, config)
  } catch {
    claims = undefined
  }
  if (claims === undefined) return { applies: true, allowed: false }
  if (isServiceToken(claims)) return { applies: true, allowed: false }
  if (!emailAllowed(claims.email, config.allowedEmails)) return { applies: true, allowed: false }
  return { applies: true, allowed: true }
}

/**
 * Register the HTTP error page and the upgrade admission gate.
 * @param webCtx - context carrying WebServer
 * @param options.getConfig - live normalized config
 * @param options.verifyToken - CF JWT verifier shared with the provider
 */
export function registerCfOnly(webCtx, { getConfig, verifyToken }) {
  webCtx.on('webserver/request', async (request, response, next) => {
    const decision = checkCfOnly(request.headers, getConfig(), verifyToken)
    if (!decision.applies || decision.allowed) {
      await next()
      return
    }
    if (response.destroyed || response.headersSent) return
    const length = Buffer.byteLength(ERROR_HTML)
    response.writeHead(403, {
      'content-type': 'text/html; charset=utf-8',
      'content-length': String(length),
      'cache-control': 'no-store',
    })
    response.end(request.method === 'HEAD' ? undefined : ERROR_HTML)
  })

  webCtx.on('webserver/authorize', (request) => {
    if (request.transport !== 'upgrade') return undefined
    const decision = checkCfOnly(request.headers, getConfig(), verifyToken)
    if (!decision.applies || decision.allowed) return undefined
    return { kind: 'deny', status: 403 }
  }, { prepend: true })
}

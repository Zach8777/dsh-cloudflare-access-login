# Cloudflare Access authentication for DeepSeek Harness

English | [简体中文](README.zh-CN.md)

Use this plugin when you access the DSH `web` profile through Cloudflare Tunnel
and Cloudflare Access. On a configured public host, a user with a valid Access
JWT and an allowlisted email signs in as **DSH owner** without entering a DSH
token. Local and other non-Cloudflare hosts keep their usual token login.

Configure the tunnel, DNS, and Access application separately.

![Cloudflare Access login flow. If plugin checks fail, DSH token login is available by default. Disabling fallback blocks the request.](docs/auth-flow.svg)

## Requirements

- DSH `>=0.2.3-alpha.2`.
- A public hostname routed through Cloudflare Tunnel and a hostname-based
  self-hosted Access application.
- DSH started with the public host accepted as a trusted host:

```sh
dsh --profile web --host 127.0.0.1 --port 3080 --trusted-host app.example.com
```

`--public-url` is optional for authentication; set it when the advertised URL
must match the public hostname. Keep the origin reachable only through
cloudflared.

### Manually tested versions

- DSH 0.2.3-alpha.2
- DSH 0.2.3-alpha.4
- DSH 0.3.0-alpha.1
- DSH 0.3.0-rc.1

Newer versions are allowed by the range but are not individually verified.

## Install

```sh
dsh plugin --profile web add dsh-cloudflare-access-login
```

## Configuration

The configuration page lives under **Plugins -> Cloudflare Access
authentication**.

| Field | Meaning |
|---|---|
| Team name | The Zero Trust team name, for example `example-team`. The plugin derives `https://example-team.cloudflareaccess.com`. Do not enter the full URL. |
| Application audiences | One or more AUD tags from the Access application. |
| Allowed emails | Exact, case-insensitive, full-address matches. At least one is required. |
| CF hosts | Bare `host` or `host:port` entries. `:443` is treated as the default. No scheme, path, or wildcard. Each entry must also be accepted by DSH `trustedHosts`. |
| Allow token fallback | Default on. See below. |
| Clock skew / JWKS refresh / JWKS timeout | Advanced timing controls. |

The plugin does not support `sub`, groups, phone numbers, or service tokens.

### Token fallback

`allowTokenFallback` defaults to `true`:

- a valid Access JWT for an allowed email becomes the DSH owner;
- a failed CF assertion falls through to DSH token/remote authentication;
- non-CF hosts are unaffected.

When disabled, all HTTP requests and WebSocket upgrades for a `cfHosts` entry
must carry a valid CF Access JWT with an allowed email. Missing or invalid
assertions receive a 403 page/upgrade refusal; token login is blocked on those
hosts. Non-CF hosts remain unchanged.

CF-only mode can lock you out of the public host. Before enabling it, keep a
working Cloudflare Access session, a non-CF management path, or local access.

## Security

See the [security policy](https://github.com/Zach8777/dsh-cloudflare-access-login/security/policy)
for private vulnerability reporting.

Anyone Cloudflare Access admits, with an allowed email, becomes the DSH owner.
Restrict the Access application to the intended identity/IdP, enable MFA, and
keep the origin reachable only by cloudflared. The email allowlist is a second
gate, not a replacement for Access policy.

A bearer token that is stolen and still valid cannot be distinguished from the
legitimate holder. Use short Access sessions, MFA, device posture or mTLS where
available, Cloudflare Access audit logs, and OS-level device security. The DSH
token is also a bearer credential; disabling token fallback on CF hosts makes
CF Access mandatory for those hosts.

The plugin does not log JWTs, cookies, or tokens.

## Troubleshooting

- **403 from DSH before the login page**: the Host is not trusted; add it to
  `--trusted-host` / `connection.trustedHosts` or keep the public hostname.
- **401/token page after Access login**: check the team name, AUD, and exact
  allowed email; inspect DSH logs for JWKS refresh failures.
- **WS fails while HTTP works**: confirm the tunnel/Access app preserves the
  public Host and forwards the Access assertion on upgrades.
- **No CF JWT at the origin**: verify the Access application covers the
  hostname; avoid origin parameters that strip the assertion.

## License

[MIT](LICENSE) © 2026 Zach8777

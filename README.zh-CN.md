# 面向 DeepSeek Harness 的 Cloudflare Access 认证

[English](README.md) | 简体中文

如果你通过 Cloudflare Tunnel 和 Cloudflare Access 访问 DSH 的 `web` profile，
可以用这个插件跳过 DSH token 输入页。在配置的公网域名上，插件验证 Access JWT，
并检查邮箱是否在允许列表中。两项都通过后，用户将以 **DSH owner** 身份登录。
本机和其他未配置的域名仍使用原有的 token 登录方式。

请先自行配置 Tunnel、DNS 和 Access 应用。

![Cloudflare Access 登录流程。插件校验失败时默认回退到 DSH token 登录，关闭回退后拒绝请求。](docs/auth-flow.svg)

## 要求

- DSH `>=0.2.3-alpha.2`。
- 一个通过 Cloudflare Tunnel 暴露、并配置了 hostname-based self-hosted
  Access 应用的公网域名。
- DSH 启动时将该公网 Host 加入 trusted host：

```sh
dsh --profile web --host 127.0.0.1 --port 3080 --trusted-host app.example.com
```

认证本身不要求 `--public-url`；当对外公布的 URL 必须与公网域名一致时再设置。
origin 应只允许 cloudflared 访问。

### 已手动测试版本

- DSH 0.2.3-alpha.2
- DSH 0.2.3-alpha.4
- DSH 0.3.0-alpha.1
- DSH 0.3.0-rc.1

版本范围允许更新版本，但这些版本未逐一验证。

## 安装

```sh
dsh plugin --profile web add dsh-cloudflare-access-login
```

## 配置

配置页位于 **Plugins -> Cloudflare Access authentication**。

| 字段 | 含义 |
|---|---|
| Team name | Zero Trust team name，例如 `example-team`。插件会派生 `https://example-team.cloudflareaccess.com`。不要填写完整 URL。 |
| Application audiences | Access 应用的一个或多个 AUD tag。 |
| Allowed emails | 精确、大小写不敏感、完整地址匹配；至少一个。 |
| CF hosts | 裸 `host` 或 `host:port`；`:443` 视为默认端口。不能带 scheme、path 或通配符。每个 Host 也必须被 DSH `trustedHosts` 接受。 |
| Allow token fallback | 默认开启，见下文。 |
| Clock skew / JWKS refresh / JWKS timeout | 高级时序参数。 |

插件不支持 `sub`、groups、手机号或 service token。

### Token fallback

`allowTokenFallback` 默认是 `true`：

- 合法 Access JWT 且 email 在 allowlist → 成为 DSH owner；
- CF 校验失败 → 回退到 DSH token/remote 认证；
- 非 CF host 不受影响。

关闭后，`cfHosts` 上的所有 HTTP 请求和 WebSocket upgrade 都必须携带合法
CF Access JWT，并且 email 在 allowlist 中。缺失或非法 JWT 会得到 403
页面/升级拒绝；这些 Host 上的 token 登录被阻止。非 CF host 仍然不受影响。

CF-only 模式可能把你锁在公网 Host 外。启用前请保留可用的 Cloudflare Access
会话、非 CF 管理路径或本地访问方式。

## 安全

如需私下报告漏洞，请查看[安全政策](https://github.com/Zach8777/dsh-cloudflare-access-login/security/policy)。

任何被 Cloudflare Access 放行、且 email 在 allowlist 中的用户都会成为
DSH owner。请将 Access 应用限制在预期身份/IdP，启用 MFA，并确保 origin
只允许 cloudflared 访问。email allowlist 是第二道门，不是 Access 策略的替代品。

被盗但仍有效的 bearer token 无法与合法持有者区分。请使用较短的 Access
会话、MFA、可用的 device posture 或 mTLS、Cloudflare Access 审计日志和
操作系统级设备安全。DSH token 同样是 bearer credential；在 CF Host 上关闭
token fallback 会让 CF Access 成为这些 Host 的强制入口。

插件不记录 JWT、cookie 或 token。

## 排查

- **在登录页之前收到 DSH 403**：Host 未被信任；将其加入
  `--trusted-host` / `connection.trustedHosts`，或保留公网 Host。
- **Access 登录后得到 401/token 页**：检查 team name、AUD 和精确的
  allowed email；查看 DSH 日志中的 JWKS 刷新失败。
- **HTTP 正常但 WS 失败**：确认 Tunnel/Access 应用保留公网 Host，并在
  upgrade 请求上转发 Access assertion。
- **origin 收不到 CF JWT**：确认 Access 应用覆盖该 hostname；避免使用会
  剥离 assertion 的 origin 参数。

## 许可证

[MIT](LICENSE) © 2026 Zach8777

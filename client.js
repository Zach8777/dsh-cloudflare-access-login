/*
 * Browser half: a Plugins -> bundle configuration page for the Cloudflare
 * Access plugin. It is a hand-authored module-loader factory so the bundle
 * needs no client build tool.
 */
window.__ModuleLoader__.load({
  id: 'dsh-cloudflare-access-login',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const PACKAGE = 'dsh-cloudflare-access-login'
    const ROW_ID = 'cloudflare-access-auth'
    const NS = 'cloudflare-access-auth'

    const MESSAGES = {
      en: {
        loading: 'Loading configuration…',
        unavailable: 'Configuration is unavailable for this profile; edit the plugin row config instead.',
        intro: 'Adds Cloudflare Access as an additional DSH authentication path: an Access-admitted request with an allowed email enters as owner without the DSH token login page. Local and non-CF hosts still use the DSH token. The CF host must also be accepted by DSH via --trusted-host / connection.trustedHosts. Cloudflare Tunnel, DNS, and the Access application are external.',
        notConfigured: 'Not configured. Public Cloudflare authentication stays disabled until all required fields below are filled.',
        ownerWarning: 'Anyone Cloudflare Access admits becomes the DSH owner. Restrict the Access application policy; the email allowlist is a second gate, not a replacement.',
        teamName: '团队名',
        teamNameHint: 'The unique Zero Trust team name (not the full URL). Issuer: https://{team}.cloudflareaccess.com',
        teamPlaceholder: 'example-team',
        audiences: 'Application audiences (AUD)',
        audiencesHint: 'At least one AUD from the Access application.',
        addAudience: 'Add audience',
        allowedEmails: 'Allowed emails',
        allowedEmailsHint: 'At least one. Matching is exact, case-insensitive, and covers the full address; domain suffix and substring do not match.',
        emailPlaceholder: 'you@example.com',
        addEmail: 'Add email',
        cfHosts: 'CF hosts',
        cfHostsHint: 'Bare host or host:port; :443 is treated as the default. Must also appear in DSH trustedHosts.',
        hostPlaceholder: 'a.cf.xxx',
        addHost: 'Add host',
        fallbackLabel: 'Allow token fallback when Cloudflare authentication fails',
        fallbackHint: 'On: a failed CF assertion can fall back to the DSH token login page. Off: every request to a CF host must carry a valid CF Access JWT; missing or invalid assertions get a 403 page and token login is blocked on those hosts. Non-CF hosts are unchanged.',
        fallbackWarning: 'CF-only mode can lock you out of the public host. Confirm you have a working Cloudflare Access session, a non-CF host, or local access before enabling it.',
        clockSkew: 'Clock skew (seconds)',
        clockSkewHint: 'Allowed exp/nbf tolerance, 0–300.',
        jwksRefresh: 'JWKS refresh (ms)',
        jwksRefreshHint: 'Background key-refresh interval.',
        jwksTimeout: 'JWKS timeout (ms)',
        jwksTimeoutHint: 'Fetch timeout for /cdn-cgi/access/certs.',
        advanced: 'Advanced JWKS and clock settings',
        advancedHint: 'Defaults are suitable for most deployments. Change these only for clock-skew or JWKS troubleshooting.',
        save: 'Save',
        saving: 'Saving…',
        reset: 'Reset',
        remove: 'Remove',
        readOnly: 'This profile serves configuration as read-only; edit the profile patch instead.',
        teamRequired: 'Team name is required',
        teamInvalid: 'Team name must be one DNS label: lowercase letters, digits, and hyphens; no dots or https://',
        audienceRequired: 'At least one audience is required',
        emailRequired: 'At least one allowed email is required',
        hostRequired: 'At least one CF host is required',
        emailInvalid: 'Invalid email: {email}',
        hostInvalid: 'Invalid CF host: {value}',
        clockInvalid: 'Clock skew must be between 0 and 300 seconds',
        refreshInvalid: 'JWKS refresh must be at least 60000 ms',
        timeoutInvalid: 'JWKS timeout must be between 1000 and 300000 ms',
        saved: 'Saved. New values apply to the next request; changing the team name may make the first request wait for JWKS.',
        rejected: 'The Host rejected these values. The previous configuration is unchanged.',
        saveFailed: 'Saving failed',
        saveFailedDetail: 'Saving failed: {message}',
      },
      zh: {
        loading: '正在加载配置…',
        unavailable: '当前 profile 不暴露此配置；请改为编辑插件 row 的 config。',
        intro: '将 Cloudflare Access 接入为 DSH 的附加认证入口：Access 放行且 email 在 allowlist 中的请求会绕过 DSH token 登录页，直接以 owner 进入。本机/非 CF host 仍使用 DSH token。CF host 还必须通过 DSH 的 --trusted-host / connection.trustedHosts 被接受。Cloudflare Tunnel、DNS 与 Access 应用由外部管理。',
        notConfigured: '尚未配置。在填写下方所有必填字段前，公网 Cloudflare 认证保持关闭。',
        ownerWarning: '任何被 Cloudflare Access 放行的用户都会成为 DSH owner。请限制 Access 应用策略；email allowlist 是第二道门，不能替代 Access 策略。',
        teamName: 'Team name',
        teamNameHint: 'Zero Trust team name（不是完整 URL）。Issuer：https://{team}.cloudflareaccess.com',
        teamPlaceholder: 'example-team',
        audiences: '应用 audience（AUD）',
        audiencesHint: '至少一个来自 Access 应用的 AUD。',
        addAudience: '添加 audience',
        allowedEmails: '允许的邮箱',
        allowedEmailsHint: '至少一个。匹配大小写不敏感，覆盖完整地址；不会匹配域名后缀或子串。',
        emailPlaceholder: 'you@example.com',
        addEmail: '添加 email',
        cfHosts: 'CF 主机',
        cfHostsHint: '裸 host 或 host:port；:443 视为默认端口。还必须出现在 DSH trustedHosts 中。',
        hostPlaceholder: 'a.cf.xxx',
        addHost: '添加 host',
        fallbackLabel: 'Cloudflare 认证失败时允许回退 token',
        fallbackHint: '开启：CF 校验失败可回退到 DSH token 登录页。关闭：CF host 上的每个请求都必须带合法 CF Access JWT；缺失或非法 JWT 返回 403 页，并阻止该 host 的 token 登录。非 CF host 不受影响。',
        fallbackWarning: 'CF-only 模式可能把你锁在公网 host 外。启用前请确认有可用的 Cloudflare Access 会话、非 CF host 或本地访问方式。',
        clockSkew: 'Clock skew（秒）',
        clockSkewHint: 'exp/nbf 容差，0–300。',
        jwksRefresh: 'JWKS refresh（毫秒）',
        jwksRefreshHint: '后台 key 刷新间隔。',
        jwksTimeout: 'JWKS timeout（毫秒）',
        jwksTimeoutHint: '/cdn-cgi/access/certs 的请求超时。',
        advanced: '高级 JWKS 与时钟设置',
        advancedHint: '大多数部署保持默认即可；只在排查时钟偏差或 JWKS 时修改。',
        save: '保存',
        saving: '保存中…',
        reset: '重置',
        remove: '删除',
        readOnly: '当前 profile 将配置暴露为只读；请编辑 profile patch。',
        teamRequired: 'Team name 必填',
        teamInvalid: 'Team name 必须是一个 DNS label：小写字母、数字和连字符；不能包含点或 https://',
        audienceRequired: '至少需要一个 audience',
        emailRequired: '至少需要一个 allowed email',
        hostRequired: '至少需要一个 CF host',
        emailInvalid: '无效 email：{email}',
        hostInvalid: '无效 CF host：{value}',
        clockInvalid: 'Clock skew 必须在 0–300 秒之间',
        refreshInvalid: 'JWKS refresh 至少为 60000 毫秒',
        timeoutInvalid: 'JWKS timeout 必须在 1000–300000 毫秒之间',
        saved: '已保存。新值对下一个请求生效；修改 team name 后第一次请求可能需要等待 JWKS。',
        rejected: 'Host 拒绝了这些值；之前的配置未改变。',
        saveFailed: '保存失败',
        saveFailedDetail: '保存失败：{message}',
      },
    }

    const INPUT = {
      boxSizing: 'border-box',
      width: '100%',
      minWidth: 0,
      padding: '7px 9px',
      borderRadius: 6,
      border: '1px solid var(--dsw-alias-border-l1)',
      background: 'var(--dsw-alias-bg-layer-1)',
      color: 'inherit',
      font: 'inherit',
      outline: 'none',
    }
    const BUTTON = {
      padding: '6px 12px',
      borderRadius: 6,
      border: '1px solid var(--dsw-alias-border-l1)',
      background: 'var(--dsw-alias-bg-layer-2)',
      color: 'inherit',
      font: 'inherit',
      cursor: 'pointer',
    }
    const MUTED = { opacity: 0.72, fontSize: 12.5, lineHeight: 1.55 }
    const SECTION = { display: 'grid', gap: 7 }
    const ROW = { display: 'flex', gap: 8, alignItems: 'center' }

    function text(value) {
      return typeof value === 'string' ? value : ''
    }

    function list(value) {
      return Array.isArray(value) ? value.filter(item => typeof item === 'string') : []
    }

    function normalize(value) {
      const source = value !== null && typeof value === 'object' ? value : {}
      return {
        teamName: text(source.teamName),
        allowTokenFallback: source.allowTokenFallback !== false,
        audiences: list(source.audiences),
        allowedEmails: list(source.allowedEmails),
        cfHosts: list(source.cfHosts),
        clockSkewSeconds: Number.isFinite(source.clockSkewSeconds) ? source.clockSkewSeconds : 30,
        jwksRefreshMs: Number.isFinite(source.jwksRefreshMs) ? source.jwksRefreshMs : 21600000,
        jwksTimeoutMs: Number.isFinite(source.jwksTimeoutMs) ? source.jwksTimeoutMs : 5000,
      }
    }

    function cleanList(values) {
      return values.map(value => value.trim()).filter(value => value !== '')
    }

    function toNumber(value) {
      return value === '' ? Number.NaN : Number(value)
    }

    function cleanDraft(draft) {
      const teamName = draft.teamName.trim().toLowerCase()
      return {
        teamName,
        allowTokenFallback: draft.allowTokenFallback !== false,
        audiences: cleanList(draft.audiences),
        allowedEmails: cleanList(draft.allowedEmails),
        cfHosts: cleanList(draft.cfHosts),
        clockSkewSeconds: toNumber(draft.clockSkewSeconds),
        jwksRefreshMs: toNumber(draft.jwksRefreshMs),
        jwksTimeoutMs: toNumber(draft.jwksTimeoutMs),
      }
    }

    function validTeamName(value) {
      if (value === '') return 'teamRequired'
      if (value.length > 63 || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u.test(value)) {
        return 'teamInvalid'
      }
      return undefined
    }

    function validAuthority(value) {
      if (value === '') return 'hostRequired'
      if (value.includes('*') || /[/\\?#@\s]/u.test(value)) return 'hostInvalid'
      try {
        const url = new URL(`https://${value}`)
        if (url.pathname !== '/' || url.search !== '' || url.hash !== '') return 'hostInvalid'
      } catch {
        return 'hostInvalid'
      }
      return undefined
    }

    function errorsOf(draft, t) {
      const clean = cleanDraft(draft)
      const errors = []
      const teamError = validTeamName(clean.teamName)
      if (teamError !== undefined) errors.push(t(teamError))
      if (clean.audiences.length === 0) errors.push(t('audienceRequired'))
      if (clean.allowedEmails.length === 0) errors.push(t('emailRequired'))
      if (clean.cfHosts.length === 0) errors.push(t('hostRequired'))
      for (const email of clean.allowedEmails) {
        if (!/^[^@\s]+@[^@\s]+$/u.test(email)) errors.push(t('emailInvalid', { email }))
      }
      for (const host of clean.cfHosts) {
        const error = validAuthority(host.toLowerCase())
        if (error !== undefined) errors.push(t(error, { value: host }))
      }
      if (!Number.isFinite(clean.clockSkewSeconds) || clean.clockSkewSeconds < 0 || clean.clockSkewSeconds > 300) {
        errors.push(t('clockInvalid'))
      }
      if (!Number.isFinite(clean.jwksRefreshMs) || clean.jwksRefreshMs < 60000) {
        errors.push(t('refreshInvalid'))
      }
      if (!Number.isFinite(clean.jwksTimeoutMs) || clean.jwksTimeoutMs < 1000 || clean.jwksTimeoutMs > 300000) {
        errors.push(t('timeoutInvalid'))
      }
      return errors
    }

    function Field({ label, hint, htmlFor, children }) {
      return h('div', { style: SECTION },
        h('label', { htmlFor, style: { fontWeight: 600 } }, label),
        children,
        hint === undefined ? null : h('div', { style: MUTED }, hint),
      )
    }

    function ListField({ label, hint, values, onChange, placeholder, addLabel, removeLabel, readOnly }) {
      return h(Field, { label, hint },
        h('div', { role: 'group', 'aria-label': label, style: { display: 'grid', gap: 6 } },
          values.map((value, index) => h('div', { key: String(index), style: ROW },
            h('input', {
              style: { ...INPUT, flex: 1 },
              value,
              placeholder,
              readOnly,
              'aria-label': `${label} ${index + 1}`,
              onChange: event => {
                const next = [...values]
                next[index] = event.target.value
                onChange(next)
              },
            }),
            h('button', {
              type: 'button',
              style: { ...BUTTON, opacity: readOnly ? 0.55 : 1 },
              disabled: readOnly,
              'aria-label': `${removeLabel} ${label} ${index + 1}`,
              onClick: () => onChange(values.filter((_, current) => current !== index)),
            }, removeLabel),
          )),
          h('button', {
            type: 'button',
            style: { ...BUTTON, justifySelf: 'start', opacity: readOnly ? 0.55 : 1 },
            disabled: readOnly,
            onClick: () => onChange([...values, '']),
          }, addLabel),
        ),
      )
    }

    function NumberField({ label, hint, value, onChange, readOnly }) {
      const id = React.useId()
      return h(Field, { label, hint, htmlFor: id },
        h('input', {
          id,
          style: INPUT,
          type: 'number',
          value: String(value),
          readOnly,
          onChange: event => onChange(event.target.value),
        }),
      )
    }

    function ConfigPage({ form, t, locale }) {
      const subscribeForm = React.useCallback(listener => form.subscribe(listener), [form])
      const getFormSnapshot = React.useCallback(() => form.getSnapshot(), [form])
      const subscribeLocale = React.useCallback(listener => locale.subscribe(listener), [locale])
      const getLocaleSnapshot = React.useCallback(() => locale.getSnapshot(), [locale])
      const state = React.useSyncExternalStore(subscribeForm, getFormSnapshot)
      const localeState = React.useSyncExternalStore(subscribeLocale, getLocaleSnapshot)
      void localeState
      const teamId = React.useId()
      const [draft, setDraft] = React.useState(null)
      const [dirty, setDirty] = React.useState(false)
      const [saving, setSaving] = React.useState(false)
      const [error, setError] = React.useState(null)
      const [notice, setNotice] = React.useState(null)
      const [advancedOpen, setAdvancedOpen] = React.useState(false)

      React.useEffect(() => {
        if (dirty) return
        if (state.status !== 'ready' || state.value === undefined) return
        setDraft(normalize(state.value))
      }, [state.status, state.value, dirty])

      if (state.status === 'loading') return h('p', { style: MUTED }, t('loading'))
      if (state.status === 'unavailable') {
        return h('p', { style: MUTED }, t('unavailable'))
      }
      if (draft === null) return h('p', { style: MUTED }, t('loading'))

      const errors = errorsOf(draft, t)
      const clean = cleanDraft(draft)
      const configured = clean.teamName !== ''
        && clean.audiences.length > 0
        && clean.allowedEmails.length > 0
        && clean.cfHosts.length > 0
      const update = (field, value) => {
        setDraft({ ...draft, [field]: value })
        setDirty(true)
        setError(null)
        setNotice(null)
      }
      const save = async () => {
        if (saving || !state.writable || errors.length > 0) return
        setSaving(true)
        setError(null)
        setNotice(null)
        try {
          const accepted = await form.mutate([
            { op: 'set', path: ['teamName'], value: clean.teamName },
            { op: 'set', path: ['allowTokenFallback'], value: clean.allowTokenFallback },
            { op: 'set', path: ['audiences'], value: clean.audiences },
            { op: 'set', path: ['allowedEmails'], value: clean.allowedEmails },
            { op: 'set', path: ['cfHosts'], value: clean.cfHosts },
            { op: 'set', path: ['clockSkewSeconds'], value: clean.clockSkewSeconds },
            { op: 'set', path: ['jwksRefreshMs'], value: clean.jwksRefreshMs },
            { op: 'set', path: ['jwksTimeoutMs'], value: clean.jwksTimeoutMs },
          ])
          if (accepted) {
            setDirty(false)
            setNotice(t('saved'))
          } else {
            setError(t('rejected'))
          }
        } catch (cause) {
          setError(cause instanceof Error ? t('saveFailedDetail', { message: cause.message }) : t('saveFailed'))
        } finally {
          setSaving(false)
        }
      }
      const reset = () => {
        setDraft(normalize(state.value))
        setDirty(false)
        setError(null)
        setNotice(null)
      }

      return h('div', { style: { display: 'grid', gap: 18, maxWidth: 760 } },
        h('div', { style: { ...MUTED, lineHeight: 1.65 } },
          t('intro'),
        ),
        !configured ? h('div', {
          style: {
            padding: '9px 11px',
            borderRadius: 6,
            border: '1px solid var(--dsw-alias-border-l1)',
            background: 'var(--dsw-alias-bg-layer-2)',
            lineHeight: 1.55,
          },
        }, t('notConfigured')) : null,
        h('div', { style: { ...MUTED, lineHeight: 1.65 } },
          t('ownerWarning'),
        ),
        h(Field, {
          label: t('teamName'),
          hint: t('teamNameHint', { team: clean.teamName || '<team>' }),
          htmlFor: teamId,
        },
          h('input', {
            id: teamId,
            style: INPUT,
            value: draft.teamName,
            readOnly: !state.writable,
            placeholder: t('teamPlaceholder'),
            onChange: event => update('teamName', event.target.value),
          }),
        ),
        h(ListField, {
          label: t('audiences'),
          hint: t('audiencesHint'),
          values: draft.audiences,
          onChange: value => update('audiences', value),
          placeholder: 'AUD tag',
          addLabel: t('addAudience'),
          removeLabel: t('remove'),
          readOnly: !state.writable,
        }),
        h(ListField, {
          label: t('allowedEmails'),
          hint: t('allowedEmailsHint'),
          values: draft.allowedEmails,
          onChange: value => update('allowedEmails', value),
          placeholder: t('emailPlaceholder'),
          addLabel: t('addEmail'),
          removeLabel: t('remove'),
          readOnly: !state.writable,
        }),
        h(ListField, {
          label: t('cfHosts'),
          hint: t('cfHostsHint'),
          values: draft.cfHosts,
          onChange: value => update('cfHosts', value),
          placeholder: t('hostPlaceholder'),
          addLabel: t('addHost'),
          removeLabel: t('remove'),
          readOnly: !state.writable,
        }),
        h('div', { style: SECTION },
          h('label', { style: ROW },
            h('input', {
              type: 'checkbox',
              checked: draft.allowTokenFallback,
              disabled: !state.writable,
              onChange: event => update('allowTokenFallback', event.target.checked),
            }),
            h('span', { style: { fontWeight: 600 } }, t('fallbackLabel')),
          ),
          h('div', { style: MUTED },
            t('fallbackHint')),
          !draft.allowTokenFallback ? h('div', { style: { ...MUTED, color: 'var(--dsw-alias-state-error-primary)' } },
            t('fallbackWarning')) : null,
        ),
        h('details', {
          open: advancedOpen,
          onToggle: event => setAdvancedOpen(event.currentTarget.open),
          style: {
            border: '1px solid var(--dsw-alias-border-l1)',
            borderRadius: 6,
            padding: '10px 12px',
          },
        },
          h('summary', { style: { cursor: 'pointer', fontWeight: 600 } }, t('advanced')),
          h('div', { style: { ...MUTED, marginTop: 6 } }, t('advancedHint')),
          h('div', { style: { display: 'grid', gap: 18, marginTop: 14 } },
            h(NumberField, {
              label: t('clockSkew'),
              hint: t('clockSkewHint'),
              value: draft.clockSkewSeconds,
              onChange: value => update('clockSkewSeconds', value),
              readOnly: !state.writable,
            }),
            h(NumberField, {
              label: t('jwksRefresh'),
              hint: t('jwksRefreshHint'),
              value: draft.jwksRefreshMs,
              onChange: value => update('jwksRefreshMs', value),
              readOnly: !state.writable,
            }),
            h(NumberField, {
              label: t('jwksTimeout'),
              hint: t('jwksTimeoutHint'),
              value: draft.jwksTimeoutMs,
              onChange: value => update('jwksTimeoutMs', value),
              readOnly: !state.writable,
            }),
          ),
        ),
        errors.length > 0 ? h('div', { style: { color: 'var(--dsw-alias-state-error-primary)', lineHeight: 1.55 } },
          errors.map((message, index) => h('div', { key: String(index) }, message))) : null,
        error !== null ? h('div', { style: { color: 'var(--dsw-alias-state-error-primary)', lineHeight: 1.55 } }, error) : null,
        notice !== null ? h('div', { style: { ...MUTED, lineHeight: 1.55 } }, notice) : null,
        h('div', { style: { display: 'flex', gap: 8 } },
          h('button', {
            type: 'button',
            style: { ...BUTTON, opacity: saving || !state.writable || errors.length > 0 ? 0.55 : 1 },
            disabled: saving || !state.writable || errors.length > 0,
            onClick: () => { void save() },
          }, saving ? t('saving') : t('save')),
          h('button', {
            type: 'button',
            style: { ...BUTTON, opacity: saving || !state.writable ? 0.55 : 1 },
            disabled: saving || !state.writable,
            onClick: reset,
          }, t('reset')),
        ),
        !state.writable ? h('div', { style: MUTED }, t('readOnly')) : null,
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.inject(['locale', 'configForms'], (configCtx) => {
          configCtx.effect(
            () => configCtx.locale.register(NS, MESSAGES),
            'cloudflare-access-auth: locale dictionaries',
          )
          const t = configCtx.locale.bind(NS)
          const form = configCtx.configForms.get(ROW_ID)
          configCtx.slots.inject('plugins.bundle.config', () => configCtx.slots.register({
            name: 'plugins.bundle.config',
            key: PACKAGE,
          }, props => h(ConfigPage, { ...props, form, t, locale: configCtx.locale })))
        })
      },
    }
  },
})

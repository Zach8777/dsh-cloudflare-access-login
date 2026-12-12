import assert from 'node:assert/strict'
import { test } from 'node:test'

test('registers English and Chinese dictionaries and the bundle config page', async () => {
  const previousWindow = globalThis.window
  let loaded
  globalThis.window = {
    __ModuleLoader__: {
      load(options) { loaded = options },
    },
  }

  try {
    await import('../client.js')
    assert.equal(loaded.id, 'dsh-cloudflare-access-login')

    const dictionaries = []
    const registrations = []
    let injected = []
    const locale = {
      register(ns, messages) {
        dictionaries.push({ ns, messages })
        return () => {}
      },
      bind(ns) {
        assert.equal(ns, 'cloudflare-access-auth')
        return key => key
      },
      subscribe() { return () => {} },
      getSnapshot() { return { active: 'en', locales: [], revision: 0 } },
    }
    const form = {
      subscribe() { return () => {} },
      getSnapshot() { return { status: 'loading', value: undefined, writable: false } },
    }
    const slots = {
      inject(_name, callback) { callback() },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    }
    const context = {
      inject(services, callback) {
        injected = services
        callback({
          locale,
          configForms: { get: () => form },
          slots,
          effect(fn) { fn() },
        })
      },
    }

    const factory = loaded.factory
    const plugin = factory(name => {
      assert.equal(name, 'react')
      return { createElement() {}, useState() {}, useEffect() {}, useSyncExternalStore() {} }
    })
    plugin.apply(context)

    assert.deepEqual(injected, ['locale', 'configForms'])
    assert.equal(dictionaries.length, 1)
    assert.equal(dictionaries[0].ns, 'cloudflare-access-auth')
    assert.deepEqual(Object.keys(dictionaries[0].messages).sort(), ['en', 'zh'])
    assert.deepEqual(
      Object.keys(dictionaries[0].messages.en).sort(),
      Object.keys(dictionaries[0].messages.zh).sort(),
    )
    assert.equal(registrations.length, 1)
    assert.equal(registrations[0].options.key, 'dsh-cloudflare-access-login')
    assert.equal(typeof registrations[0].component, 'function')
  } finally {
    globalThis.window = previousWindow
  }
})

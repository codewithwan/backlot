/** `el.style`: every name can be set as in a style sheet or in camel case. */
import type { Element } from './element'

const dashed = (k: string) =>
  k.startsWith('--')
    ? k
    : k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()).replace(/^(webkit|moz|ms)-/, '-$1-')
export type Style = Record<string, string> & {
  setProperty: (k: string, v: string) => void
  removeProperty: (k: string) => void
}
export function styleOf(el: Element): Style {
  const put = (k: string, v: unknown) => {
      const text = v === null || v === undefined ? '' : String(v)
      if ((el.own.get(k) ?? '') === text) return
      if (text) el.own.set(k, text)
      else el.own.delete(k)
      el.ownerDocument.watcher.style(el, k)
    },
    fixed: Record<string, unknown> = {
      setProperty: put,
      removeProperty: (k: string) => put(k, ''),
      getPropertyValue: (k: string) => el.own.get(k) ?? '',
    }
  return new Proxy(fixed, {
    get: (_, k) => (typeof k === 'string' ? (fixed[k] ?? el.own.get(dashed(k)) ?? '') : undefined),
    set: (_, k, v) => {
      if (k === 'cssText') {
        el.own.clear()
        for (const d of String(v).split(';')) {
          const at = d.indexOf(':')
          if (at > 0) put(d.slice(0, at).trim(), d.slice(at + 1).trim())
        }
      } else put(dashed(String(k)), v)
      return true
    },
  }) as Style
}

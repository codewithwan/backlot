/** A browser without a window, driven over its own debugging port. Nothing to install: any Chrome, Chromium or Edge on this computer will do. */
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PLACES = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
]
export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
export type Clip = { x: number; y: number; width: number; height: number }
export type Browser = {
  go: (url: string) => Promise<void>
  /** Runs an expression in the page and gives back what it is worth. Throws what the page throws. */
  js: <T = unknown>(code: string) => Promise<T>
  /** Waits until an expression is true. */
  until: (code: string, secs?: number) => Promise<boolean>
  shot: (clip?: Clip, type?: 'png' | 'jpeg') => Promise<Buffer>
  size: (width: number, height: number, touch?: boolean) => Promise<void>
  /** Presses a key for a moment, by its code, as `KeyG` or `Escape`. */
  key: (code: string, ms?: number) => Promise<void>
  /** Everything the page has complained about so far. */
  errors: string[]
  close: () => Promise<void>
}
type Reply = {
  result?: { value?: unknown }
  exceptionDetails?: { text?: string; exception?: { description?: string } }
  data?: string
}

async function pageOf(port: number): Promise<string> {
  for (let i = 0; i < 80; i++) {
    await wait(125)
    try {
      const all = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()) as {
          type: string
          webSocketDebuggerUrl: string
        }[],
        page = all.find((q) => q.type === 'page')
      if (page) return page.webSocketDebuggerUrl
    } catch {
      /* it is still starting */
    }
  }
  throw new Error('the browser did not start')
}
/** Starts it with a home of its own, that is thrown away again. */
function start(width: number, height: number) {
  const exe = PLACES.find((p) => p && existsSync(p))
  if (!exe) throw new Error('no Chrome found: set CHROME to where it is')
  const home = mkdtempSync(join(tmpdir(), 'lens-')),
    port = 9400 + Math.floor(Math.random() * 500),
    run = Bun.spawn(
      [
        exe,
        '--headless=new',
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${home}`,
        `--window-size=${width},${height}`,
        '--hide-scrollbars',
        '--no-first-run',
        '--mute-audio',
        ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
        'about:blank',
      ],
      { stdout: 'ignore', stderr: 'ignore' },
    )
  return {
    port,
    shut: async () => {
      run.kill()
      await run.exited
      rmSync(home, { recursive: true, force: true })
    },
  }
}
/** The line to the page: questions with their answers, and whatever it complains about in between. */
async function line(url: string) {
  const ws = new WebSocket(url),
    open = new Map<number, (r: Reply) => void>(),
    errors: string[] = []
  let id = 0
  await new Promise((r) => (ws.onopen = r))
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data as string)
    if (d.method === 'Runtime.exceptionThrown')
      errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text)
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')
      errors.push(
        d.params.args
          .map((a: { value?: unknown; description?: string }) => a.value ?? a.description)
          .join(' '),
      )
    open.get(d.id)?.(d.result ?? {})
    open.delete(d.id)
  }
  const send = (method: string, params = {}) =>
      new Promise<Reply>((r) => {
        open.set(++id, r)
        ws.send(JSON.stringify({ id, method, params }))
      }),
    js = async <T>(expression: string) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (r.exceptionDetails)
        throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
      return r.result?.value as T
    }
  return { send, js, errors, hangUp: () => ws.close() }
}
export async function browser(width = 1280, height = 800): Promise<Browser> {
  const { port, shut } = start(width, height)
  try {
    const { send, js, errors, hangUp } = await line(await pageOf(port)),
      size: Browser['size'] = async (width, height, touch = false) => {
        await send('Emulation.setDeviceMetricsOverride', {
          width,
          height,
          deviceScaleFactor: 1,
          mobile: touch,
        })
        await send('Emulation.setTouchEmulationEnabled', { enabled: touch })
      }
    await send('Runtime.enable')
    await send('Page.enable')
    await size(width, height)
    return {
      errors,
      js,
      size,
      go: async (url) => void (await send('Page.navigate', { url })),
      until: async (code, secs = 40) => {
        for (const end = Date.now() + secs * 1000; Date.now() < end; await wait(150))
          if (await js<boolean>(`!!(${code})`).catch(() => false)) return true
        return false
      },
      shot: async (clip, type = 'png') => {
        const r = await send('Page.captureScreenshot', {
          format: type,
          ...(type === 'jpeg' && { quality: 88 }),
          ...(clip && { clip: { ...clip, scale: 1 } }),
        })
        return Buffer.from(r.data ?? '', 'base64')
      },
      key: async (code, ms = 60) => {
        const key = { code, key: code.replace(/^Key|^Digit/, '').toLowerCase() }
        await send('Input.dispatchKeyEvent', { type: 'keyDown', ...key })
        await wait(ms)
        await send('Input.dispatchKeyEvent', { type: 'keyUp', ...key })
      },
      close: async () => {
        hangUp()
        await shut()
      },
    }
  } catch (e) {
    await shut()
    throw e
  }
}

/** The icons every system wants, from the one PNG of a game: .icns for a Mac, .ico for Windows, 128 points for Linux. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Project } from './project'

/** Width and height, from the head of a PNG. */
export function sizeOf(png: Buffer) {
  if (png.length < 24 || png.readUInt32BE(0) !== 0x89504e47) throw new Error('the icon is not a PNG')
  return [png.readUInt32BE(16), png.readUInt32BE(20)] as const
}
/** For Windows: a head, a table, and the pictures one after the other. */
export function ico(pngs: Buffer[]) {
  const head = Buffer.alloc(6)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pngs.length, 4)
  let at = 6 + pngs.length * 16
  const rows = pngs.map((p) => {
    const b = Buffer.alloc(16),
      [w, h] = sizeOf(p)
    if (w > 256) throw new Error('a picture in an .ico is 256 points at most')
    b.set([w & 255, h & 255], 0)
    b.writeUInt16LE(1, 4)
    b.writeUInt16LE(32, 6)
    b.writeUInt32LE(p.length, 8)
    b.writeUInt32LE(at, 12)
    at += p.length
    return b
  })
  return Buffer.concat([head, ...rows, ...pngs])
}
const ICNS: Record<number, string> = { 128: 'ic07', 256: 'ic08', 512: 'ic09', 1024: 'ic10' }
const titled = (name: string, inside: Buffer) => {
  const head = Buffer.alloc(8)
  head.write(name, 0)
  head.writeUInt32BE(inside.length + 8, 4)
  return Buffer.concat([head, inside])
}
/** For a Mac. */
export const icns = (pngs: Buffer[]) =>
  titled('icns', Buffer.concat(pngs.map((p) => titled(ICNS[sizeOf(p)[0]], p))))

/** What makes a picture smaller here: `sips` is part of every Mac, ImageMagick of many others. */
function smaller(from: string, size: number, to: string) {
  const cmd =
    process.platform === 'darwin'
      ? ['sips', '-z', `${size}`, `${size}`, from, '--out', to]
      : [Bun.which('magick') ? 'magick' : 'convert', from, '-resize', `${size}x${size}`, to]
  const p = Bun.spawnSync(cmd, { stdout: 'ignore', stderr: 'pipe' })
  if (p.exitCode) throw new Error(`the icon could not be made smaller: ${p.stderr}`)
  return readFileSync(to)
}
/** A folder with icon.icns, icon.ico and 128x128.png. */
export function icons(p: Project): string {
  if (p.s.icons) return p.at(p.s.icons)
  const from = p.s.icon ? p.at(p.s.icon) : ''
  if (!from || !existsSync(from))
    throw new Error('backlot.json needs an "icon": a PNG of 1024 by 1024 points')
  const to = join(p.out, 'icons')
  mkdirSync(to, { recursive: true })
  const all = [32, 128, 256, 512, 1024].map((n) => smaller(from, n, join(to, `${n}x${n}.png`)))
  writeFileSync(join(to, 'icon.icns'), icns(all.slice(1)))
  writeFileSync(join(to, 'icon.ico'), ico(all.slice(0, 3)))
  return to
}

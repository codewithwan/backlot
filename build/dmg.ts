/** A .dmg with a window of its own: a picture if the game has one, two icons in their places, the icon of the game on the disk. Finder keeps all that in one hidden file, which is
    written here byte by byte: asking Finder to do it would open windows on the screen of whoever builds. Used by build/bundle.ts. */
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** In points: a picture for the window is made this large, and twice. */
const SIZE = [660, 420],
  BAR = 28,
  ICON = 112,
  /** Seconds between 1904, when a Mac starts to count, and 1970. */
  SINCE_1904 = 2_082_844_800

function run(cmd: string[], stdin?: string) {
  const p = Bun.spawnSync(cmd, { stdin: stdin ? Buffer.from(stdin) : 'ignore', stderr: 'pipe' })
  if (p.exitCode) throw new Error(`${cmd.join(' ')}\n${p.stderr}`)
  return Buffer.from(p.stdout)
}
const u32 = (...n: number[]) => {
  const b = Buffer.alloc(n.length * 4)
  n.forEach((x, i) => b.writeUInt32BE(x >>> 0, i * 4))
  return b
}
const u16 = (...n: number[]) => {
  const b = Buffer.alloc(n.length * 2)
  n.forEach((x, i) => b.writeUInt16BE(x & 0xffff, i * 2))
  return b
}
const wide = (s: string) => Buffer.from(s, 'utf16le').swap16()
/** A length, the letters, and nothing up to the size. */
const short = (s: string, size: number) => {
  const b = Buffer.alloc(size)
  b[0] = b.write(s, 1)
  return b
}

/** Points at a file the way Finder has done since the nineties. */
export function alias(disk: string, mount: string, folder: string, file: string): Buffer {
  const at = join(mount, folder, file),
    [d, f, m] = [statSync(join(mount, folder)), statSync(at), statSync(mount)],
    day = (ms: number) => Math.floor(ms / 1000) + SINCE_1904,
    tag = (k: number, v: Buffer) => Buffer.concat([u16(k, v.length), v, Buffer.alloc(v.length % 2)]),
    long = (s: string) => Buffer.concat([u16(s.length), wide(s)]),
    parts = Buffer.concat([
      u16(0),
      short(disk, 28),
      u32(day(m.birthtimeMs)),
      Buffer.from('H+'),
      u16(5),
      u32(d.ino),
      short(file, 64),
      u32(f.ino, day(f.birthtimeMs)),
      Buffer.alloc(8),
      u16(0xffff, 0xffff),
      Buffer.alloc(16),
      tag(0, Buffer.from(folder)),
      tag(1, u32(d.ino)),
      tag(2, Buffer.from(`${disk}:${folder}:${file}`)),
      tag(14, long(file)),
      tag(15, long(disk)),
      tag(18, Buffer.from(`/${folder}/${file}`)),
      tag(19, Buffer.from(`/Volumes/${disk}`)),
      u16(0xffff, 0),
    ])
  return Buffer.concat([Buffer.alloc(4), u16(parts.length + 8, 2), parts])
}
type Plist = Record<string, string | number | boolean | Buffer>
function plist(of: Plist): Buffer {
  const one = (v: Plist[string]) =>
    typeof v === 'string'
      ? `<string>${v}</string>`
      : typeof v === 'boolean'
        ? `<${v}/>`
        : typeof v === 'number'
          ? `<${Number.isInteger(v) ? 'integer' : 'real'}>${v}</${Number.isInteger(v) ? 'integer' : 'real'}>`
          : `<data>${v.toString('base64')}</data>`
  const inside = Object.entries(of)
    .map(([k, v]) => `<key>${k}</key>${one(v)}`)
    .join('')
  return run(
    ['plutil', '-convert', 'binary1', '-o', '-', '-'],
    `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>${inside}</dict></plist>`,
  )
}
export type Row = { of: string; what: string; kind: 'blob' | 'long' | 'type'; data: Buffer }

/** The hidden file itself: blocks whose size is a power of two, one of which holds the rows, in order. */
export function store(rows: Row[]): Buffer {
  const low = (r: Row) => `${r.of.toLowerCase()}\0${r.what}`,
    sorted = [...rows].sort((a, b) => (low(a) < low(b) ? -1 : 1)),
    leaf = Buffer.concat([
      u32(0, sorted.length),
      ...sorted.flatMap((r) => [
        u32(r.of.length),
        wide(r.of),
        Buffer.from(r.what + r.kind),
        ...(r.kind === 'blob' ? [u32(r.data.length)] : []),
        r.data,
      ]),
    ]),
    // where each block lies, and how large it is as a power of two: the list of blocks, the tree, its only leaf
    power = Math.max(12, Math.ceil(Math.log2(leaf.length))),
    blocks: [number, number][] = [
      [2048, 11],
      [32, 5],
      [1 << power, power],
    ],
    taken = [[0, 5], ...blocks],
    free: number[][] = Array.from({ length: 32 }, () => [])
  const split = (at: number, p: number) => {
    const inside = taken.filter(([a, q]) => a < at + 2 ** p && a + 2 ** q > at)
    if (!inside.length) return void free[p].push(at)
    if (inside.some(([a, q]) => a === at && q === p)) return
    split(at, p - 1)
    split(at + 2 ** (p - 1), p - 1)
  }
  split(0, 31)
  const list = Buffer.concat([
    u32(blocks.length, 0),
    u32(...Array.from({ length: 256 }, (_, i) => (blocks[i] ? blocks[i][0] | blocks[i][1] : 0))),
    u32(1),
    Buffer.from('\x04DSDB'),
    u32(1),
    ...free.map((f) => u32(f.length, ...f)),
  ])
  const all = Buffer.alloc((1 << power) * 2)
  Buffer.concat([Buffer.from('Bud1'), u32(2048, 2048, 2048)]).copy(all)
  u32(2, 0, sorted.length, 1, 4096).copy(all, 32)
  list.copy(all, 2048)
  leaf.copy(all, 1 << power)
  return Buffer.concat([u32(1), all])
}
/** `stage` = a folder with the app and the way to Applications; `cover` = the picture of the window. */
export function dmg(name: string, stage: string, cover: string | null, icon: string, to: string) {
  const own = mkdtempSync(join(tmpdir(), 'backlot-dmg-')),
    [raw, mount] = [join(own, 'raw.dmg'), join(own, 'disk')]
  if (cover) {
    mkdirSync(join(stage, '.background'), { recursive: true })
    copyFileSync(cover, join(stage, '.background/back.tiff'))
  }
  copyFileSync(icon, join(stage, '.VolumeIcon.icns'))
  run(['hdiutil', 'create', '-volname', name, '-srcfolder', stage, '-fs', 'HFS+', '-format', 'UDRW', raw])
  // not shown on the desktop, and in a folder of our own
  run(['hdiutil', 'attach', raw, '-nobrowse', '-noautoopen', '-mountpoint', mount])
  try {
    // "this disk has an icon of its own"
    run(['xattr', '-wx', 'com.apple.FinderInfo', `${'00'.repeat(8)}0400${'00'.repeat(22)}`, mount])
    writeFileSync(join(mount, '.DS_Store'), store(windowRows(mount, name, !!cover)))
  } finally {
    run(['hdiutil', 'detach', mount, '-force'])
  }
  run(['hdiutil', 'convert', raw, '-format', 'UDZO', '-imagekey', 'zlib-level=9', '-ov', '-o', to])
  rmSync(own, { recursive: true, force: true })
}
export const windowRows = (mount: string, name: string, cover: boolean): Row[] => [
  {
    of: '.',
    what: 'bwsp',
    kind: 'blob',
    data: plist({
      WindowBounds: `{{260, 180}, {${SIZE[0]}, ${SIZE[1] + BAR}}}`,
      ContainerShowSidebar: false,
      ShowPathbar: false,
      ShowSidebar: false,
      ShowStatusBar: false,
      ShowTabView: false,
      ShowToolbar: false,
      SidebarWidth: 0,
    }),
  },
  {
    of: '.',
    what: 'icvp',
    kind: 'blob',
    data: plist({
      viewOptionsVersion: 1,
      backgroundType: cover ? 2 : 1,
      ...(cover && { backgroundImageAlias: alias(name, mount, '.background', 'back.tiff') }),
      backgroundColorRed: 1,
      backgroundColorGreen: 1,
      backgroundColorBlue: 1,
      arrangeBy: 'none',
      gridOffsetX: 0,
      gridOffsetY: 0,
      gridSpacing: 100,
      iconSize: ICON,
      labelOnBottom: true,
      scrollPositionX: 0,
      scrollPositionY: 0,
      showIconPreview: true,
      showItemInfo: false,
      textSize: 13,
    }),
  },
  { of: '.', what: 'icvl', kind: 'type', data: Buffer.from('icnv') },
  { of: '.', what: 'vSrn', kind: 'long', data: u32(1) },
  ...Object.entries({ [`${name}.app`]: [170, 262], Applications: [490, 262] }).map(([of, [x, y]]): Row => ({
    of,
    what: 'Iloc',
    kind: 'blob',
    data: u32(x, y, 0xffffffff, 0xffff0000),
  })),
]

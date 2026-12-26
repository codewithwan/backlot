/// <reference path="./looks.d.ts" />
/** A game in our own engine: no browser, no web page. The same rules, the same world and the same menus as in the Studio.
    Whoever writes a start of their own imports 'backlot/native/web' first, and calls `play` last. */
import { doc, room } from './web'
import { timers } from './ground'
import * as THREE from 'three'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import sheet from 'looks'
import { carry } from '../kit/door'
import { native } from './engine'
import { type Job, Painter } from './painter'
import type { Element } from './page/element'
import { worlds } from './page/fiber'
import { Hands } from './page/input'
import { Page } from './page/page'

export type Game = {
  app: ReactNode
  /** What lies behind the world. Without it: the background of its scene. */
  back?: () => THREE.Color
  /** Things that only appear later, shown to the graphics card once before anybody plays, so that no picture has to wait for them. */
  samples?: () => Iterable<THREE.Object3D>
  /** Everything is ready, and the splash is about to lift. */
  ready?: () => void
  /** A moment in which nobody notices a slower picture, such as an open menu. */
  calm?: () => boolean
}
type Seen = { x: number; y: number; w: number; h: number }
/** Pictures that go wrong one after the other before the game gives up. */
const ENOUGH = 120

export function play(game: Game) {
  const page = new Page(doc, sheet),
    hands = new Hands(doc, page),
    painter = new Painter(),
    back = new THREE.Color(),
    root = doc.createElement('div')
  root.setAttribute('id', 'root')
  doc.elementFromPoint = (x, y) => page.at(x, y)
  doc.body.appendChild(root)
  flushSync(() => createRoot(root as unknown as HTMLElement).render(game.app))

  const run = { going: null as Generator<number> | null, tidied: 0, failed: 0 }
  /** Bit by bit, and says how far it is. The engine asks until it hears 1, while it shows the splash. */
  function load(w: number, h: number, scale: number): number {
    Object.assign(room, { w, h, scale })
    timers()
    run.going ??= steps(game, painter, () => frame(1 / 60, room.w, room.h, room.scale))
    const s = run.going.next()
    return s.done ? 1 : Math.min(0.99, s.value)
  }
  function paint(secs: number) {
    const seen = move(page, secs),
      holes = page.update(native.now()),
      behind = game.back?.() ?? worlds.values().next().value?.state.gl.shots[0]?.scene.background
    if (behind instanceof THREE.Color) back.copy(behind).convertLinearToSRGB()
    painter.paint(jobs(page, holes, seen, room.scale), back)
    for (const w of worlds.values()) Object.assign(w.state.gl.info.render, painter.drawn)
  }
  function frame(secs: number, w: number, h: number, scale: number) {
    if (room.w !== w || room.h !== h) {
      Object.assign(room, { w, h })
      dispatchEvent({ type: 'resize' } as Event)
    }
    room.scale = scale
    timers()
    tidy(run, game)
    page.size(w, h, scale, room.touch)
    try {
      paint(secs)
      run.failed = 0
    } catch (e) {
      if (!run.failed) console.error(e)
      // one bad picture is nothing; when none comes any more, it is better to say so than to stand still
      if (++run.failed >= ENOUGH) throw e
    }
  }
  // `shows` is for a walk through the menus, see build/walk.ts
  Object.assign(globalThis, {
    ...{ load, frame, input: (kind: string, ...a: never[]) => input(hands, kind, a) },
    ...{ carry: () => carry.now(), shows: (el: Element) => page.shown(el) },
  })
}
function* steps(game: Game, painter: Painter, frame: () => void) {
  // the game is read, and its world is made
  for (let i = 0; !worlds.size && i < 200; i++) yield 0.1
  yield 0.35
  for (const k of [0.5, 0.6]) {
    frame()
    yield k
  }
  const [world] = worlds.values()
  if (world) {
    // a world of its own, see kit/world.tsx, or the one that React fills
    const { scene, camera } = world.state.gl.shots[0] ?? world.state
    painter.warm(scene, camera)
    yield 0.75
    let k = 0.75
    for (const one of game.samples?.() ?? []) {
      painter.warm(one, camera)
      yield (k += 0.05)
    }
  }
  game.ready?.()
}
/** Moves every world on that is shown, and says what has to be drawn in it. */
function move(page: Page, secs: number) {
  const seen = new Map<Element, Seen>()
  for (const [el, w] of worlds) {
    const [x, y, wide, high] = page.rect(el)
    if (!wide || !high) continue
    seen.set(el, { x, y, w: wide, h: high })
    if (!w.still) w.step(secs, wide, high)
  }
  return seen
}
function jobs(page: Page, holes: Element[], seen: Map<Element, Seen>, scale: number): Job[] {
  const list: Job[] = [{ menu: 0 }],
    whole = (s?: Seen) => !!s && s.x <= 0 && s.y <= 0 && s.w >= room.w && s.h >= room.h,
    // nothing is seen behind a world that fills the window
    from = holes.reduce((last, el, i) => (whole(seen.get(el)) ? i : last), -1)
  holes.forEach((el, i) => {
    const w = worlds.get(el),
      s = seen.get(el)
    if (w && s && i >= from)
      for (const { scene, camera, at } of w.state.gl.shots) {
        // three.js counts from the lower edge
        const [x, y, wide, high] = at ? [at[0], s.h - at[1] - at[3], at[2], at[3]] : [0, 0, s.w, s.h],
          p = (n: number) => Math.max(0, Math.round(n * scale))
        list.push({
          scene,
          view: { camera, x: p(s.x + x), y: p(s.y + y), w: p(wide), h: p(high) },
          front: i > 0,
          dark: page.bright(el) < 0.01,
          soft: i === from ? w.state.gl.soft : null,
        })
      }
    list.push({ menu: i + 1 })
  })
  return list
}
/** Clears up once in a while, preferably when nobody sees that a picture took a little longer. */
function tidy(run: { tidied: number }, game: Game) {
  const since = native.now() - run.tidied
  if (since < 20000 || (since < 180000 && !game.calm?.())) return
  native.tidy()
  run.tidied = native.now()
}
/** What the window reports. See `Input` in engine/src/script.rs. */
function input(hands: Hands, kind: string, a: never[]) {
  const [p, q, r, x, y] = a as unknown as [number, number, boolean, number, number]
  if (kind === 'key') hands.key(...(a as unknown as [string, boolean, boolean]))
  else if (kind === 'text') hands.text(p as unknown as string)
  else if (kind === 'wheel') hands.wheel(p)
  else if (kind === 'point') {
    room.touch ||= r
    hands.point(p, q, r, x, y)
  } else if (kind === 'seen') {
    doc.hidden = !p
    doc.dispatchEvent({ type: 'visibilitychange' })
  } else if (!p) {
    hands.drop()
    dispatchEvent({ type: 'blur' } as Event)
  }
}

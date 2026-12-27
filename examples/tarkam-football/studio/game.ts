/** A match by itself: nobody plays it, so that one can look at every moment of it from every side. */
import type { Made } from 'backlot/studio'
import * as THREE from 'three'
import { sends, up } from '../src/match/air'
import type { Match } from '../src/match/match'
import { Show } from '../src/world/show'
import { frame } from './frame'

/** Puts everybody where something is about to happen. */
function stage(g: Match, moment: string): (() => void) | undefined {
  const of = (id: string) => g.men.find((m) => m.who.id === id)!,
    begin = () => Object.assign(g, { phase: 'play', t: 0, owner: null }),
    d = g.dir(0),
    /** The others are so far down the field that they can not spoil it. */
    away = (but: unknown[], z: number) => g.men.filter((q) => !q.keeper && !but.includes(q)).forEach((q, i) => Object.assign(q, { x: (i % 2 ? 1 : -1) * (2 + i * 0.7), z: d * z }))
  if (moment === 'throwin') {
    begin()
    g.last = of('jali')
    g.ball.put(-8.7, d * 3)
    g.ball.vx = -5
  } else if (moment === 'corner' || moment === 'goalkick') {
    begin()
    g.last = of(moment === 'corner' ? 'jali' : 'epen')
    g.ball.put(-5, d * 11)
    g.ball.vz = d * 5
  } else if (moment === 'offside') {
    begin()
    Object.assign(of('ujang'), { x: 0, z: d * 1, face: d < 0 ? Math.PI : 0 })
    Object.assign(of('epen'), { x: -3, z: d * 8.4 })
    g.ball.put(0, d * 1.4)
    g.give(of('ujang'))
    g.pass(of('ujang'), of('epen'), true)
  } else if (moment === 'goal') {
    begin()
    const m = of('ujang')
    Object.assign(m, { x: 1.5, z: d * 9.4, face: d < 0 ? Math.PI : 0 })
    Object.assign(of('cecep'), { x: -1.5, off: 1 })
    g.ball.put(1.5, d * 9.7)
    g.give(m)
    g.shoot(m, 0.7, 0.4)
  } else if (moment === 'overhead' || moment === 'header') {
    begin()
    const m = of('ujang'),
      high = moment === 'overhead',
      T = 0.95,
      z = d * (high ? 6.6 : 8.2)
    // with his back to the goal there is only one way
    Object.assign(m, { x: -0.5, z, face: d < 0 === high ? 0 : Math.PI })
    away([m], -6)
    g.ball.put(6, z, 0.4)
    Object.assign(g.ball, sends(g.ball, [-0.5, high ? 1.12 : 1.54, z], T))
    return () => {
      // he waits for it
      if (!m.doing && !g.owner && g.ball.x > 0.4) Object.assign(m, { x: -0.5, z, vx: 0, vz: 0, face: d < 0 === high ? 0 : Math.PI })
      up(g, m, true, 1)
    }
  } else if (moment === 'dribble' || moment === 'sombrero') {
    begin()
    const [m, q] = [of('ujang'), of('jali')]
    away([m, q], -9)
    Object.assign(m, { x: 0, z: 0, vz: d * 3, face: d < 0 ? Math.PI : 0 })
    Object.assign(q, { x: 0.1, z: d * 2.6, face: d < 0 ? 0 : Math.PI })
    g.ball.put(0, d * 0.35)
    g.give(m)
    let done = false
    return () => {
      if (done || g.owner !== m || m.far(q.x, q.z) > 1.5) return
      done = true
      g.trick(m, null, moment === 'sombrero' ? 'flick' : 'croqueta')
    }
  } else if (moment === 'fall') {
    begin()
    const [m, q] = [of('ujang'), of('jali')]
    away([m, q], -9)
    Object.assign(m, { x: 0, z: 0, vz: d * 4, face: d < 0 ? Math.PI : 0 })
    Object.assign(q, { x: -1.2, z: d * 1.6 })
    g.ball.put(0, d * 0.35)
    g.give(m)
    g.win(q, m, true)
  } else if (moment === 'save' || moment === 'special') {
    begin()
    const m = of('ujang')
    Object.assign(m, { x: 1.5, z: d * (moment === 'save' ? 4.4 : -1), face: d < 0 ? Math.PI : 0 })
    g.ball.put(1.5, m.z + d * 0.35)
    g.give(m)
    if (moment === 'save') g.shoot(m, -0.75, 0.6)
    else {
      g.powers[0] = 1
      g.special(m)
    }
  }
}
/** Where it happens: x, how far towards the goal, and how large a piece of the field one looks at. */
const PLACE: Record<string, [x: number, ahead: number, size: number]> = {
  throwin: [-7, 3, 3.4],
  corner: [-3, 9.5, 5],
  goalkick: [-2, 9.5, 5],
  offside: [-1.5, 6, 6],
  save: [0.6, 8.6, 3.4],
  special: [1.2, 1, 3.4],
  goal: [0.6, 9, 3.6],
  overhead: [-0.4, 7.4, 3.2],
  header: [-0.4, 8.6, 3],
  dribble: [0, 1.4, 2.2],
  sombrero: [0, 1.6, 2.6],
  fall: [0, 1, 2.2],
}
/** The match as players see it, with the camera close to what happens. */
export function game(moment: string): Made {
  const leather = moment === 'leather',
    show = new Show(),
    street = show.begin({ kind: leather ? 'leather' : 'plastic', wear: leather ? 'kit' : 'daily', hero: 'ujang', alone: true, seed: 5 }),
    // it is filmed by whoever looks
    camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 1000),
    helps = stage(street.match, moment),
    [x, ahead, size] = PLACE[moment] ?? [0, 0, 9]
  frame(show.scene, [x, size * 0.32, ahead * street.match.dir(0), size])
  return {
    object: show.scene,
    film: () => show.grade,
    step: (secs) => {
      helps?.()
      show.step(secs, camera)
    },
  }
}

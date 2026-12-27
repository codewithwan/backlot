/** A player by himself. He runs on the spot, and the ground under him goes back as fast as he would go: so it shows whether a foot slides. */
import type { Made } from 'backlot/studio'
import * as THREE from 'three'
import type { Outfit } from '../src/world/looks'
import { type Act, ACTS } from '../src/world/moves/acts'
import { WITH_BALL } from '../src/world/moves/skills'
import { type Move, Player } from '../src/world/player'

const STONES = 26,
  REACH = 1.15
/** Small stones that come in front, go by under him, and are gone behind. They grow and shrink at both ends. */
function strip() {
  const g = new THREE.DodecahedronGeometry(0.018, 0),
    mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#8d6a48', roughness: 1 }), STONES),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion()
  mesh.userData.lens = false
  mesh.frustumCulled = false
  return {
    mesh,
    put(went: number) {
      for (let i = 0; i < STONES; i++) {
        const x = Math.sin(i * 12.9898) * 43758.5453,
          y = x - Math.floor(x),
          k = (((i / STONES - went / (REACH * 2)) % 1) + 1) % 1,
          s = Math.min(1, Math.min(k, 1 - k) * 7) * (0.6 + y * 0.8)
        m.compose(new THREE.Vector3((y - 0.5) * 1.1, 0.002, (k - 0.5) * 2 * REACH), q, new THREE.Vector3(s, s * 0.6, s))
        mesh.setMatrixAt(i, m)
      }
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
/** What he does in a match, with its name for the Studio: he runs, and does it again and again. */
export const IN_PLAY = [
  ['shoot', 'Shoot on the run'],
  ['pass', 'Pass'],
  ['poke', 'Win the ball'],
  ['slide', 'Sliding tackle'],
  ['trip', 'Trip'],
  ['stepover', 'Skill: step over'],
  ['croqueta', 'Skill: quick feet'],
  ['roulette', 'Skill: spinning top'],
  ['flick', 'Skill: sombrero, over his head'],
  ['chest', 'Chest control'],
  ['thigh', 'Thigh control'],
  ['nod', 'Header'],
  ['overhead', 'Overhead kick'],
  ['flip', 'Celebration flip'],
  ['dive', 'Keeper dives'],
  ['scoop', 'Keeper catches'],
] as const
/** Nobody sees these. They sit on his bones and tell Lens how head, hands and feet move, because a body with bones is one piece to it. */
const UNSEEN = new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }',
    fragmentShader: 'void main() { discard; }',
  }),
  MARK = new THREE.BoxGeometry(0.16, 0.16, 0.16)
const WAITS = new Set<Act>(['dive', 'scoop', 'overhead', 'flip', 'nod', 'flick', 'chest', 'thigh'])
const smooth = (k: number) => k * k * (3 - 2 * k)
export const alone =
  (id: string, wear: Outfit = 'kit') =>
  (moment: string): Made => {
    const does = moment in ACTS ? (moment as Act) : null,
      waits = !!does && WAITS.has(does),
      p = new Player(id, does ? (waits ? 'stand' : does! in WITH_BALL ? 'dribble' : 'run') : (moment as Move), wear),
      object = new THREE.Group(),
      stones = strip()
    object.add(p.object, stones.mesh)
    for (const n of ['head', 'chest', 'hips', 'handL', 'handR', 'footL', 'footR', 'tuft'] as const) {
      const mark = new THREE.Mesh(MARK, UNSEEN)
      mark.name = n
      // shadows are on already, so the Studio leaves them as they are
      mark.castShadow = false
      p.bone(n).add(mark)
    }
    if (wear === 'daily') p.ball.use('plastic')
    let went = 0,
      t = 1.2,
      n = 0
    // he is in the middle of it when somebody looks
    if (moment !== 'kick' && moment !== 'cheer') for (let i = 0; i < 60; i++) p.step(1 / 60)
    stones.put(0)
    return {
      object,
      step(secs) {
        went += p.pace * secs
        t += secs
        if (does && t > Math.max(1.8, ACTS[does].secs + 0.5)) {
          t = 0
          p.act(does, { left: !!(n++ % 2) })
        }
        if (does === 'roulette') p.object.rotation.y = p.acting ? -Math.PI * 2 * smooth(p.acting.t / ACTS.roulette.secs) * (n % 2 ? 1 : -1) : 0
        p.step(secs)
        stones.put(went)
      },
    }
  }

# Craft

How to make something people want to look at twice. Read the part you need before you make it, and go through its list before you put it up.

## First, three questions

1. **What is the one thing somebody should feel or see here?** Everything that does not help it goes.
2. **What is it like in reality?** Look up how the animal walks, how the machine is built, how the light falls at that hour. Real things have reasons; invented ones look invented.
3. **Which style?** Shapes, colours and light follow one decision for the whole game. Write it into the game's `CLAUDE.md` in three lines, and never mix two.

## Shape

- **The outline comes first.** Fill it black in your mind: is it still clear what it is? If not, change the shape, not the colour.
- Large, middle, small: one large form, a few middle ones, small ones only where the eye should stay. Even detail everywhere looks like noise.
- Nothing is a plain box, ball or cylinder in the end. Bend it, taper it, round its edges (`CapsuleGeometry`, `LatheGeometry` with a curve, a geometry whose points you move). Edges catch light only when they are round.
- **Things are attached.** A hat has a band, a bag has a strap, a wheel has an axle. Nothing floats, nothing sticks through something else. Turn it in the Studio at its widest movement and look from behind.
- Two surfaces never lie in the same place: they flicker. Leave a gap, or cut one out of the other.
- Repeated things differ: size, turn, colour by a few percent, from a number that is the same every time.
- A model from Blender comes in with `model()`: shapes, colours, PNG pictures, bumps, bones, recorded movement.

## Light

Light does more for a picture than any detail.

```ts
import { shadows, sky, Sun } from 'backlot'

const { dome, picture } = sky({ top: '#3f8fd6', horizon: '#d5eef7', sun: { from: [6, 7, 5] } })
scene.environment = picture                     // smooth things show the sky
scene.environmentIntensity = 0.45
scene.fog = new THREE.Fog('#d5eef7', 40, 190)   // the colour of the horizon, so the far end is never seen
const sun = new Sun({ from: [6, 7, 5], around: 16 })
scene.add(dome, sun, new THREE.HemisphereLight('#e4f5ff', '#8f9a6a', 0.5))
shadows(robot)                                  // throws a shadow, and is shaded
sun.follow(robot.position)                      // in every step: sharp around the player
```

- **One main light** from the side and above, never from behind the camera. Its shadows tie things to the ground.
- **Warm against cool**: a warm sun and a cool sky, or the other way round at night. Shadows are never grey, they have the colour of the sky.
- If everything is bright, nothing is. Keep the sky light and the main light about three to one.
- Something that glows needs surroundings that are darker than it. `<View glow={0.3}>` lets it shine.
- Water, ice, polished floors: `mirror(mesh, { strength: 0.5, ripple: 0.6 })`. One or two in sight at most.
- Skin and leaves: `soft(material)`. A figure that drowns in its background: `rim(material)`. A sky that burns out white: `<View tone={0.6}>`.
- What these things are called, and which one mends what: [Words of the trade](TERMS.md).

## Colour

- Three to five colours for a place: one for most of it, one beside it, one small and strong for what matters. Give the strong one only to what the player should find.
- Take the strength out of the background. The figure has the clearest colour and the strongest contrast in the picture.
- Colours belong into `values.json`, so they can be tuned while looking.

## Movement

This is where most things look dead. Nothing in life starts or stops at once, and nothing moves in one piece.

- **Before, during, after.** It draws back a little, goes fast, overshoots, settles. Even a door does.
- **Parts follow each other.** The hips turn first, then chest, head, arms, and what hangs from them last. Give each part the same curve a little later (0.05 to 0.15 s).
- **Weight.** Heavy is slow to begin and slow to stop. When it lands it folds, and the feet stay where they are.
- **Feet do not slide**: the length of a step times steps in a second is the speed. Change them together.
- **Never quite still.** It breathes, shifts its weight, looks around, not all at the same beat: use lengths that do not fit into each other (2.2 s and 3.1 s).
- Ease with `to + (now - to) * Math.exp(-pace * secs)`: the same at 30 and at 144 pictures a second. Never a fixed share per picture.
- Never set a position or an angle at once where somebody can see it. Glide there, or do it while it is hidden.
- Things do not pop into view: they grow in fog, come around a corner, or were there all along.
- Recorded movement: `const m = new Moves(await model('/assets/fox.glb')); m.play('run')`, and `m.step(secs)`. It glides from one to the next.

Look at it with `film`, then at a tenth of the speed. "jumps" and "stops" in the verdict are almost always real faults.

## Camera

- It has weight too: it follows with a delay, looks a little ahead, and does not take over every bump.
- It never goes through a wall or a tree. Pull it in, and bring it back out slowly.
- Lower and nearer makes things large and close. High and far is a map. Change it for a reason.
- Shake is for one large moment, short, and fading. Most things need none.

## Feel

- **Everything the player does is answered at once**, in the next picture: movement, sound, or both. The long part of an action comes after the answer.
- Forgive: a jump pressed just before landing counts, and so does one just after the edge (0.1 s).
- One action, several small answers: a crystal turns faster, shoots up, sounds, and the number moves. None of them is loud.
- Do not explain. Build the first minute so that the right thing is the obvious thing to try.

## Sound

- Every touch, step, landing and button has one, short and dry. Vary height and loudness by a few percent, or the third time hurts.
- Quieter than you think. The place has a bed of its own (wind, water, a room); music comes and goes.
- You cannot hear it: `sounds` measures length, loudness, clicks and cut ends. Whether it is right is for the person, so put it up.

## Menus

- Few words, one main button, real pictures of the game instead of symbols nobody knows. How to make and judge icons, a logo and a HUD: the skill `hud`.
- Large enough at 844x390, readable over the brightest place in the game.
- They move like the rest of the game: a short glide in, a shorter one out, 0.12 to 0.25 s.

## Speed

- A thing that is there a hundred times is one `InstancedMesh`. Shapes and materials are shared, not made anew.
- No new objects in `step`: make vectors once and use them again.
- Shadows draw everything a second time, each mirror once more. Small far things need `castShadow = false`.
- `backlot look` prints how long the script takes for a picture. At 60 a second there are 16 ms for everything; stay under 6.

## Before you put it up

- [ ] From the front, the side, behind, above, near and far: nothing floats, sticks through or flickers
- [ ] Its film shows no jump and no dead stop, and it begins and ends softly
- [ ] Beside the other things of the game it belongs to the same world
- [ ] In the running game, in the real engine (`look`), at the place where the player sees it
- [ ] `check` passes
- [ ] You would show it to somebody you want to impress

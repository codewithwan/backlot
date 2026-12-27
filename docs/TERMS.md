# Words of the trade

People who make pictures have a word for everything. Somebody who only wants a game that looks good does not need to know them: they say "it looks like plastic", and whoever builds it has to know that this is called roughness. This page goes both ways. **Whoever builds answers in plain words, and puts the word of the trade in brackets once.**

`Tarkam Football` uses all eleven of the first table, and `examples/gallery` has one of each in a small room.

## Light and surfaces

| | The word | What it does, in one line | What people say when it is missing |
|---|---|---|---|
| 1 | **Procedural noise** | Chance that is soft, worked out by a formula: spots, clouds, shores. Nothing repeats | "It looks like a pattern", "every puddle is a circle", "I see the same spot again and again" |
| 2 | **Bump mapping** (normal map) | A flat thing takes light as if it had cracks, weave or grain | "It is too smooth", "the ground is just a colour", "the ground is completely flat" |
| 3 | **Roughness map** | Says for every spot whether it is dull like cloth or shiny like a wet eye | "Everything looks like plastic", "like a toy out of a box" |
| 4 | **Ambient occlusion** | It is darker where little light gets in: under a chin, between fingers, where a wall meets the ground | "It floats", "it looks pasted on", "it does not really stand there" |
| 5 | **Directional shadow** | The sun comes from one side, and everything throws a shadow that way | "It has no weight", "where is the sun?", "nothing has a shadow" |
| 6 | **Subsurface scattering** | Light goes a little way into skin, wax and leaves, and comes out warm | "The skin is dead", "they look like dolls", "the faces look like rubber" |
| 7 | **Planar reflection** | Something flat shows what stands before it: puddles, a polished floor | "The water is just blue paint", "there is no sky in the river" |
| 8 | **Fresnel rim** | A thin light along the outline, so a figure comes off its background | "I cannot see the player", "everything melts into the background" |
| 9 | **Distance fog** | What is far takes the colour of the air | "The world just ends", "it is all equally sharp", "it does not look far away" |
| 10 | **Emissive bloom** | What shines, shines into its surroundings: lamps, fire, the sun on water | "The lamps are only yellow balls", "the lamp does not shine" |
| 11 | **ACES tone mapping** | The curve of a film: bright colours glow out softly instead of being cut off white | "The sky is burnt", "the colours scream", "it is too bright to look at" |

How each one is done here:

| | In Backlot | When not |
|---|---|---|
| 1 | A function from place to number, the same every time. Use one for the look and for the rules, so a ball stops where the water is seen | Where somebody has to recognise a place |
| 2 | `normalMap` on a material, as a PNG or worked out at the start | On things as small as a thumb: nobody sees it, and it flickers |
| 3 | `roughnessMap` (green), `metalnessMap` (blue) | One value for the whole thing is often enough |
| 4 | Baked into the colour picture, or `aoMap`. On the ground: one picture with soft dark spots below everything that stands there | Not on top of real shadows as strong as they are |
| 5 | `new Sun({ from, around })` and `shadows(object)`. Things that never move: baked into one picture | More than one sun that throws shadows |
| 6 | `soft(material, { color, strength })`; the red of its `roughnessMap` says where | Cloth, stone, metal |
| 7 | `mirror(mesh, { strength, ripple, without })`. `without` leaves small things out, because everything else is drawn a second time | More than two in sight |
| 8 | `rim(material, { color, strength, narrow })` in the colour of the sky | On everything: then nothing stands out |
| 9 | `scene.fog = new THREE.Fog(colour of the horizon, near, far)` | In a small room |
| 10 | A `MeshBasicMaterial`, or `emissive`, and `<View glow={0.3}>`. Around it must be darker than it is | By daylight, except on water |
| 11 | `<View tone={0.6} exposure={1}>`, 0 to 1. Colours get a little calmer: look at them again afterwards | A flat, drawn style where a colour has to be exactly that one |

**The order that pays off:** 5 and 4 first, because they tie things to the ground. Then 9 and 11, because they hold the picture together. Then 3, 2 and 6 for the surfaces. 7, 8 and 10 last, for one thing that matters.

## Movement

| The word | In plain words | What people say when it is missing |
|---|---|---|
| **Anticipation** | It draws back before it goes | "He kicks out of nowhere", "the kick comes without a warning" |
| **Follow-through** | It goes on a little after the moment, and hangs behind | "Stiff", "it stops dead" |
| **Easing** | Nothing starts or stops at once | "Like a robot" |
| **Blending** | One movement melts into the next | "It jumps", "it is choppy" |
| **Inverse kinematics** | The hand goes to the ball and the arm follows, not the other way round | "The ball is not in his hands", "the ball hangs in the air" |
| **Foot sliding** | The feet go at another speed than the ground | "He skates", "it slides over the floor" |
| **Contact frame** | The one picture where foot and ball touch. Everything is timed to it | "The ball leaves too late", "the ball does not follow the foot" |
| **Hit stop** | Everything stands still for a blink when it counts | "It has no force", "I do not feel the hit" |
| **Skinning, bones** | A skeleton inside moves the skin. Without one, only the whole body can turn | "They stand there like ghosts", "they are wrapped in cloth" |

## Menus and what lies over the game

| The word | In plain words |
|---|---|
| **HUD** | What lies over the game while one plays: score, health, map, buttons |
| **Safe area** | The part of a window that no edge, notch or thumb covers |
| **Responsive** | It rearranges itself for the window, and is not only made smaller |
| **Hierarchy** | The eye knows what comes first, because one thing is larger and has the strong colour |
| **States** | One button looks different when it can be pressed, is pressed, is chosen, or is locked |
| **Flow** | Which screen leads where, and by which button |
| **Call to action** | The one button most people came for |

## Speed

| The word | In plain words | What people say |
|---|---|---|
| **Frame time** | How long one picture takes. 16 ms are 60 in a second | "It stutters", "it is choppy", "it lags" |
| **Draw call** | One order to the graphics card. A thousand small ones are slower than one large one | |
| **Instancing** | A hundred things that look alike, in one order | |
| **Level of detail** | What is far away is made simpler | |
| **Baking** | Worked out once beforehand and kept in a picture | |

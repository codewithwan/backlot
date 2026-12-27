---
name: sound
description: Finds out which sounds this game needs, makes one for each with the ElevenLabs CLI, evens them out, and plays them at the right moment. Use when something is silent, sounds wrong, too loud or always the same, and when somebody asks which sounds would fit.
---

1. **Go through one minute of the game** and write down everything that touches, starts, ends or answers. Each gets one short sound; the place gets a bed that goes round (wind, rain, a village). Begin with the ones heard most.
2. **Write the wishes into one file**, `tools/sfx.json`: a name, how long, and what it is in one sentence: the thing, the material, how near, how it ends. Say what must not be in it: "no voices, no music". Never a name of a person, a brand or this project.
3. **Say what it will cost before you spend it.** ElevenLabs takes about 10 credits for a second. `elevenlabs user subscription get` says what is left. The person signs in themself: `elevenlabs auth login`.
4. **Make one of each**: `elevenlabs text-to-sound-effects convert --text ... --duration-seconds ... --output ...`; a bed with `--loop true --model-id eleven_text_to_sound_v2`. Keep what came out as it was, outside of git.
5. **Even them out** with `ffmpeg`: silence at the start goes, the end dies away and is not cut, all are equally loud. MP3 into `public/assets/sounds`.
6. **`sounds` measures them**: a length near what was asked, no silence, no click. A sound much shorter than its wish was cut too hard.
7. **Play them** in one place (`src/world/hear.ts`): what happened goes in, a sound comes out. Each time a little higher or lower, never the same one twice within a blink, loudness in `values.json`. Wake the sound at the first press, and give the person a button to turn it off.

You cannot hear. Say so, and put them up with `review_show`, with what each one is for.

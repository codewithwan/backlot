/** The screens of a game and the ways between them, with a picture of each from the real engine. */
import { changed, readScreens, shoot, taken } from '../build/screens'
import { flow, inWords, SIZES, wayTo } from '../studio/screens'
import type { Deed } from './deed'

const list: Deed = {
  name: 'screens',
  about:
    'The screens of the game: how one gets to each, where it leads, and which have a picture. A game names them in a JSON file, `screens` in backlot.json; the person sees them as a flow in the room Screens.',
  ...{ asks: {}, does: 'reads' },
  run(p) {
    const { screens, wrong } = readScreens(p),
      pictures = taken(p, screens),
      since = changed(p),
      { arrows } = flow(screens)
    const tell = (id: string) =>
      arrows
        .filter((a) => a.from === id)
        .map((a) => `  ${a.by.join(' or ') || 'leads'} > ${a.to}`)
        .join('\n')
    return {
      text:
        [
          ...wrong,
          ...screens.flatMap((s) => {
            const own = pictures.filter((q) => q.screen === s.id),
              old = own.filter((q) => q.at < since).length
            return [
              `${s.id}: ${s.name}${s.about ? `, ${s.about}` : ''} (${s.byHand ? `by hand: ${s.byHand}` : `${own.length} pictures`}${old ? `, ${old} from before the last change` : ''})`,
              `  way: ${wayTo(screens, s).map(inWords).join(', ') || 'the start'}`,
              tell(s.id),
            ].filter(Boolean)
          }),
        ].join('\n') ||
        'this game names no screens yet: write them into studio/screens.json and name that as "screens" in backlot.json, see docs/STUDIO.md',
      data: { screens, wrong, pictures, changed: since },
      bad: wrong.length > 0,
    }
  },
}
const take: Deed = {
  name: 'screens_look',
  about:
    'Takes the pictures of the screens anew, from the real engine and without a window, at 844x390, 1024x600, 1280x800 and 2560x1080. Says where one could not get to a screen, and measures each: buttons outside the window, too small or on top of each other, text nobody can read.',
  asks: {
    ids: { kind: 'strings', about: 'Only these screens. Without it: all.' },
    sizes: { kind: 'strings', about: `Only these window sizes, such as ${Object.keys(SIZES)[0]}.` },
  },
  ...{ does: 'reads', slow: true },
  async run(p, { ids, sizes }, say) {
    const shots = await shoot(p, { ids: ids as string[], sizes: sizes as string[] }, say),
      wrong = shots.filter((s) => s.wrong || s.faults.length)
    return {
      text: [
        ...shots.map((s) => [s.file, s.wrong, ...s.faults].filter(Boolean).join('\n  ')),
        `${shots.length} taken${wrong.length ? `, ${wrong.length} not right` : ''}`,
      ].join('\n'),
      data: shots,
      bad: wrong.length > 0,
      ...(shots.length === 1 && !wrong.length && { picture: shots[0].file }),
    }
  },
}
export const SCREENS = [list, take]

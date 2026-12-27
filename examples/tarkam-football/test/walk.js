// A walk through the game in the real engine, without a window. `test` is called before every picture, 60 of them are a second.
// `fits` comes from Backlot: no button outside, too small or on top of another one, no text nobody can read.
const MOVES = ['Run', 'Sprint', 'Dribble', 'Kick', 'Celebrate', 'Stand'],
  has = (what) => !!document.querySelector(what),
  text = (what) => document.querySelector(what)?.textContent ?? '',
  must = (ok, why) => {
    if (!ok) throw new Error(why)
  }
globalThis.test = (n) => {
  if (n === 40) {
    must(has('.logo'), 'there is no title')
    fits('title')
    press('Play')
  }
  if (n === 55) {
    must(has('.card'), 'there is no card')
    fits('players')
  }
  // every movement for a while, from one straight into the next
  if (n >= 60 && n < 330 && n % 45 === 15) press(MOVES[(n - 60) / 45])
  // somebody of the other village comes, and the first one again
  if (n === 335) press('Jali')
  if (n === 350) must(text('.card h1') === 'Jali', 'nobody else came')
  if (n === 352) press('Ujang')
  if (n === 355) key('ArrowLeft', true)
  if (n === 375) key('ArrowLeft', false)
  if (n === 380) press('Next')
  if (n === 390) fits('match')
  for (const [i, m] of ['Afternoon', 'Rain', 'Dusk', 'After rain'].entries()) if (n === 392 + i * 14) press(m)
  if (n === 450) press('Team kit')
  if (n === 455) press('Leather ball')
  if (n === 465) must([...document.querySelectorAll('.tile.on')].map((b) => b.textContent).join() === 'Leather ball,Team kit,After rain', 'what was chosen is not shown')
  if (n === 466) press('Own clothes')
  // a match: he runs with the ball, passes, somebody shoots
  if (n === 475) press('Kick off')
  if (n === 480) {
    must(has('.score') && has('.stick') && !has('.page'), 'no match began')
    fits('match running')
  }
  if (n === 485) must(document.querySelector('.act.shoot').getBoundingClientRect().top > innerHeight / 2, 'the buttons are not where a thumb is')
  if (n === 560) key('KeyD', true)
  if (n === 590) key('KeyJ', true)
  if (n === 594) key('KeyJ', false)
  if (n === 640) key('KeyK', true)
  if (n === 665) key('KeyK', false)
  if (n === 700) key('KeyD', false)
  if (n === 705) must(text('.clock') < '2:00', 'the clock stands still')
  if (n === 706) key('KeyO', true)
  if (n === 707) key('KeyO', false)
  if (n === 709) must(has('.self.on') && has('.hands.auto'), 'they do not play by themselves')
  if (n === 710) press('Pause')
  if (n === 715) {
    must(has('.halt'), 'no break')
    press('Go on')
  }
  if (n === 720) press('Pause')
  if (n === 725) press('Leave')
  if (n === 735) {
    must(has('.logo') && !has('.score'), 'there is no way back')
    console.log('walk done')
  }
}

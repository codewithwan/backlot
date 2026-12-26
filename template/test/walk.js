// A walk through the game in the real engine, without a window. `test` is called before every picture, 60 of them are a second.
globalThis.test = (n) => {
  if (n === 30) press('Play')
  if (n === 60) key('KeyW', true)
  if (n === 180) key('Space', true)
  if (n === 190) key('Space', false)
  if (n === 260) {
    key('KeyW', false)
    key('KeyD', true)
  }
  if (n === 380) key('KeyD', false)
  if (n === 400) {
    if (!document.querySelector('.count')) throw new Error('nothing counts the crystals')
    console.log('walk done')
  }
}

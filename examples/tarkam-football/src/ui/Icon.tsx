/** Every picture on a button. They are small things of clay, photographed by sculpt/icons.ts: `bun run sculpt icons`. */
const PICTURES = '/assets/icons'
export const Icon = ({ n }: { n: string }) => <img key={n} className="pic" src={`${PICTURES}/${n}.png`} alt="" draggable={false} />
export const Logo = () => <img className="logo" src={`${PICTURES}/logo.png`} alt="Tarkam Football" draggable={false} />
export const Face = ({ id }: { id: string }) => <img key={id} className="face" src={`/assets/faces/${id}.png`} alt="" draggable={false} />

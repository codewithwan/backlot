/** A drawing made by the game itself, such as the map: the part of a browser's 2D canvas that we use, turned into shapes with straight sides. */
import { native } from '../engine'
import type { Element } from './element'
import { type Color, color } from './values'

const CLEAR = 0,
  FILL = 1,
  LINE = 2,
  COPY = 3
type M = [number, number, number, number, number, number]
type State = { m: M; fill: Color; stroke: Color; width: number }
let ids = 0
export const newSketch = () => ++ids
/** The engine wants colours that are already as faint as their point. */
export function faint(from: Uint8Array): Uint8Array {
  let to = from
  for (let i = 3; i < from.length; i += 4)
    if (from[i] < 255) {
      if (to === from) to = from.slice()
      for (let k = i - 3; k < i; k++) to[k] = Math.round((from[k] * from[i]) / 255)
    }
  return to
}

export class Sketch {
  id = newSketch()
  private w = 300
  private h = 150
  private orders: number[] = []
  private path: number[][] = []
  private s: State = { m: [1, 0, 0, 1, 0, 0], fill: [0, 0, 0, 1], stroke: [0, 0, 0, 1], width: 1 }
  private kept: State[] = []
  private waiting = false
  /** `el` = the element that shows it, or null when it is only drawn from. */
  constructor(readonly canvas: Element & { width: number; height: number }) {}
  size(w: number, h: number) {
    this.w = Math.round(w)
    this.h = Math.round(h)
    this.orders = [CLEAR]
    this.soon()
  }
  private soon() {
    if (this.waiting) return
    this.waiting = true
    queueMicrotask(() => this.flush())
  }
  flush() {
    this.waiting = false
    if (!this.orders.length) return
    native.ui.sketch(this.id, this.w, this.h, this.canvas.isConnected, new Float32Array(this.orders))
    this.orders = []
  }
  set fillStyle(v: string) {
    this.s.fill = color(v, this.s.fill) ?? this.s.fill
  }
  set strokeStyle(v: string) {
    this.s.stroke = color(v, this.s.stroke) ?? this.s.stroke
  }
  set lineWidth(v: number) {
    this.s.width = v
  }
  save() {
    this.kept.push({ ...this.s, m: [...this.s.m] })
  }
  restore() {
    this.s = this.kept.pop() ?? this.s
  }
  setTransform(...m: M) {
    this.s.m = m
  }
  private times(q: M) {
    const [a, b, c, d, e, f] = this.s.m
    this.s.m = [
      a * q[0] + c * q[1],
      b * q[0] + d * q[1],
      a * q[2] + c * q[3],
      b * q[2] + d * q[3],
      a * q[4] + c * q[5] + e,
      b * q[4] + d * q[5] + f,
    ]
  }
  translate(x: number, y: number) {
    this.times([1, 0, 0, 1, x, y])
  }
  scale(x: number, y: number) {
    this.times([x, 0, 0, y, 0, 0])
  }
  rotate(t: number) {
    this.times([Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0])
  }
  private put(x: number, y: number) {
    const [a, b, c, d, e, f] = this.s.m
    this.path.at(-1)!.push(a * x + c * y + e, b * x + d * y + f)
  }
  beginPath() {
    this.path = []
  }
  moveTo(x: number, y: number) {
    this.path.push([])
    this.put(x, y)
  }
  lineTo(x: number, y: number) {
    if (!this.path.length) this.path.push([])
    this.put(x, y)
  }
  closePath() {}
  arc(x: number, y: number, r: number, from: number, to: number) {
    const full = Math.PI * 2
    let turn = to - from
    if (turn < 0) turn = ((turn % full) + full) % full
    turn = Math.min(turn, full)
    const n = Math.max(6, Math.ceil(turn * 5))
    for (let i = 0; i <= n; i++)
      this.lineTo(x + Math.cos(from + (turn * i) / n) * r, y + Math.sin(from + (turn * i) / n) * r)
  }
  fill() {
    for (const p of this.path) this.orders.push(FILL, ...this.s.fill, p.length / 2, ...p)
    this.soon()
  }
  stroke() {
    const [a, b] = this.s.m,
      width = this.s.width * Math.hypot(a, b)
    for (const p of this.path) this.orders.push(LINE, ...this.s.stroke, width, p.length / 2, ...p)
    this.soon()
  }
  fillRect(x: number, y: number, w: number, h: number) {
    this.path = [[]]
    for (const [q, r] of [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ])
      this.put(q, r)
    this.fill()
  }
  clearRect() {
    this.orders = [CLEAR]
    this.soon()
  }
  drawImage(from: { getContext: () => Sketch }, x: number, y: number, w?: number, h?: number) {
    const q = from.getContext()
    q.flush()
    const [a, b, c, d, e, f] = this.s.m,
      kx = w === undefined ? 1 : w / q.w,
      ky = h === undefined ? 1 : h / q.h
    this.orders.push(COPY, q.id, a * kx, b * kx, c * ky, d * ky, a * x + c * y + e, b * x + d * y + f)
    this.soon()
  }
  createImageData(w: number, h: number) {
    return { width: w, height: h, data: new Uint8Array(w * h * 4) }
  }
  putImageData(img: { width: number; height: number; data: Uint8Array }) {
    this.orders = []
    native.ui.points(this.id, img.width, img.height, faint(img.data))
  }
}

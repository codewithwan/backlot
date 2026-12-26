/** React's own way to make elements, with one more kind: things that live in a world. */
import * as real from 'react/jsx-runtime'
import { Primitive } from './fiber'

type Make = (type: unknown, props: unknown, key?: string) => unknown
const wrap =
  (f: Make): Make =>
  (type, props, key) =>
    f(type === 'primitive' ? Primitive : type, props, key)
export const { Fragment } = real
export const jsx = wrap(real.jsx as Make)
export const jsxs = wrap(real.jsxs as Make)
export const jsxDEV = jsx

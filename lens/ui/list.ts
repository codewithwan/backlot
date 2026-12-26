/** The left side: everything there is, in groups that fold, with a search above it. Up and down go through what is seen. */
import { el, empty, group, keyHint } from './parts'

export type Item = {
  id: string
  name: string
  group: string
  /** A variant of this other one: only found by searching, its place in the list is that of the other one. */
  of?: string
  /** A word at the end of the line. */
  note?: string
  bad?: boolean
  /** A small picture of it, in front of its name. */
  picture?: string
}
export type ListOptions = {
  /** What the open groups are remembered by. */
  name: string
  on: (id: string) => void
  search?: string
  /** Groups that begin closed; with many things it is better to see the groups first. */
  shut?: (group: string) => boolean
}
export type List = ReturnType<typeof list>
/** The things to show, group by group. */
export function sorted(items: readonly Item[], word: string) {
  const w = word.trim().toLowerCase(),
    groups = new Map<string, Item[]>()
  for (const q of items) {
    if (w ? !`${q.id} ${q.name} ${q.group}`.toLowerCase().includes(w) : q.of && q.of !== q.id) continue
    groups.set(q.group, [...(groups.get(q.group) ?? []), q])
  }
  return groups
}
/** The field above the list. */
function finder(name: string, box: HTMLElement, fill: () => void) {
  const find = el('input', 'lu-text'),
    first = () => box.querySelector<HTMLElement>('.lu-item')
  find.type = 'text'
  find.placeholder = name
  find.setAttribute('aria-label', name)
  find.spellcheck = false
  find.oninput = fill
  find.onkeydown = (e) => {
    if (e.key === 'Escape') {
      find.value = ''
      fill()
      find.blur()
    } else if (e.key === 'Enter') first()?.click()
    else if (e.key === 'ArrowDown') first()?.focus()
    e.stopPropagation()
  }
  return find
}
/** The lines of a list, and which one of them is lit. */
class Lines {
  readonly box = el('div', 'lu-scroll lu-list')
  private by = new Map<string, HTMLButtonElement>()
  items: readonly Item[] = []
  now = ''
  constructor(private o: ListOptions) {}
  /** The line that stands for what is chosen: its own, or that of what it is a variant of. */
  lit = () => this.by.get(this.now) ?? this.by.get(this.items.find((q) => q.id === this.now)?.of ?? '')
  private line = (q: Item) => {
    const b = el('button', 'lu-item', '', [el('span', '', q.name)])
    if (q.picture) {
      const p = el('img')
      p.src = q.picture
      p.alt = ''
      p.loading = 'lazy'
      p.draggable = false
      b.prepend(p)
    }
    if (q.note) b.append(el('small', q.bad ? 'is-bad' : '', q.note))
    b.type = 'button'
    b.onclick = () => this.o.on(q.id)
    this.by.set(q.id, b)
    return b
  }
  mark() {
    for (const b of this.box.querySelectorAll('.lu-item.is-on')) {
      b.classList.remove('is-on')
      b.removeAttribute('aria-current')
    }
    const b = this.lit()
    b?.classList.add('is-on')
    b?.setAttribute('aria-current', 'true')
  }
  fill(word: string) {
    const { name, shut } = this.o,
      all = sorted(this.items, word)
    this.by.clear()
    this.box.replaceChildren(
      ...[...all].map(([g, l]) =>
        // whoever searches wants to see what was found
        word.trim()
          ? group('', g, l.map(this.line), { count: l.length })
          : group(`${name}/${g}`, g, l.map(this.line), { count: l.length, shut: shut?.(g) }),
      ),
      ...(all.size ? [] : [empty(word ? `Nothing called “${word}”` : 'Nothing here')]),
    )
    this.mark()
  }
  /** Opens its group if that is shut, and brings it into view. */
  see() {
    const b = this.lit(),
      body = b?.closest<HTMLElement>('.lu-group-body')
    if (body?.hidden) (body.previousElementSibling as HTMLElement).click()
    b?.scrollIntoView({ block: 'nearest' })
  }
}
export function list(root: HTMLElement, o: ListOptions) {
  const lines = new Lines(o),
    find = finder(o.search ?? '', lines.box, () => lines.fill(find.value))
  if (o.search !== undefined)
    root.append(el('div', 'lu-tools', '', [el('div', 'lu-search', '', [find, keyHint('/')])]))
  root.append(lines.box)
  return {
    set(next: readonly Item[], id: string) {
      const other = next !== lines.items,
        moved = id !== lines.now
      lines.items = next
      lines.now = id
      if (other) lines.fill(find.value)
      else if (moved) lines.mark()
      if (other || moved) lines.see()
    },
    /** To the one above or below, over everything that can be seen. */
    move(by: 1 | -1) {
      const all = [...lines.box.querySelectorAll<HTMLElement>('.lu-item')].filter((b) => b.offsetParent),
        at = all.indexOf(lines.lit() as HTMLElement)
      all[Math.max(0, Math.min(all.length - 1, at + by))]?.click()
    },
    search() {
      find.focus()
      find.select()
    },
  }
}

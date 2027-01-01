import { watch, type Store } from './store.ts'

export type Child = Node | string | number | false | null | undefined
export type Cleanup = () => void

export interface Scope {
  add(...cleanups: Cleanup[]): void
  on<K extends keyof WindowEventMap>(
    target: Window,
    type: K,
    listener: (event: WindowEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): Cleanup
  on<K extends keyof DocumentEventMap>(
    target: Document,
    type: K,
    listener: (event: DocumentEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): Cleanup
  on<K extends keyof HTMLElementEventMap>(
    target: HTMLElement,
    type: K,
    listener: (event: HTMLElementEventMap[K]) => void,
    options?: boolean | AddEventListenerOptions,
  ): Cleanup
  on(target: EventTarget, type: string, listener: EventListener, options?: boolean | AddEventListenerOptions): Cleanup
  watch<T extends object, S>(store: Store<T>, selector: (state: T) => S, effect: (value: S) => void): Cleanup
  dispose(): void
}

/** Collects subscriptions, listeners and timers so a view cleans up everything at once. */
export const createScope = (): Scope => {
  const cleanups: Cleanup[] = []
  let disposed = false

  const add = (...fns: Cleanup[]) => {
    for (const fn of fns) {
      if (disposed) fn()
      else cleanups.push(fn)
    }
  }

  const on = (
    target: EventTarget,
    type: string,
    listener: EventListener,
    options?: boolean | AddEventListenerOptions,
  ): Cleanup => {
    target.addEventListener(type, listener, options)
    const off = () => target.removeEventListener(type, listener, options)
    add(off)
    return off
  }

  const watchStore = <T extends object, S>(
    store: Store<T>,
    selector: (state: T) => S,
    effect: (value: S) => void,
  ): Cleanup => {
    const off = watch(store, selector, effect)
    add(off)
    return off
  }

  const dispose = () => {
    if (disposed) return
    disposed = true
    for (let i = cleanups.length - 1; i >= 0; i--) cleanups[i]!()
    cleanups.length = 0
  }

  return { add, on: on as Scope['on'], watch: watchStore, dispose }
}

export type AttrValue = string | number | boolean | null | undefined

export interface Attrs {
  className?: string
  id?: string
  title?: string
  role?: string
  tabIndex?: number
  type?: string
  href?: string
  hreflang?: string
  lang?: string
  rel?: string
  target?: string
  htmlFor?: string
  scope?: string
  autoComplete?: string
  min?: string | number
  max?: string | number
  step?: string | number
  value?: string | number
  width?: number
  height?: number
  disabled?: boolean
  checked?: boolean
  required?: boolean
  style?: Record<string, string>
  onClick?: (event: MouseEvent) => void
  onInput?: (event: Event) => void
  onChange?: (event: Event) => void
  onSubmit?: (event: SubmitEvent) => void
  onPointerUp?: (event: PointerEvent) => void
  onKeyUp?: (event: KeyboardEvent) => void
  onBlur?: (event: FocusEvent) => void
  onMouseEnter?: (event: MouseEvent) => void
  onMouseLeave?: (event: MouseEvent) => void
  [attr: `aria-${string}`]: AttrValue
  [attr: `data-${string}`]: AttrValue
}

const EVENT_NAMES: Record<string, string> = {
  onClick: 'click',
  onInput: 'input',
  onChange: 'change',
  onSubmit: 'submit',
  onPointerUp: 'pointerup',
  onKeyUp: 'keyup',
  onBlur: 'blur',
  onMouseEnter: 'mouseenter',
  onMouseLeave: 'mouseleave',
}

export const appendChildren = (parent: Node, children: readonly Child[]) => {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue
    parent.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child)
  }
}

/** Creates an HTML element with typed attributes and safe text/node children (never innerHTML). */
export const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs?: Attrs | null,
  ...children: Child[]
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag)
  if (attrs) {
    let deferredValue: string | undefined
    let deferredChecked: boolean | undefined
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === null) continue
      const eventName = EVENT_NAMES[key]
      if (eventName && typeof value === 'function') {
        node.addEventListener(eventName, value as EventListener)
      } else if (key === 'className') {
        if (value) node.className = String(value)
      } else if (key === 'htmlFor') {
        node.setAttribute('for', String(value))
      } else if (key === 'tabIndex') {
        node.tabIndex = Number(value)
      } else if (key === 'style' && typeof value === 'object') {
        for (const [prop, val] of Object.entries(value as Record<string, string>)) {
          node.style.setProperty(prop, val)
        }
      } else if (key === 'disabled' || key === 'required') {
        ;(node as unknown as Record<string, unknown>)[key] = Boolean(value)
      } else if (key === 'checked') {
        deferredChecked = Boolean(value)
      } else if (key === 'value') {
        deferredValue = String(value)
      } else if (key.startsWith('data-')) {
        if (value === true) node.setAttribute(key, '')
        else if (value !== false) node.setAttribute(key, String(value))
      } else if (key.startsWith('aria-')) {
        if (value === true) node.setAttribute(key, 'true')
        else if (value === false) node.setAttribute(key, 'false')
        else node.setAttribute(key, String(value))
      } else if (value !== false) {
        node.setAttribute(key, value === true ? '' : String(value))
      }
    }
    // Apply after type/min/max/step so range inputs and checkboxes never clamp or ignore state.
    if (deferredValue !== undefined) (node as unknown as HTMLInputElement).value = deferredValue
    if (deferredChecked !== undefined) (node as unknown as HTMLInputElement).checked = deferredChecked
  }
  appendChildren(node, children)
  return node
}

const SVG_NS = 'http://www.w3.org/2000/svg'

export interface SvgAttrs {
  [attr: string]: AttrValue | ((event: MouseEvent) => void)
}

/** Creates an SVG element in the SVG namespace. */
export const svgEl = <K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs?: SvgAttrs | null,
  ...children: (SVGElement | false | null | undefined)[]
): SVGElementTagNameMap[K] => {
  const node = document.createElementNS(SVG_NS, tag)
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value === undefined || value === null) continue
      const eventName = EVENT_NAMES[key]
      if (eventName && typeof value === 'function') {
        node.addEventListener(eventName, value as EventListener)
      } else if (key === 'className') {
        if (value) node.setAttribute('class', String(value))
      } else if (key.startsWith('aria-')) {
        node.setAttribute(key, String(value))
      } else if (value !== false) {
        node.setAttribute(key, value === true ? '' : String(value))
      }
    }
  }
  for (const child of children) {
    if (child) node.appendChild(child)
  }
  return node
}

export const setPresenceAttr = (element: Element, name: string, present: boolean) => {
  if (present) element.setAttribute(name, 'true')
  else element.removeAttribute(name)
}

/** The tooltip of an icon and the key that does the same. It is all CSS (`[data-tip]` in global.css). */
export const setTip = (button: HTMLElement, text: string, key = ''): void => {
  button.dataset.tip = text
  if (!key) return
  button.dataset.key = key
  // The font is monospaced, so this is enough to know how wide the box of the key is.
  button.style.setProperty('--key-chars', String(key.length))
}

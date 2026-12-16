/**
 * Minimal DOM stand-in for the client-half tests. It implements only the
 * surface the module touches: element attributes, the two row selectors, the
 * list-area probe, MutationObserver, timers and the style element.
 */

class FakeElement {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase()
    this.attributes = new Map()
    this.children = []
    this.dataset = {}
    this.textContent = ''
    this.removed = false
  }

  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null }
  setAttribute(name, value) { this.attributes.set(name, String(value)) }
  hasAttribute(name) { return this.attributes.has(name) }
  removeAttribute(name) { this.attributes.delete(name) }
  append(child) { this.children.push(child) }
  remove() { this.removed = true }
}

class FakeMutationObserver {
  constructor(callback) { this.callback = callback; this.targets = [] }
  observe(target, options) { this.targets.push({ target, options }) }
  disconnect() { this.targets = [] }
}

function matchesSelector(element, selector) {
  if (selector === '[data-sidebar-list-area]') return element.getAttribute('data-sidebar-list-area') !== null
  for (const part of selector.split(',').map(value => value.trim())) {
    const attributeMatch = /^\[data-row-key\^="([^"]+)"\]$/.exec(part)
    if (attributeMatch === null) continue
    const value = element.getAttribute('data-row-key')
    if (value !== null && value.startsWith(attributeMatch[1])) return true
  }
  return false
}

/** A fake document over one flat list of row elements. */
function createDocument() {
  const all = []
  const document = {
    head: new FakeElement('head'),
    body: new FakeElement('body'),
    documentElement: new FakeElement('html'),
    createElement: tag => new FakeElement(tag),
    querySelector: selector => all.find(element => matchesSelector(element, selector)) ?? null,
    querySelectorAll: selector => all.filter(element => matchesSelector(element, selector)),
  }
  return { document, all }
}

export { FakeElement, FakeMutationObserver, createDocument }

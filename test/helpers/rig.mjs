/**
 * Shared test rig: a fake DOM, fake observables, and the loaded client module
 * driven through a minimal Cordis-shaped context.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { FakeElement, FakeMutationObserver, createDocument } from './fake-dom.mjs'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const CLIENT = readFileSync(new URL('../../client.js', import.meta.url), 'utf8')

/** Install fake timers, return controls for flushing and ticking them. */
function installTimers() {
  let timerSeq = 0
  let intervalSeq = 0
  const timers = new Map()
  const intervals = new Map()
  globalThis.setTimeout = (fn, ms) => {
    timerSeq += 1
    timers.set(timerSeq, { fn, ms, cancelled: false })
    return timerSeq
  }
  globalThis.clearTimeout = id => {
    const timer = timers.get(id)
    if (timer !== undefined) timer.cancelled = true
  }
  globalThis.setInterval = (fn, ms) => {
    intervalSeq += 1
    intervals.set(intervalSeq, { fn, ms, cancelled: false })
    return intervalSeq
  }
  globalThis.clearInterval = id => {
    const interval = intervals.get(id)
    if (interval !== undefined) interval.cancelled = true
  }
  return {
    /** Run every pending, uncancelled paint timeout. */
    flushTimeouts() {
      for (const timer of timers.values()) {
        if (timer.cancelled || timer.done) continue
        timer.done = true
        timer.fn()
      }
    },
    /** Alive rotation intervals. */
    liveIntervals() {
      return [...intervals.values()].filter(interval => !interval.cancelled)
    },
    intervalCount() {
      return intervals.size
    },
  }
}

/** An observable snapshot source with manual publication. */
function createSource(initial) {
  let snapshot = initial
  const listeners = new Set()
  return {
    getSnapshot: () => snapshot,
    publish(next) {
      if (next !== undefined) snapshot = next
      for (const fn of [...listeners]) fn()
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => { listeners.delete(fn) }
    },
    listenerCount: () => listeners.size,
  }
}

/**
 * Build one complete test world bound to the module under test.
 * @returns the world's sources, controls, and loaded module definition.
 */
function setup() {
  const { document, all } = createDocument()
  globalThis.document = document
  globalThis.window = {}
  globalThis.MutationObserver = FakeMutationObserver
  const timers = installTimers()

  const sessionsSource = createSource({ ids: [], byId: {}, projectionsBySession: {} })
  const workspacesSource = createSource({ items: [], archivedSessionIds: [] })
  const statusMap = new Map()
  const statusListeners = new Set()
  const statusTable = {
    getSnapshot: () => new Map(statusMap),
    subscribe(fn) { statusListeners.add(fn); return () => { statusListeners.delete(fn) } },
  }
  const pendingMap = new Map()
  const pendingListeners = new Set()
  const pendingSource = {
    getSnapshot: () => new Map(pendingMap),
    subscribe(fn) { pendingListeners.add(fn); return () => { pendingListeners.delete(fn) } },
  }
  const services = {
    sessions: { list: sessionsSource },
    workspaces: { list: workspacesSource },
    uiSession: { sessionStatus: statusTable, pendingInteractions: pendingSource },
  }

  let definition
  globalThis.window.__ModuleLoader__ = {
    load({ id, factory }) {
      assert.equal(id, 'dsh-workspace-status-glow')
      definition = factory()
    },
  }
  new Function('window', CLIENT)(globalThis.window)
  assert.ok(definition !== undefined, 'factory ran')

  const ctx = {
    disposers: [],
    effect(fn) {
      const cleanup = fn()
      this.disposers.push(cleanup)
      return () => cleanup?.()
    },
    get(name) {
      let value = services
      for (const part of name.split('.')) value = value?.[part]
      return value
    },
  }

  const mark = element => element.getAttribute('data-dshws')
  const rowOf = key => all.find(row => row.getAttribute('data-row-key') === `session:${key}`)
  const dirOf = key => all.find(row => row.getAttribute('data-row-key') === `workspace:${key}`)

  function addRow(rowKey, attrs = {}) {
    const row = new FakeElement('div')
    row.setAttribute('data-row-key', rowKey)
    for (const [name, value] of Object.entries(attrs)) row.setAttribute(name, value)
    all.push(row)
    return row
  }

  return {
    ROOT,
    document,
    all,
    timers,
    ctx,
    definition,
    sessionsSource,
    workspacesSource,
    statusMap,
    statusTable,
    pendingMap,
    pendingSource,
    services,
    mark,
    rowOf,
    dirOf,
    addRow,
    publishStatus() {
      for (const fn of [...statusListeners]) fn()
    },
    publishPending() {
      for (const fn of [...pendingListeners]) fn()
    },
    statusListenerCount: () => statusListeners.size,
    pendingListenerCount: () => pendingListeners.size,
  }
}

export { ROOT, setup }

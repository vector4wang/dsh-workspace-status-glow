import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setup } from './helpers/rig.mjs'

/** Rows of a world: sessions and directories are simple records. */
function addSession(world, row) {
  world.addRow(`session:${row.id}`)
}

function addDirectory(world, key, expanded = 'true') {
  return world.addRow(`workspace:${key}`, { 'aria-expanded': expanded })
}

/**
 * Publish a world with the given sessions, workspaces and statuses.
 * @param world - the rig from setup().
 * @param rows - session rows: { id, running, blank, origin, wider }.
 * @param directories - directory rows: { key, path, sessionIds, expanded }.
 * @param statuses - UI status by session id.
 * @param pending - fallback pending interactions by session id.
 */
function seed(world, { rows, directories, statuses = {}, pending = {}, archived = [] }) {
  for (const row of rows) addSession(world, row)
  for (const directory of directories) addDirectory(world, directory.key, directory.expanded ?? 'true')

  const byId = {}
  for (const row of rows) {
    byId[row.id] = {
      id: row.id,
      title: row.id,
      displayTitle: row.id,
      blank: row.blank ?? false,
      origin: row.origin,
      running: row.running ?? false,
      retainedBy: {},
      updatedAt: 0,
    }
  }
  const projections = {}
  for (const row of rows) {
    if (row.subagents !== undefined) {
      projections[row.id] = { values: { subagentCatalog: row.subagents.map(id => ({ id })) } }
    }
  }
  world.sessionsSource.publish({
    ids: rows.map(row => row.id),
    byId,
    projectionsBySession: projections,
    phase: 'ready',
  })
  world.workspacesSource.publish({
    items: directories.map(directory => ({
      workspaceId: directory.key,
      path: directory.path,
      title: directory.key || 'Ungrouped',
      createdAt: '2026-01-01T00:00:00Z',
      sessionIds: directory.sessionIds,
    })),
    archivedSessionIds: archived,
  })
  for (const [id, status] of Object.entries(statuses)) {
    world.statusMap.set(id, {
      running: status.running ?? false,
      pendingInteraction: status.pending,
      completionUnread: status.unread ?? false,
      completionFailed: status.failed ?? false,
    })
  }
  for (const [id, interaction] of Object.entries(pending)) world.pendingMap.set(id, interaction)
  world.publishStatus()
  world.publishPending()
  world.timers.flushTimeouts()
}

const baseRows = [
  { id: 's-run', running: true },
  { id: 's-wait' },
  { id: 's-done' },
  { id: 's-fail' },
  { id: 's-idle' },
  { id: 's-child', subagents: ['s-child-live'] },
  { id: 's-child-live', running: true },
  { id: 's-blank', blank: true },
  { id: 's-side', origin: 'side', running: true },
  { id: 's-subagent', origin: 'subagent', running: true },
  { id: 's-archived', running: true },
  { id: 's-stray', running: true },
]

const baseStatuses = {
  's-run': { running: true },
  's-wait': { pending: { kind: 'approval' } },
  's-done': { unread: true },
  's-fail': { unread: true, failed: true },
  's-child-live': { running: true },
  's-archived': { running: true },
  's-stray': { running: true },
}

const baseDirectories = [
  { key: 'ws-a', path: '/work/a', sessionIds: ['s-run', 's-idle'] },
  { key: 'ws-b', path: '/work/b', sessionIds: ['s-wait', 's-done'] },
  { key: 'ws-c', path: '/work/c', sessionIds: ['s-fail'] },
  { key: 'ws-parent', path: '/work', sessionIds: [] },
  { key: '', path: undefined, sessionIds: [] },
]

/** Set up a world with the standard rows and a running context. */
function startBase() {
  const world = setup()
  seed(world, { rows: baseRows, directories: baseDirectories, statuses: baseStatuses, archived: ['s-archived'] })
  world.definition.apply(world.ctx)
  return world
}

test('registers the palette style and creates no marks for an empty sidebar', () => {
  const world = setup()
  world.definition.apply(world.ctx)
  assert.deepEqual(world.definition.inject, ['sessions', 'workspaces', 'uiSession', 'uiSession.sessionStatus'])
  assert.equal(world.ctx.disposers.length, 2, 'palette and marks effects')
  assert.equal(world.document.head.children.length, 1, 'one style element injected')
  assert.equal(world.document.head.children[0].tagName, 'STYLE')
  const css = world.document.head.children[0].textContent
  assert.match(css, /--dshws-a: #06b6d4/, 'cyan directory palette is present')
  assert.match(css, /@keyframes dshws-scan/)
  assert.match(css, /prefers-reduced-motion: reduce/)
  assert.equal(css.includes('--dshws-a: #7c3aed'), false, 'old violet palette is gone')
  assert.equal(world.all.some(row => row.hasAttribute('data-dshws')), false)
})

test('session rows take the state colour of their own session', () => {
  const world = startBase()
  const expected = {
    's-run': 'run',
    's-wait': 'wait',
    's-done': 'done',
    's-fail': 'fail',
    's-idle': null,
    's-child': 'run',
    's-blank': null,
    's-side': null,
    's-subagent': null,
    's-archived': null,
    's-stray': 'run',
  }
  for (const [id, mark] of Object.entries(expected)) {
    assert.equal(world.mark(world.rowOf(id)), mark, `${id} -> ${mark ?? 'none'}`)
  }
})

test('directory rows activate in visual order and take the light in turn', () => {
  const world = startBase()
  assert.equal(world.mark(world.dirOf('ws-a')), 'active-focus', 'first active directory holds the light')
  assert.equal(world.mark(world.dirOf('ws-b')), 'active')
  assert.equal(world.mark(world.dirOf('ws-c')), 'active')
  assert.equal(world.mark(world.dirOf('')), 'active', 'ungrouped bucket is a directory row')
  assert.equal(world.mark(world.dirOf('ws-parent')), null, 'directory without active sessions stays quiet')

  const live = world.timers.liveIntervals()
  assert.equal(live.length, 1, 'one rotation interval while multiple directories are active')
  for (const expected of ['ws-b', 'ws-c', '', 'ws-a']) {
    live[0].fn()
    assert.equal(world.mark(world.dirOf(expected)), 'active-focus', `${expected} holds the light in turn`)
  }
})

test('a single active directory stays lit without a rotation timer', () => {
  const world = setup()
  world.definition.apply(world.ctx)
  seed(world, {
    rows: [{ id: 's-run', running: true }],
    directories: [{ key: 'ws-a', path: '/work/a', sessionIds: ['s-run'] }],
    statuses: { 's-run': { running: true } },
  })
  assert.equal(world.mark(world.dirOf('ws-a')), 'active-focus')
  assert.equal(world.timers.liveIntervals().length, 0, 'no rotation interval for one directory')
})

test('hidden nested directories lift activity to the nearest visible collapsed ancestor', () => {
  const world = setup()
  world.definition.apply(world.ctx)
  seed(world, {
    rows: [{ id: 's-run', running: true }],
    directories: [
      { key: 'ws-a', path: '/work/a', sessionIds: [], expanded: 'false' },
      { key: 'ws-b', path: '/work/b', sessionIds: [], expanded: 'true' },
      { key: 'ws-parent', path: '/work', sessionIds: [], expanded: 'false' },
    ],
    statuses: { 's-run': { running: true } },
  })
  // Replace the workspace snapshot with a hidden child directory.
  world.workspacesSource.publish({
    items: [
      { workspaceId: 'ws-a', path: '/work/a', title: 'A', createdAt: '2026-01-01T00:00:00Z', sessionIds: [] },
      { workspaceId: 'ws-b', path: '/work/b', title: 'B', createdAt: '2026-01-01T00:00:00Z', sessionIds: [] },
      { workspaceId: 'ws-parent', path: '/work', title: 'Parent', createdAt: '2026-01-01T00:00:00Z', sessionIds: [] },
      { workspaceId: 'ws-hidden', path: '/work/a/hidden', title: 'Hidden', createdAt: '2026-01-01T00:00:00Z', sessionIds: ['s-run'] },
    ],
    archivedSessionIds: [],
  })
  world.timers.flushTimeouts()
  assert.equal(world.mark(world.dirOf('ws-a')), 'active-focus', 'folded ancestor takes over the hidden child activity')
  assert.equal(world.mark(world.dirOf('ws-parent')), null, 'an expanded ancestor does not take the light')
  assert.equal(world.mark(world.dirOf('ws-b')), null, 'no other directory lights up')
})

test('clearing a session state clears its row and its directory', () => {
  const world = startBase()
  world.statusMap.set('s-run', { running: false, completionUnread: false, completionFailed: false })
  world.publishStatus()
  world.timers.flushTimeouts()
  assert.equal(world.mark(world.rowOf('s-run')), null, 'finished and read clears')
  assert.equal(world.mark(world.dirOf('ws-a')), null, 'directory stops glowing once nothing is active')
})

test('a pending interaction falls back to ui-session pendingInteractions without the status table', () => {
  const world = setup()
  world.definition.apply(world.ctx)
  world.addRow('session:s-q')
  world.sessionsSource.publish({
    ids: ['s-q'],
    byId: {
      's-q': { id: 's-q', title: 'q', displayTitle: 'q', blank: false, origin: undefined, running: false, retainedBy: {}, updatedAt: 0 },
    },
    projectionsBySession: {},
    phase: 'ready',
  })
  world.pendingMap.set('s-q', { kind: 'question' })
  world.publishPending()
  world.timers.flushTimeouts()
  assert.equal(world.mark(world.rowOf('s-q')), 'wait', 'fallback pending question shows as waiting')
})

test('teardown clears attributes, style, subscriptions and timers', () => {
  const world = startBase()
  assert.equal(world.all.some(row => row.hasAttribute('data-dshws')), true, 'precondition: marks exist')
  world.ctx.disposers.reverse()
  for (const cleanup of world.ctx.disposers) cleanup?.()
  assert.equal(world.all.some(row => row.hasAttribute('data-dshws')), false, 'all row marks removed')
  assert.equal(world.document.head.children[0].removed, true, 'style element removed')
  assert.equal(world.statusListenerCount(), 0, 'status subscription released')
  assert.equal(world.pendingListenerCount(), 0, 'pending subscription released')
  assert.equal(world.sessionsSource.listenerCount(), 0, 'session list subscription released')
  assert.equal(world.workspacesSource.listenerCount(), 0, 'workspace subscription released')
  const live = world.timers.liveIntervals()
  assert.equal(live.length, 0, 'rotation timer cleared')
})

test('session status bars are shorter than directory bars', () => {
  const world = setup()
  world.definition.apply(world.ctx)
  const css = world.document.head.children[0].textContent
  const sessionRule = css.slice(css.indexOf('[data-row-key^="session:"][data-dshws] {'))
  const sessionBody = sessionRule.slice(0, sessionRule.indexOf('}'))
  assert.match(sessionBody, /background-size: 250% 100%, 100% 100%, 2px 8px/, 'session tick is a short 2x8px mark')
  assert.equal(sessionBody.includes('border-inline-start-color'), false, 'session row does not color the full-height paint inset')
  const focusRule = css.slice(css.indexOf('[data-row-key^="workspace:"][data-dshws="active-focus"] {'))
  assert.match(focusRule.slice(0, focusRule.indexOf('}')), /border-inline-start-color: var\(--dshws-a\)/, 'directory keeps the full-height leading bar')
})

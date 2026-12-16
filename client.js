/**
 * Client half of the workspace activity glow bundle.
 *
 * The sidebar shows Workspace directories as rows and their Sessions beneath
 * them, but a folded directory renders no Session row at all — so every
 * per-Session status mark disappears exactly when many Sessions run in
 * parallel. This module keeps one derived mark per directory and per rendered
 * Session, and paints the two public row hooks the Workspace browser already
 * renders:
 *
 * - `data-row-key="workspace:<key>"` — the directory row. A directory whose
 *   Sessions are running, waiting, or finished-unread is "active": it takes
 *   cyber cyan (A) on its folder, chevron and title, plus a glowing edge, a
 *   travelling light band and a highlighted perimeter ring. With several
 *   active directories only one is lit at a time and the light walks the list
 *   in display order, so the count reads as a rhythm instead of a blur.
 * - `data-row-key="session:<id>"` — a Session row, tinted by its own state:
 *   electric blue running (B), neon amber waiting for you (C), neon emerald
 *   finished-unread (D), hot rose when that turn ended in an execution error.
 *   A light band sweeps across the row and the edge bar carries a neon glow.
 *
 * Everything is derived from read-only Client snapshots (`sessions`,
 * `workspaces`, `uiSession.sessionStatus`). Nothing is written to a Session,
 * no request leaves the page, and the module never restructures the DOM: it
 * only sets and removes one `data-` attribute per row and keeps one style
 * sheet in the document head.
 */

window.__ModuleLoader__.load({
  id: 'dsh-workspace-status-glow',
  factory() {
    const PACKAGE = 'dsh-workspace-status-glow'
    /** One attribute carries the whole derivation; the stylesheet keys off it. */
    const ATTR = 'data-dshws'
    /** How long one active directory holds the light before the next one takes it. */
    const ROTATE_MS = 1500
    /** Coalescing delay for repaints triggered by row mount/unmount mutations. */
    const PAINT_DELAY_MS = 80
    /** Pending-interaction kinds the sidebar renders for the user. */
    const PENDING_KINDS = new Set(['approval', 'plan-review', 'question'])
    const WORKSPACE_ROW = '[data-row-key^="workspace:"]'
    const SESSION_ROW = '[data-row-key^="session:"]'
    const ROW_SELECTOR = `${WORKSPACE_ROW},${SESSION_ROW}`

    const CSS = `
/* ── Palette ────────────────────────────────────────────────────────────────
   A neon palette tuned for scanning light: bright saturated core colours for
   the edge bar, glow and sweep band, plus a deeper readable title tint mixed
   with the host's label token. Host alias tokens are declared on body, so all
   shades are declared there too (a custom property resolves its var()
   references where it is declared). Dark theme lifts the cores to more
   luminous tones. Fallback literals precede every colour-mix form so engines
   without colour-mix keep a complete look. */
body {
  /* A — directory activity: cyber cyan flow. */
  --dshws-a: #06b6d4;
  --dshws-a-t: #0e7490;
  --dshws-a-t: color-mix(in srgb, #06b6d4 70%, var(--dsw-alias-label-primary));
  --dshws-a-flash: rgba(103, 232, 249, 0.46);
  --dshws-a-glow: rgba(6, 182, 212, 0.42);
  --dshws-a-soft: rgba(6, 182, 212, 0.1);
  --dshws-a-faint: rgba(6, 182, 212, 0.5);

  /* B — running: electric azure (deeper than the cyan directory accent). */
  --dshws-run: #2563eb;
  --dshws-run-t: #1d4ed8;
  --dshws-run-t: color-mix(in srgb, #2563eb 72%, var(--dsw-alias-label-primary));
  --dshws-run-flash: rgba(96, 165, 250, 0.48);
  --dshws-run-glow: rgba(37, 99, 235, 0.44);
  --dshws-run-wash: rgba(37, 99, 235, 0.09);

  /* C — waiting for you: neon amber. */
  --dshws-wait: #d97706;
  --dshws-wait-t: #b45309;
  --dshws-wait-t: color-mix(in srgb, #d97706 75%, var(--dsw-alias-label-primary));
  --dshws-wait-flash: rgba(251, 191, 36, 0.5);
  --dshws-wait-glow: rgba(217, 119, 6, 0.42);
  --dshws-wait-wash: rgba(217, 119, 6, 0.1);

  /* D — finished unread: neon emerald. */
  --dshws-done: #059669;
  --dshws-done-t: #047857;
  --dshws-done-t: color-mix(in srgb, #059669 72%, var(--dsw-alias-label-primary));
  --dshws-done-flash: rgba(52, 211, 153, 0.44);
  --dshws-done-glow: rgba(5, 150, 105, 0.4);
  --dshws-done-wash: rgba(5, 150, 105, 0.09);

  /* failed completion: hot rose. */
  --dshws-fail: #e11d48;
  --dshws-fail-t: #be123c;
  --dshws-fail-t: color-mix(in srgb, #e11d48 74%, var(--dsw-alias-label-primary));
  --dshws-fail-flash: rgba(251, 113, 133, 0.46);
  --dshws-fail-glow: rgba(225, 29, 72, 0.4);
  --dshws-fail-wash: rgba(225, 29, 72, 0.09);
}

body[data-ds-dark-theme] {
  --dshws-a: #22d3ee;
  --dshws-a-t: #a5f3fc;
  --dshws-a-t: color-mix(in srgb, #22d3ee 78%, var(--dsw-alias-label-primary));
  --dshws-a-flash: rgba(165, 243, 252, 0.66);
  --dshws-a-glow: rgba(34, 211, 238, 0.55);
  --dshws-a-soft: rgba(34, 211, 238, 0.14);
  --dshws-a-faint: rgba(34, 211, 238, 0.55);

  --dshws-run: #60a5fa;
  --dshws-run-t: #93c5fd;
  --dshws-run-t: color-mix(in srgb, #60a5fa 80%, var(--dsw-alias-label-primary));
  --dshws-run-flash: rgba(147, 197, 253, 0.64);
  --dshws-run-glow: rgba(96, 165, 250, 0.54);
  --dshws-run-wash: rgba(96, 165, 250, 0.12);

  --dshws-wait: #fbbf24;
  --dshws-wait-t: #fde68a;
  --dshws-wait-t: color-mix(in srgb, #fbbf24 80%, var(--dsw-alias-label-primary));
  --dshws-wait-flash: rgba(253, 224, 71, 0.6);
  --dshws-wait-glow: rgba(251, 191, 36, 0.5);
  --dshws-wait-wash: rgba(251, 191, 36, 0.12);

  --dshws-done: #34d399;
  --dshws-done-t: #6ee7b7;
  --dshws-done-t: color-mix(in srgb, #34d399 80%, var(--dsw-alias-label-primary));
  --dshws-done-flash: rgba(110, 231, 183, 0.56);
  --dshws-done-glow: rgba(52, 211, 153, 0.5);
  --dshws-done-wash: rgba(52, 211, 153, 0.12);

  --dshws-fail: #fb7185;
  --dshws-fail-t: #fda4af;
  --dshws-fail-t: color-mix(in srgb, #fb7185 80%, var(--dsw-alias-label-primary));
  --dshws-fail-flash: rgba(253, 164, 175, 0.6);
  --dshws-fail-glow: rgba(251, 113, 133, 0.54);
  --dshws-fail-wash: rgba(251, 113, 133, 0.12);
}

/* The ring and sweep are layered decorations (an absolute pseudo-element and
   background images), so every marked row needs a containing block. */
${WORKSPACE_ROW},
${SESSION_ROW} {
  position: relative;
}

/* ── Session rows: B running / C waiting / D finished ───────────────────── */
${SESSION_ROW}[${ATTR}="run"] {
  --dshws-c: var(--dshws-run);
  --dshws-t: var(--dshws-run-t);
  --dshws-flash: var(--dshws-run-flash);
  --dshws-glow: var(--dshws-run-glow);
  --dshws-wash: var(--dshws-run-wash);
  --dshws-dur: 2.6s;
}
${SESSION_ROW}[${ATTR}="wait"] {
  --dshws-c: var(--dshws-wait);
  --dshws-t: var(--dshws-wait-t);
  --dshws-flash: var(--dshws-wait-flash);
  --dshws-glow: var(--dshws-wait-glow);
  --dshws-wash: var(--dshws-wait-wash);
  --dshws-dur: 2.2s;
}
${SESSION_ROW}[${ATTR}="done"] {
  --dshws-c: var(--dshws-done);
  --dshws-t: var(--dshws-done-t);
  --dshws-flash: var(--dshws-done-flash);
  --dshws-glow: var(--dshws-done-glow);
  --dshws-wash: var(--dshws-done-wash);
  --dshws-dur: 3.4s;
}
${SESSION_ROW}[${ATTR}="fail"] {
  --dshws-c: var(--dshws-fail);
  --dshws-t: var(--dshws-fail-t);
  --dshws-flash: var(--dshws-fail-flash);
  --dshws-glow: var(--dshws-fail-glow);
  --dshws-wash: var(--dshws-fail-wash);
  --dshws-dur: 2.4s;
}

${SESSION_ROW}[${ATTR}] {
  color: var(--dshws-t);
  /* Session rows are the second level: their leading status mark is a short
     2x8px tick centred in the row, while a directory's bar is the host's
     full-height 3px paint inset on the outer edge. The tick sits inside the
     padding box and covers only a quarter of the row height, so the two levels
     read as a hierarchy at a glance. It is a background layer, never a border
     or background-color: the host's hover, selected and menu-open fills stay
     visible underneath. */
  background-image:
    linear-gradient(100deg, transparent 0%, transparent 43%, var(--dshws-flash) 50%, transparent 57%, transparent 100%),
    linear-gradient(var(--dshws-wash), var(--dshws-wash)),
    linear-gradient(var(--dshws-c), var(--dshws-c));
  background-size: 250% 100%, 100% 100%, 2px 8px;
  background-position: 100% 0, 0 0, 0 50%;
  background-repeat: no-repeat;
  box-shadow:
    inset 9px 0 12px -9px var(--dshws-glow),
    inset 0 0 8px -6px var(--dshws-glow);
  text-shadow: 0 0 8px var(--dshws-glow);
  animation: dshws-scan var(--dshws-dur, 2.8s) linear infinite;
}

/* ── Directory rows: A activity light ───────────────────────────────────── */
/* While several directories are active, only the one holding the light carries
   the full neon flow; the others keep a faint neon edge, tint and outline so
   the count stays readable. With a single active directory it is always the
   one holding the light. */
${WORKSPACE_ROW}[${ATTR}] {
  box-shadow:
    inset 12px 0 16px -10px var(--dshws-a-glow),
    inset 0 0 10px -6px var(--dshws-a-glow);
}

${WORKSPACE_ROW}[${ATTR}="active"] {
  border-inline-start-color: var(--dshws-a-faint);
  background-image: linear-gradient(var(--dshws-a-soft), var(--dshws-a-soft));
  background-size: 100% 100%;
  background-repeat: no-repeat;
}

${WORKSPACE_ROW}[${ATTR}="active"] > span:nth-child(3) {
  color: var(--dshws-a-t);
}

${WORKSPACE_ROW}[${ATTR}="active"]::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  border: 1px solid var(--dshws-a-faint);
  pointer-events: none;
}

${WORKSPACE_ROW}[${ATTR}="active-focus"] {
  border-inline-start-color: var(--dshws-a);
  background-image:
    linear-gradient(100deg, transparent 0%, transparent 43%, var(--dshws-a-flash) 50%, transparent 57%, transparent 100%),
    linear-gradient(var(--dshws-a-soft), var(--dshws-a-soft));
  background-size: 250% 100%, 100% 100%;
  background-position: 100% 0, 0 0;
  background-repeat: no-repeat;
  animation: dshws-scan 3s linear infinite;
}

${WORKSPACE_ROW}[${ATTR}="active-focus"] > span:first-child,
${WORKSPACE_ROW}[${ATTR}="active-focus"] > span:nth-child(2),
${WORKSPACE_ROW}[${ATTR}="active-focus"] > span:nth-child(3) {
  color: var(--dshws-a);
  text-shadow: 0 0 10px var(--dshws-a-glow);
}

/* The lit directory's 1px perimeter ring carries a travelling highlight,
   masked down to just the ring so the row wash stays intact. */
${WORKSPACE_ROW}[${ATTR}="active-focus"]::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  background: linear-gradient(110deg, var(--dshws-a-faint) 0%, var(--dshws-a) 28%, rgba(255, 255, 255, 0.92) 50%, var(--dshws-a) 72%, var(--dshws-a-faint) 100%);
  background-size: 220% 100%;
  background-position: 100% 0;
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
  animation: dshws-ring 2.4s linear infinite;
}

@keyframes dshws-scan {
  from { background-position: 100% 0, 0 0, 0 50%; }
  to { background-position: 0% 0, 0 0, 0 50%; }
}

@keyframes dshws-ring {
  from { background-position: 100% 0; }
  to { background-position: 0% 0; }
}

/* Reduced motion keeps the neon bar, tint, glow and a static ring, and drops
   every travelling highlight. */
@media (prefers-reduced-motion: reduce) {
  ${SESSION_ROW}[${ATTR}],
  ${WORKSPACE_ROW}[${ATTR}="active-focus"] {
    animation: none;
  }

  ${WORKSPACE_ROW}[${ATTR}="active-focus"]::after {
    animation: none;
    background: var(--dshws-a);
  }
}
`

    /** Normalise separators for path comparison, mirroring Workspace identity. */
    function folderPath(path) {
      const windows = /^[A-Za-z]:[/\\]/.test(path) || path.startsWith('\\\\')
      return (windows ? path.replaceAll('\\', '/') : path).replace(/\/+$/, '')
    }

    /**
     * Find the nearest registered ancestor directory of `path`.
     * @param path - a Workspace directory.
     * @param parents - every registered Workspace directory.
     * @returns the owning parent path, or undefined at the root level.
     */
    function owningParent(path, parents) {
      const child = folderPath(path)
      let owner
      let length = -1
      for (const parent of parents) {
        const root = folderPath(parent)
        if (root.length > length && child !== root && child.startsWith(`${root}/`)) {
          owner = parent
          length = root.length
        }
      }
      return owner
    }

    /** Give a row exactly the mark it should carry, touching only changed rows. */
    function setMark(row, value) {
      if (value === '') {
        if (row.hasAttribute(ATTR)) row.removeAttribute(ATTR)
        return
      }
      if (row.getAttribute(ATTR) !== value) row.setAttribute(ATTR, value)
    }

    return {
      inject: ['sessions', 'workspaces', 'uiSession', 'uiSession.sessionStatus'],
      apply(ctx) {
        const sessions = ctx.get('sessions')
        const workspaces = ctx.get('workspaces')
        const statusTable = ctx.get('uiSession.sessionStatus')
        const pendingSource = ctx.get('uiSession').pendingInteractions

        ctx.effect(() => {
          const style = document.createElement('style')
          style.dataset.plugin = PACKAGE
          style.textContent = CSS
          document.head.append(style)
          return () => { style.remove() }
        }, `${PACKAGE}: palette`)

        ctx.effect(() => {
          let disposed = false
          let paintTimer = null
          let rotateTimer = null
          let cursor = 0
          let currentKey = null
          let activeCount = 0

          const unsubscribe = []
          const observer = new MutationObserver(() => { schedule() })
          /** Re-target the row watcher when the browsing area is remounted.
              This one watches only direct body children, so it stays cheap
              while chat output streams. */
          const mountWatch = new MutationObserver(() => { watchRows(); schedule() })
          /** The browsing area when the sidebar exposes it; watching only that
              region keeps streaming chat output from scheduling sidebar paints. */
          let observed = null

          /**
           * Watch the narrowest root that contains the rows. The sidebar mounts
           * asynchronously, so the first mutations may arrive before it exists.
           */
          function watchRows() {
            const target = document.querySelector('[data-sidebar-list-area]') ?? document.body
            if (target === observed) return
            observer.disconnect()
            observer.observe(target, {
              childList: true,
              subtree: true,
              attributes: true,
              attributeFilter: ['data-row-key'],
            })
            observed = target
          }

          /** Merge a burst of mount/unmount mutations into one paint. */
          function schedule() {
            if (disposed || paintTimer !== null) return
            paintTimer = setTimeout(() => {
              paintTimer = null
              watchRows()
              paint()
            }, PAINT_DELAY_MS)
          }

          /** Keep the rotation timer alive exactly while several directories are active. */
          function ensureRotation(on) {
            if (on && rotateTimer === null) {
              rotateTimer = setInterval(() => {
                if (activeCount > 1) {
                  cursor = (cursor + 1) % activeCount
                  paint()
                }
              }, ROTATE_MS)
            } else if (!on && rotateTimer !== null) {
              clearInterval(rotateTimer)
              rotateTimer = null
            }
          }

          /** Read one snapshot per dependency and derive every rendered row's mark. */
          function paint() {
            if (disposed) return
            const list = sessions.list.getSnapshot()
            const workspaceState = workspaces.list.getSnapshot()
            const statusSnapshot = statusTable.getSnapshot()
            const pendingSnapshot = pendingSource.getSnapshot()
            const archived = new Set(workspaceState.archivedSessionIds)
            const byId = list.byId
            const projections = list.projectionsBySession
            const workspacesById = new Map()
            const workspacesByPath = new Map()
            const paths = []
            const items = workspaceState.items

            const statusOf = (id) => statusSnapshot.get(id)
            const pendingOf = (id) => pendingSnapshot.get(id)

            for (const workspace of items) {
              workspacesById.set(workspace.workspaceId, workspace)
              if (typeof workspace.path === 'string' && workspace.path !== '') {
                workspacesByPath.set(workspace.path, workspace.workspaceId)
                paths.push(workspace.path)
              }
            }

            /** Per-session mark, keyed by id. */
            const states = new Map()
            for (const id of list.ids) {
              // A session is accounted to its owning workspace; subagent and
              // side sessions never get a row of their own. The blank row is
              // the provisional New Session and owns no status.
              const summary = byId[id]
              if (summary === undefined) continue
              if (summary.blank) continue
              if (summary.origin === 'subagent' || summary.origin === 'side') continue
              if (archived.has(id)) continue
              const status = statusOf(id)
              const pending = status?.pendingInteraction ?? pendingOf(id)
              if (pending !== undefined && PENDING_KINDS.has(pending.kind)) {
                states.set(id, 'wait')
                continue
              }
              const running = typeof status?.running === 'boolean'
                ? status.running
                : summary.running === true
              if (running) {
                states.set(id, 'run')
                continue
              }
              // A Session whose own turn is idle can still be working through a
              // direct subagent; the host treats that as live activity too.
              const catalog = projections[id]?.values?.subagentCatalog
              let childRunning = false
              if (Array.isArray(catalog)) {
                for (const child of catalog) {
                  const childStatus = statusOf(child.id)
                  const childLive = typeof childStatus?.running === 'boolean'
                    ? childStatus.running
                    : byId[child.id]?.running === true
                  if (childLive) {
                    childRunning = true
                    break
                  }
                }
              }
              if (childRunning) {
                states.set(id, 'run')
                continue
              }
              if (status?.completionUnread === true) {
                states.set(id, status.completionFailed === true ? 'fail' : 'done')
              }
            }

            // Directory activity comes from every workspace's own sessions,
            // whether or not its rows are rendered right now.
            const own = new Map()
            const accounted = new Set()
            for (const workspace of items) {
              let active = false
              for (const id of workspace.sessionIds) {
                accounted.add(id)
                if (states.has(id)) active = true
              }
              if (active) own.set(workspace.workspaceId, true)
            }
            // The "Ungrouped" bucket is a directory row too; its key is ''.
            let ungroupedActive = false
            for (const id of states.keys()) {
              if (!accounted.has(id)) ungroupedActive = true
            }
            if (ungroupedActive) own.set('', true)

            // Rows rendered right now, in visual order. A tree row hidden under
            // a folded ancestor has no row here at all.
            const rendered = new Map()
            for (const row of document.querySelectorAll(WORKSPACE_ROW)) {
              const raw = row.getAttribute('data-row-key')
              if (raw === null) continue
              const key = raw.slice('workspace:'.length)
              rendered.set(key, row.getAttribute('aria-expanded'))
            }

            // Lift a hidden active directory's light to its nearest rendered
            // collapsed ancestor so a folded tree still shows the activity;
            // a rendered active directory keeps the light itself.
            const activeKeys = new Set()
            for (const [key, isActive] of own) {
              if (!isActive) continue
              if (rendered.has(key)) {
                activeKeys.add(key)
                continue
              }
              const path = workspacesById.get(key)?.path
              if (typeof path !== 'string' || path === '') continue
              let parentPath = owningParent(path, paths)
              let guard = 0
              while (parentPath !== undefined && guard < 32) {
                guard += 1
                const parentId = workspacesByPath.get(parentPath)
                if (parentId === undefined) break
                if (rendered.has(parentId)) {
                  if (rendered.get(parentId) === 'false') activeKeys.add(parentId)
                  break
                }
                const parentPathValue = workspacesById.get(parentId)?.path
                if (typeof parentPathValue !== 'string' || parentPathValue === '') break
                parentPath = owningParent(parentPathValue, paths)
              }
            }

            // Rotation walks the rendered directory rows in visual order, so a
            // hidden directory never consumes a turn of the light.
            const order = []
            for (const key of rendered.keys()) {
              if (activeKeys.has(key)) order.push(key)
            }
            activeCount = order.length
            if (activeCount === 0) {
              cursor = 0
              currentKey = null
            } else {
              cursor %= activeCount
              currentKey = order[cursor]
            }
            ensureRotation(activeCount > 1)

            for (const row of document.querySelectorAll(ROW_SELECTOR)) {
              const raw = row.getAttribute('data-row-key')
              if (raw === null) continue
              const separator = raw.indexOf(':')
              if (separator < 0) continue
              const kind = raw.slice(0, separator)
              const key = raw.slice(separator + 1)
              if (kind === 'session') {
                setMark(row, states.get(key) ?? '')
              } else if (kind === 'workspace') {
                if (!activeKeys.has(key)) setMark(row, '')
                else setMark(row, key === currentKey ? 'active-focus' : 'active')
              }
            }
          }

          for (const source of [sessions.list, workspaces.list, statusTable, pendingSource]) {
            if (source !== undefined && typeof source.subscribe === 'function') {
              unsubscribe.push(source.subscribe(() => { schedule() }))
            }
          }
          watchRows()
          mountWatch.observe(document.body ?? document.documentElement, { childList: true })

          paint()

          return () => {
            disposed = true
            observer.disconnect()
            mountWatch.disconnect()
            if (paintTimer !== null) clearTimeout(paintTimer)
            if (rotateTimer !== null) clearInterval(rotateTimer)
            for (const off of unsubscribe) {
              try { off() } catch { /* a disposed source may already be gone */ }
            }
            for (const row of document.querySelectorAll(ROW_SELECTOR)) row.removeAttribute(ATTR)
          }
        }, `${PACKAGE}: row marks`)
      },
    }
  },
})

# dsh-workspace-status-glow

A neon "activity light" for the DeepSeek Harness sidebar: see which workspace directories are busy, which session is waiting for you, and which one just finished, without expanding directories or opening sessions.

Requires DSH `^0.3.0-rc.2`. Client-only and read-only; no dependencies and no build step.

![Actual screenshot: active directories glowing cyber cyan and running sessions with short electric-blue ticks](docs/status.jpg)

## Install

Search for `dsh-workspace-status-glow` in **Plugins → Discover**, or run:

```sh
dsh plugin --profile web add dsh-workspace-status-glow
```

(Replace `web` with the profile you use.)

You can also add this directory as a local plugin through **Plugins → Add plugin**, or:

```sh
dsh plugin --profile <profile> add /path/to/dsh-workspace-status-glow
```

Refresh or reopen the DSH window after installing. Turn the bundle off in **Plugins → Installed** to restore the plain sidebar.

## What it shows

![State colour overview: cyan directories and blue, amber, emerald session rows](docs/preview.svg)

### Directory rows (cyber cyan)

As soon as a directory contains a session that is **running**, **waiting for your approval or answer**, or **finished with an unread result**, its folder glyph, expand arrow and title light up cyber cyan:

- a full-height neon bar on the leading edge plus a soft glow;
- a light band that sweeps across the row;
- a 1px perimeter ring with a travelling highlight.

When several directories are active, each holds the light for 1.5 seconds and then the light moves to the next directory in display order. The other active directories keep a quieter cyan bar, wash and outline, so you can always count how many are busy. A single active directory stays lit.

### Session rows (by state)

| State | Colour | Meaning |
| --- | --- | --- |
| Running (B) | Electric blue | A turn is executing in this session |
| Waiting (C) | Neon amber | An approval, plan review or your answer is pending |
| Finished (D) | Neon emerald | The turn finished and is unread (clears when opened or marked read) |
| Failed | Rose | Finished and unread, but the turn ended with an execution error |

Session rows are the second level: their leading mark is a **2×8px short tick** (a quarter of the 32px row height) centred inside the row padding, clearly shorter than a directory's mark. Directory rows use the host's 3px full-height bar on the outer edge, so the two levels read apart at a glance. The paint uses only `background-image` and `box-shadow`, so the host's hover, selected and menu-open backgrounds remain visible.

### Folding and grouping

- Directory marks do not depend on session rows being rendered, so a folded directory keeps glowing.
- In the tree grouping, activity from a directory hidden under a collapsed ancestor is lifted onto the nearest visible collapsed ancestor.
- A session with a live subagent is shown as running, matching the host's own behaviour.
- Archived sessions, the blank "new session" placeholder, and sessions with `subagent` or `side` origin do not count.

### Reduced motion

With the system's "reduce motion" setting on, the sweeping band and travelling ring stop; the static neon bar, wash, glow and outline stay.

## Notes and limits

- **Client-only**: reads existing snapshots of `sessions`, `workspaces` and `uiSession.sessionStatus` (including `pendingInteractions`). It writes no session data and makes no requests.
- **No DOM restructuring**: it only sets or removes a `data-dshws` attribute on the two row kinds and injects one `<style>` element. Disabling the plugin removes all listeners, timers, attributes and styles.
- **Coexists with other plugins**: it does not replace the trailing status text (so plugins such as `dsh-codex-status` keep working) or take over existing rows, menus or clicks.
- **Not a theme**: colours are the plugin's own neon palette (cyan, blue, amber, green, failed rose), with one set for light and one for dark. It does not follow arbitrary theme tokens and does not change other surfaces.
- **Sidebar list only**: search results, hover cards and session lists in panels are out of scope.
- Currently for the **Web client** (including the desktop app's Web surface).

## Development

```sh
node --check client.js
node --check index.js
npm test
```

`client.js` is the browser module (`window.__ModuleLoader__.load` plus `ctx.effect`); `index.js` is only the activatable Host entry. `test/` uses Node's built-in test runner with a small fake DOM and covers session classification, directory activity, folded-tree lifting, rotation, clearing and teardown.

See [README.md](README.md) (Chinese) for the primary documentation, and [CHANGELOG.md](CHANGELOG.md) for release history.

## License

[MIT](LICENSE)

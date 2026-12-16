# Changelog

## 1.0.0 — 2026-12-16

- First public release.
- Workspace directory rows glow cyber cyan while any Session in them is running, waiting for approval or an answer, or finished with an unread result. Multiple active directories take the light in turn, in display order.
- Collapsed directories keep signalling; activity in a hidden nested directory is lifted to the nearest visible collapsed ancestor.
- Session rows glow by state: blue while running, amber while waiting for you, emerald when a finished turn is unread, rose when that turn failed. Session rows are the second level: their leading mark is a short 2x8px tick, clearly shorter than a directory's full-height bar, so the two levels stay distinct. A light band sweeps across each row; reduced-motion disables the moving highlights.
- Read-only and client-only: no Session data is changed, no request is made, and the existing status-text plugins keep working.

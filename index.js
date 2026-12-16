/**
 * Host half of the workspace activity glow bundle.
 *
 * The feature is presentation-only: the Client module (./client.js) derives
 * every state from read-only Client snapshots and paints the sidebar rows. The
 * Host side registers no tools, writes no Session data and sends no requests,
 * so this entry exists only to give the bundle an activatable plugin row.
 */
export function apply() {}

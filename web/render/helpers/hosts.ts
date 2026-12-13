// One claim, run in every host view a surface appears in. A display property that must hold
// wherever the surface is hosted (kb:lesson/surface-never-measured-against-its-host) is one
// test body looped over the views here, never a copy per view: copies drift, and the copy
// on the host least looked at ends up asserting the least (docs/conventions.md § Writing tests).
// The spec owns how a host is opened and registers the test; this owns the views and their names.

/** A host view: Focus, Tiles at its fixture's density, or Tiles at a named density. */
export type HostView = "Focus" | "Tiles" | "2×2 tile" | "3×2 tile";

/** How a test title names `host`: "in Focus", "in Tiles", "in a 2×2 tile". */
export function inHost(host: HostView): string {
  return host === "Focus" || host === "Tiles" ? `in ${host}` : `in a ${host}`;
}

/** Calls `register` once per host with the host and its title phrase ("in a 3×2 tile"). The
 * spec registers the test itself, so Playwright reports it at the spec's line, not here. */
export function forEachHost(
  hosts: readonly HostView[],
  register: (host: HostView, where: string) => void,
): void {
  for (const host of hosts) register(host, inHost(host));
}

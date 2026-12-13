export function parseSessionParam(params: URLSearchParams): number | null {
  const raw = params.get("session");
  return raw !== null && /^\d+$/.test(raw) ? Number(raw) : null;
}

export function docPopoutUrl(sessionId: number, path: string): string {
  return `/doc.html?session=${sessionId}&path=${encodeURIComponent(path)}`;
}

export function notePopoutUrl(sessionId: number): string {
  return `/note.html?session=${sessionId}`;
}

/** `doc.ts`'s pop-out target — `path` is the initial file to open, from `location.search`;
 * `null` when the URL carried none (the body shows the placeholder). */
export interface StandaloneTarget {
  sessionId: number;
  path: string | null;
}

/** The doc page's query parse. `null` when `?session=` is missing or isn't a bare non-negative integer —
 * `doc.ts` then has no id to build a reader around at all, the nearest honest thing left
 * to show. */
export function parseStandaloneQuery(search: string): StandaloneTarget | null {
  const params = new URLSearchParams(search);
  const sessionId = parseSessionParam(params);
  if (sessionId === null) return null;
  return { sessionId, path: params.get("path") };
}

export function parseNoteQuery(search: string): number | null {
  return parseSessionParam(new URLSearchParams(search));
}

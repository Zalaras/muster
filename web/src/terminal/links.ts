export interface PathMatch {
  start: number;
  end: number;
  text: string;
  path: string;
}

const URL_RUN = /https?:\/\/\S+/g;
const PATH_RUN = /(?:^|(?<=[\s"'`([<={,]))(?:~\/|\/)[^\s"'`<>|;*?]*/g;
const TRAILING_PUNCTUATION = /[.,:;!)\]}]+$/;
const LINE_SUFFIX = /(?::\d+){1,2}$/;

export function stripLineSuffix(text: string): string {
  return text.replace(LINE_SUFFIX, "");
}

export function isOpenableUrl(uri: string): boolean {
  try {
    const { protocol } = new URL(uri);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

function urlRanges(line: string): Array<[number, number]> {
  return Array.from(line.matchAll(URL_RUN), (m): [number, number] => [
    m.index,
    m.index + m[0].length,
  ]);
}

function hasBody(path: string): boolean {
  const body = path.startsWith("~/") ? path.slice(2) : path.slice(1);
  return body.length > 0 && !body.startsWith("/");
}

export function findPathLinks(line: string): PathMatch[] {
  const urls = urlRanges(line);
  const matches: PathMatch[] = [];
  for (const m of line.matchAll(PATH_RUN)) {
    const text = m[0].replace(TRAILING_PUNCTUATION, "");
    const start = m.index;
    const end = start + text.length;
    const path = stripLineSuffix(text);
    if (!hasBody(path)) continue;
    if (urls.some(([from, to]) => start < to && end > from)) continue;
    matches.push({ start, end, text, path });
  }
  return matches;
}

export function linkHint(text: string): string {
  return `⌘-click to open ${text}`;
}

export type OpenPathOutcome = "opened" | "revealed" | "failed";

export function openPathNotice(outcome: OpenPathOutcome, path: string): string {
  switch (outcome) {
    case "opened":
      return `Opened ${path}`;
    case "revealed":
      return `Shown in Finder ${path}`;
    case "failed":
      return `Could not open ${path}`;
  }
}

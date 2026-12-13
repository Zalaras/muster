// Lookups into a loaded render fixture by the names a scenario gives its sessions and groups.
// A scenario names each session and group once; a lookup that finds none or several fails
// naming the fixture, so a generator change that renames one surfaces here, not as a
// confusing locator miss.
import type { RenderFixture, Session } from "./harness";

/** The fixture's one session titled `title`. */
export function sessionTitled(fixture: RenderFixture, title: string): Session {
  const matches = fixture.snapshot.sessions.filter((s) => s.title === title);
  const [session] = matches;
  if (matches.length !== 1 || !session) {
    throw new Error(
      `fixture ${fixture.scenario} has ${matches.length} sessions titled "${title}", not one`,
    );
  }
  return session;
}

/** Every fixture session's title, in snapshot order; the scenario must title each one. */
export function titlesOf(fixture: RenderFixture): string[] {
  return fixture.snapshot.sessions.map((s) => {
    if (s.title === null)
      throw new Error(`fixture ${fixture.scenario}: session ${s.id} is untitled`);
    return s.title;
  });
}

/** The fixture's one group named `name`. */
export function groupNamed(
  fixture: RenderFixture,
  name: string,
): RenderFixture["snapshot"]["groups"][number] {
  const matches = fixture.snapshot.groups.filter((g) => g.name === name);
  const [group] = matches;
  if (matches.length !== 1 || !group) {
    throw new Error(
      `fixture ${fixture.scenario} has ${matches.length} groups named "${name}", not one`,
    );
  }
  return group;
}

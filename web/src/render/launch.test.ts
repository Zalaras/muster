import { describe, expect, it } from "vitest";
import { launchFooterView, resumeFooterView } from "./launch";

describe("launchFooterView — the target readout", () => {
  it.each([
    ["an em dash and no branch while nothing is listed (path null)", null, null, "—", null],
    [
      "the path with no branch clause when no recent's branch matches",
      "/Users/bob/muster",
      null,
      "/Users/bob/muster",
      null,
    ],
    [
      "the path and ' · <branch>' when a matching recent's branch is known",
      "/Users/bob/muster",
      "plan/foo",
      "/Users/bob/muster",
      " · plan/foo",
    ],
    ["no branch when there is no path, even with a branch", null, "plan/foo", "—", null],
  ])("%s", (_name, path, branch, wantPath, wantBranch) => {
    expect(launchFooterView(path, branch)).toEqual({ path: wantPath, branch: wantBranch });
  });
});

// `title === null` means "nothing selected", full stop: a selected-but-untitled row resolves
// its "(untitled)" fallback before reaching this function, and a directory alone must not
// override that.
describe("resumeFooterView — the Resume tab's 'Resume <title> in <path>' readout", () => {
  it.each([
    ["a dash with no suffix while nothing is selected", null, null, "—", null],
    [
      "the title and ' in <directory>' once a row is selected",
      "fix the thing",
      "/Users/bob/muster",
      "fix the thing",
      " in /Users/bob/muster",
    ],
    ["a dash when the title is null, even with a directory", null, "/Users/bob/muster", "—", null],
    ["a dash when the directory is null, even with a title", "fix the thing", null, "—", null],
  ])("%s", (_name, title, directory, wantPath, wantSuffix) => {
    expect(resumeFooterView(title, directory)).toEqual({ path: wantPath, suffix: wantSuffix });
  });
});

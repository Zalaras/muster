import { describe, expect, it } from "vitest";
import { controlKeyOf } from "./focuskeep";

describe("controlKeyOf", () => {
  it.each([
    {
      name: "action + id is an action button",
      ds: { action: "end", id: "7" },
      want: { sessionId: 7, action: "end" },
    },
    {
      name: "session id alone is a session root",
      ds: { sessionId: "7" },
      want: { sessionId: 7, action: undefined },
    },
    {
      name: "action + id wins over a session id",
      ds: { action: "end", id: "7", sessionId: "3" },
      want: { sessionId: 7, action: "end" },
    },
    {
      name: "an empty id is 0",
      ds: { action: "end", id: "" },
      want: { sessionId: 0, action: "end" },
    },
    { name: "action without id", ds: { action: "end" }, want: null },
    { name: "id without action", ds: { id: "7" }, want: null },
    { name: "empty dataset (a non-control)", ds: {}, want: null },
    { name: "non-numeric id with no session id", ds: { action: "end", id: "x" }, want: null },
    {
      name: "non-numeric id falls through to the session root",
      ds: { action: "end", id: "x", sessionId: "3" },
      want: { sessionId: 3, action: undefined },
    },
    { name: "non-numeric session id", ds: { sessionId: "x" }, want: null },
    { name: "NaN id", ds: { action: "end", id: "NaN" }, want: null },
    { name: "Infinity session id", ds: { sessionId: "Infinity" }, want: null },
  ])("$name", ({ ds, want }) => {
    expect(controlKeyOf(ds)).toEqual(want);
  });
});

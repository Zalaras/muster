import { describe, expect, it } from "vitest";
import { CARD_VISIBLE_MS, createCardStack, type NewCard, titleWithCount } from "./notifycards";

function card(id: string, sound = false): NewCard {
  return { id, event: "permission", title: "t", body: "b", sessionId: 1, sound };
}

describe("createCardStack", () => {
  it("lists newest first and ignores a duplicate id", () => {
    const stack = createCardStack();
    stack.add(card("a"));
    stack.add(card("b"));
    stack.add(card("a"));
    expect(stack.cards().map((c) => c.id)).toEqual(["b", "a"]);
  });

  it("dismiss removes a card and reports whether it existed", () => {
    const stack = createCardStack();
    stack.add(card("a"));
    expect(stack.dismiss("a")).toBe(true);
    expect(stack.dismiss("a")).toBe(false);
    expect(stack.cards()).toEqual([]);
  });

  it("a hidden tab keeps cards waiting, never stamps or expires them", () => {
    const stack = createCardStack();
    stack.add(card("a", true));
    expect(stack.tick(false, 1_000_000)).toEqual({ chime: false, changed: false });
    expect(stack.waitingCount()).toBe(1);
    expect(stack.cards()[0]!.visibleSince).toBeNull();
  });

  it("a visible tab stamps waiting cards and chimes only for a sound card", () => {
    const stack = createCardStack();
    stack.add(card("quiet"));
    expect(stack.tick(true, 100)).toEqual({ chime: false, changed: false });
    stack.add(card("loud", true));
    expect(stack.tick(true, 200).chime).toBe(true);
    expect(stack.waitingCount()).toBe(0);
  });

  it("a stamped card does not chime again", () => {
    const stack = createCardStack();
    stack.add(card("a", true));
    stack.tick(true, 0);
    expect(stack.tick(true, 1000).chime).toBe(false);
  });

  it("expires a card CARD_VISIBLE_MS after it became visible, not before", () => {
    const stack = createCardStack();
    stack.add(card("a"));
    stack.tick(true, 1000);
    expect(stack.tick(true, 1000 + CARD_VISIBLE_MS - 1).changed).toBe(false);
    expect(stack.tick(true, 1000 + CARD_VISIBLE_MS).changed).toBe(true);
    expect(stack.cards()).toEqual([]);
  });

  it("the expiry clock starts when the tab shows, not when the card arrived", () => {
    const stack = createCardStack();
    stack.add(card("a"));
    stack.tick(false, 0);
    stack.tick(true, 60_000);
    expect(stack.cards()).toHaveLength(1);
  });
});

describe("titleWithCount", () => {
  it.each([
    ["Muster", 2, true, "(2) Muster"],
    ["(2) Muster", 3, true, "(3) Muster"],
    ["(2) Muster", 0, true, "Muster"],
    ["(2) Muster", 2, false, "Muster"],
    ["Muster", 0, false, "Muster"],
  ])("%j waiting %i hidden %s -> %j", (current, waiting, hidden, expected) => {
    expect(titleWithCount(current, waiting, hidden)).toBe(expected);
  });
});

describe("createCardStack held tick", () => {
  it("a hold restarts stamped clocks: alive at close+7.9s, gone at close+8s", () => {
    const stack = createCardStack();
    stack.add(card("a"));
    stack.tick(true, 0);
    expect(stack.tick(true, 60_000, true)).toEqual({ chime: false, changed: false });
    expect(stack.tick(true, 70_000)).toEqual({ chime: false, changed: false });
    expect(stack.tick(true, 70_000 + CARD_VISIBLE_MS - 100).changed).toBe(false);
    expect(stack.tick(true, 70_000 + CARD_VISIBLE_MS).changed).toBe(true);
    expect(stack.cards()).toEqual([]);
  });

  it("without a hold a stamped card expires on its own clock", () => {
    const stack = createCardStack();
    stack.add(card("a"));
    stack.tick(true, 0);
    expect(stack.tick(true, CARD_VISIBLE_MS).changed).toBe(true);
  });

  it("waiting cards are not stamped under a hold, and chime at close", () => {
    const stack = createCardStack();
    stack.add(card("a", true));
    expect(stack.tick(true, 100, true)).toEqual({ chime: false, changed: false });
    expect(stack.cards()[0]!.visibleSince).toBeNull();
    expect(stack.tick(true, 200).chime).toBe(true);
    expect(stack.cards()[0]!.visibleSince).toBe(200);
  });

  it("a hidden tab after a hold keeps the restart pending", () => {
    const stack = createCardStack();
    stack.add(card("a"));
    stack.tick(true, 0);
    stack.tick(true, 1_000, true);
    expect(stack.tick(false, 50_000)).toEqual({ chime: false, changed: false });
    expect(stack.tick(true, 60_000).changed).toBe(false);
    expect(stack.cards()[0]!.visibleSince).toBe(60_000);
    expect(stack.tick(true, 60_000 + CARD_VISIBLE_MS).changed).toBe(true);
  });
});

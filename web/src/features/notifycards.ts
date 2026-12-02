import type { NotifyEvent } from "../protocol/notify";

export const CARD_VISIBLE_MS = 8000;

export interface NoticeCard {
  id: string;
  event: NotifyEvent;
  title: string;
  body: string;
  sessionId: number | null;
  sound: boolean;
  visibleSince: number | null;
}

export type NewCard = Omit<NoticeCard, "visibleSince">;

export interface CardTick {
  chime: boolean;
  changed: boolean;
}

export interface CardStack {
  cards(): readonly NoticeCard[];
  add(card: NewCard): void;
  dismiss(id: string): boolean;
  tick(visible: boolean, nowMs: number, held?: boolean): CardTick;
  waitingCount(): number;
}

export function createCardStack(): CardStack {
  let cards: NoticeCard[] = [];
  let wasHeld = false;

  function restartClocks(nowMs: number): void {
    for (const card of cards) {
      if (card.visibleSince !== null) card.visibleSince = nowMs;
    }
  }

  function stampVisible(nowMs: number): boolean {
    let chime = false;
    for (const card of cards) {
      if (card.visibleSince !== null) continue;
      card.visibleSince = nowMs;
      if (card.sound) chime = true;
    }
    return chime;
  }

  return {
    cards: () => cards,
    add(card) {
      if (cards.some((c) => c.id === card.id)) return;
      cards = [{ ...card, visibleSince: null }, ...cards];
    },
    dismiss(id) {
      const next = cards.filter((c) => c.id !== id);
      const removed = next.length !== cards.length;
      cards = next;
      return removed;
    },
    tick(visible, nowMs, held = false) {
      if (held) {
        wasHeld = true;
        return { chime: false, changed: false };
      }
      if (!visible) return { chime: false, changed: false };
      if (wasHeld) {
        wasHeld = false;
        restartClocks(nowMs);
      }
      const chime = stampVisible(nowMs);
      const next = cards.filter(
        (c) => c.visibleSince === null || nowMs - c.visibleSince < CARD_VISIBLE_MS,
      );
      const changed = next.length !== cards.length;
      cards = next;
      return { chime, changed };
    },
    waitingCount: () => cards.filter((c) => c.visibleSince === null).length,
  };
}

const TITLE_PREFIX = /^\(\d+\) /;

export function titleWithCount(current: string, waiting: number, hidden: boolean): string {
  const base = current.replace(TITLE_PREFIX, "");
  return hidden && waiting > 0 ? `(${waiting}) ${base}` : base;
}

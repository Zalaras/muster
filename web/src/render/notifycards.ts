export interface NoticeCardView {
  id: string;
  event: string;
  stripe: string;
  title: string;
  body: string;
}

export interface NoticeCardHandlers {
  onOpen: (id: string) => void;
  onDismiss: (id: string) => void;
}

export function buildNoticeCard(card: NoticeCardView, handlers: NoticeCardHandlers): HTMLElement {
  const root = document.createElement("div");
  root.className = "notify-card";
  root.dataset["event"] = card.event;
  root.style.setProperty("--notify-stripe", `var(--${card.stripe})`);

  const open = document.createElement("button");
  open.type = "button";
  open.className = "notify-card-body";
  const title = document.createElement("span");
  title.className = "notify-card-title";
  title.textContent = card.title;
  const body = document.createElement("span");
  body.className = "notify-card-text";
  body.textContent = card.body;
  open.append(title, body);
  open.addEventListener("click", () => handlers.onOpen(card.id));

  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.className = "notify-card-dismiss";
  dismiss.setAttribute("aria-label", "Dismiss notification");
  dismiss.textContent = "×";
  dismiss.addEventListener("click", () => handlers.onDismiss(card.id));

  root.append(open, dismiss);
  return root;
}

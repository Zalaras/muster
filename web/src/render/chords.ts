export function fillChords(root: ParentNode, label: (actionType: string) => string): void {
  for (const span of root.querySelectorAll<HTMLElement>("[data-chord]")) {
    span.textContent = label(span.dataset["chord"] ?? "");
  }
}

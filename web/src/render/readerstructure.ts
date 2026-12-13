import { type Attrs, type Child, button, el } from "../dom";

const SVG_NS = "http://www.w3.org/2000/svg";

function hiddenNode<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = el(tag, attrs, ...children);
  element.hidden = true;
  return element;
}

function svgNode(tag: string, attrs: Attrs): SVGElement {
  const element = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
  return element;
}

function findIcon(): SVGElement {
  const icon = svgNode("svg", {
    viewBox: "0 0 16 16",
    width: "13",
    height: "13",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.6",
    "stroke-linecap": "round",
    "aria-hidden": "true",
  });
  icon.append(
    svgNode("circle", { cx: "6.5", cy: "6.5", r: "4.5" }),
    svgNode("path", { d: "M10 10l4.5 4.5" }),
  );
  return icon;
}

function buildDocbar(): HTMLElement {
  const chg = el("span", { class: "chg" }, el("i", { "aria-hidden": "true" }));
  chg.append(el("span", { class: "chgtext" }));
  return el(
    "div",
    { class: "docbar" },
    el("span", { class: "badge" }, "plan"),
    el("span", { class: "fname" }),
    el("span", { class: "path" }),
    chg,
    el("a", { class: "ib", target: "_blank", rel: "noopener" }, "pop out ↗"),
    button(
      {
        class: "arr",
        "data-role": "arr-nav",
        "aria-label": "File explorer",
        "aria-expanded": "true",
      },
      "›",
    ),
  );
}

function buildFind(): HTMLElement {
  const bar = hiddenNode(
    "div",
    { class: "find-bar", "data-role": "find-bar" },
    el("input", {
      type: "search",
      class: "find-query",
      "data-role": "find-query",
      "aria-label": "Search document",
      autocomplete: "off",
      spellcheck: "false",
    }),
    el("span", { class: "find-count", "data-role": "find-count", role: "status" }),
    button({ class: "fbtn", "data-role": "find-previous", "aria-label": "Previous match" }, "↑"),
    button({ class: "fbtn", "data-role": "find-next", "aria-label": "Next match" }, "↓"),
    button({ class: "fbtn", "data-role": "find-close", "aria-label": "Close search" }, "×"),
  );
  const open = button({
    class: "fbtn find-open",
    "data-role": "find-open",
    "aria-label": "Search document",
  });
  open.hidden = true;
  open.append(findIcon());
  return el("div", { class: "find" }, open, bar);
}

function buildNav(): HTMLElement {
  const claudeToggle = button(
    {
      class: "claude-sum",
      "data-role": "claude-toggle",
      "aria-label": "Claude",
      "aria-expanded": "false",
    },
    el("span", { class: "car", "aria-hidden": "true" }, "▸"),
    el("span", { class: "lbl" }, "claude"),
    el(
      "span",
      { class: "chips", "data-role": "claude-chips" },
      el("span", { class: "chip", "data-role": "plan-chip" }, "no plan"),
      el("span", { class: "chip", "data-role": "tmp-chip" }),
    ),
  );
  return el(
    "nav",
    { class: "rnav", "aria-label": "Documents" },
    claudeToggle,
    el("div", { class: "plan-slot", "data-role": "plan-slot" }),
    el("div", { class: "scratch-rows", "data-role": "scratch-rows" }),
    el("div", { class: "sep" }),
    button(
      {
        class: "hd toggle",
        "data-role": "files-toggle",
        "aria-expanded": "true",
        "aria-label": "Files",
      },
      el("span", { class: "dir" }),
    ),
    el("input", {
      type: "search",
      class: "filter",
      placeholder: "filter files…",
      "aria-label": "Filter files",
    }),
    el("div", { class: "tree", "data-role": "tree" }),
    el("div", { class: "sep" }),
    button(
      {
        class: "hd toggle",
        "data-role": "outline-toggle",
        "aria-expanded": "true",
        "aria-label": "Outline",
      },
      "outline",
    ),
    el("div", { class: "outline", "data-role": "outline" }),
  );
}

function buildDiagramModal(): HTMLElement {
  return el(
    "dialog",
    { class: "modal diagram-modal", "aria-label": "Diagram" },
    el(
      "div",
      { class: "diagram-stage", "data-zoom": "1.00", tabindex: "0" },
      el("div", { class: "diagram-canvas" }),
    ),
    el(
      "div",
      { class: "modal-foot diagram-toolbar" },
      button({ class: "btn diagram-zoom-in", "aria-label": "Zoom in" }, "+"),
      button({ class: "btn diagram-zoom-out", "aria-label": "Zoom out" }, "−"),
      button({ class: "btn diagram-zoom-reset", "aria-label": "Reset zoom" }, "fit"),
      button({ class: "btn diagram-close" }, "Close"),
    ),
  );
}

export function buildReaderRoot(): HTMLElement {
  return el(
    "section",
    { class: "reader" },
    buildDocbar(),
    hiddenNode("div", { class: "reader-notice", role: "status" }),
    el("article", { class: "md", tabindex: "-1" }),
    buildFind(),
    buildNav(),
    buildDiagramModal(),
  );
}

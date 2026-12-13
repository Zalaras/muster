import {
  type DiagramPassOptions,
  currentDiagramTheme,
  mintDiagramInstance,
  renderDiagrams,
  rerenderDiagrams,
} from "./diagrams";
import { buildFrontmatterNode } from "./frontmatternode";
import { type OutlineEntry, renderMarkdown } from "./markdown";

export type { OutlineEntry } from "./markdown";

export interface MarkdownOptions {
  isCurrent?(): boolean;
}

export interface MarkdownRender {
  outline: OutlineEntry[];
  diagrams: Promise<void>;
}

interface HostPasses {
  generation: number;
  chain: Promise<void>;
}

const passesByHost = new WeakMap<HTMLElement, HostPasses>();

function passOptions(
  host: HTMLElement,
  generation: number,
  opts: MarkdownOptions,
): DiagramPassOptions {
  return {
    instance: mintDiagramInstance(),
    theme: currentDiagramTheme(),
    isCurrent: () =>
      passesByHost.get(host)?.generation === generation && (opts.isCurrent?.() ?? true),
  };
}

export function renderMarkdownInto(
  host: HTMLElement,
  text: string,
  opts: MarkdownOptions = {},
): MarkdownRender {
  const { fragment, outline, frontmatter } = renderMarkdown(text);
  const frontmatterNode = buildFrontmatterNode(frontmatter);
  if (frontmatterNode) fragment.prepend(frontmatterNode);
  host.replaceChildren(fragment);
  const generation = (passesByHost.get(host)?.generation ?? 0) + 1;
  const passes: HostPasses = { generation, chain: Promise.resolve() };
  passesByHost.set(host, passes);
  passes.chain = renderDiagrams(host, passOptions(host, generation, opts));
  return { outline, diagrams: passes.chain };
}

export function replaceHostContent(host: HTMLElement, ...nodes: Node[]): void {
  const passes = passesByHost.get(host);
  if (passes) passes.generation += 1;
  host.replaceChildren(...nodes);
}

export function rerenderMarkdownDiagrams(
  host: HTMLElement,
  opts: MarkdownOptions = {},
): Promise<void> {
  const passes = passesByHost.get(host);
  if (!passes) return Promise.resolve();
  passes.chain = passes.chain
    .catch(() => {})
    .then(() => rerenderDiagrams(host, passOptions(host, passes.generation, opts)));
  return passes.chain;
}

export function selectionToCopy(selection: string): string | null {
  return selection.trim().length === 0 ? null : selection;
}

export async function copySelection(
  selection: string,
  writeText: (text: string) => Promise<void>,
  onCopied: () => void,
): Promise<void> {
  const text = selectionToCopy(selection);
  if (text === null) return;
  try {
    await writeText(text);
  } catch {
    return;
  }
  onCopied();
}

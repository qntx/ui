/** The shared emoji-search ranking normalization: NFKC, lowercase, trimmed, whitespace collapsed. */
export function normalizeQuery(input: string): string {
  return input.normalize("NFKC").toLowerCase().trim().replaceAll(/\s+/g, " ");
}

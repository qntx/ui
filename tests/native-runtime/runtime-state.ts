/** Deep-link state selection for the runtime proof: `qntxfixture://runtime/<state>`. */
export const RUNTIME_STATES = [
  "pressable",
  "pressable-pressed",
  "sheet-open",
  "context-menu",
] as const;
export type RuntimeState = (typeof RUNTIME_STATES)[number];

export function parseRuntimeState(url: string | null | undefined): RuntimeState | undefined {
  if (url === null || url === undefined) {
    return undefined;
  }
  const match = /^qntxfixture:\/\/runtime\/([\w-]+)\/?$/.exec(url);
  if (match === null) {
    return undefined;
  }
  return (RUNTIME_STATES as ReadonlyArray<string>).includes(match[1] ?? "")
    ? (match[1] as RuntimeState)
    : undefined;
}

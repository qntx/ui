/**
 * Deep-link states the runtime proof shoots: `qntxfixture://runtime/<state>`. The fixture app keeps
 * its own copy of this parser in `tests/consumer/expo/src/runtime-state.ts` (it ships as a
 * standalone package and cannot import repo code); a drifted state name fails the real run with the
 * ready-marker timeout.
 */
export const RUNTIME_STATES = ["screen", "sheet-open"] as const;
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

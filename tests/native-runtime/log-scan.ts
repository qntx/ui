/**
 * Metro and build log scanner: lines carrying a React Native or Metro error marker fail the runtime
 * proof even when every screenshot looks clean.
 */

const ERROR_MARKERS = ["Invariant Violation", "Unable to resolve"] as const;
const METRO_ERROR_LEVEL = /(?:^|\s)ERROR(?=\s|$)/;
const ERROR_WORD = /\b(?:Error|[A-Z][a-z0-9]*Error)(?=[:\s]|$)/;
// oxlint-disable-next-line eslint/no-control-regex -- ANSI escape stripping is the point
const ANSI_ESCAPE = /\u001B\[[0-?]*[ -/]*[@-~]/g;

export function findLogErrors(text: string): string[] {
  return text
    .replaceAll(ANSI_ESCAPE, "")
    .split("\n")
    .filter(
      (line) =>
        METRO_ERROR_LEVEL.test(line) ||
        ERROR_MARKERS.some((marker) => line.includes(marker)) ||
        ERROR_WORD.test(line),
    )
    .map((line) => line.trim());
}

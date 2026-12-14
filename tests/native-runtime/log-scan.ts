/**
 * Metro and build log scanner: lines carrying a React Native or Metro error marker fail the runtime
 * proof even when every screenshot looks clean.
 */

const ERROR_MARKERS = ["ERROR", "Error:", "Invariant Violation", "Unable to resolve"] as const;

export function findLogErrors(text: string): string[] {
  return text
    .split("\n")
    .filter((line) => ERROR_MARKERS.some((marker) => line.includes(marker)))
    .map((line) => line.trim());
}

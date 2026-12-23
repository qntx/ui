/**
 * The inverse of the generator's delta-hex encoding: ascending inclusive `[first, last]` ranges
 * from space-separated tokens — each token is the hex gap from the previous range's last code point
 * (0 before the first) to this range's first, plus `+<hex length - 1>` for a multi-point range.
 */
export function decodeRanges(encoded: string): ReadonlyArray<readonly [number, number]> {
  const ranges: Array<readonly [number, number]> = [];
  let prevLast = 0;
  for (const token of encoded.split(" ")) {
    const [gap, extra] = token.split("+");
    const first = prevLast + Number.parseInt(gap ?? "0", 16);
    const last = first + (extra === undefined ? 0 : Number.parseInt(extra, 16));
    ranges.push([first, last]);
    prevLast = last;
  }
  return ranges;
}

/** Binary search over the sorted, non-overlapping inclusive ranges. */
export function inRanges(ranges: ReadonlyArray<readonly [number, number]>, cp: number): boolean {
  let lo = 0;
  let hi = ranges.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const range = ranges[mid];
    if (range === undefined) {
      return false;
    }
    const [first, last] = range;
    if (cp < first) {
      hi = mid - 1;
    } else if (cp > last) {
      lo = mid + 1;
    } else {
      return true;
    }
  }
  return false;
}

/**
 * Membership test over an encoded range string. The string decodes once, on the first call — never
 * at module scope, so importing is free.
 */
export function rangeSet(encoded: string): (cp: number) => boolean {
  let ranges: ReadonlyArray<readonly [number, number]> | undefined;
  return (cp) => {
    ranges ??= decodeRanges(encoded);
    return inRanges(ranges, cp);
  };
}

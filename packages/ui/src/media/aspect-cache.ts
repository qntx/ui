/**
 * Session-scoped aspect ratios for media without declared dims: the first load measures and
 * remembers, every later mount reads the same ratio synchronously so a remount's first frame
 * already has the final box height.
 */
const CAPACITY = 1000;

const cache = new Map<string, number>();

export function rememberAspect(url: string, ratio: number): void {
  if (!Number.isFinite(ratio) || ratio <= 0) {
    return;
  }
  cache.delete(url);
  cache.set(url, ratio);
  if (cache.size > CAPACITY) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }
}

export function knownAspect(url: string): number | undefined {
  const ratio = cache.get(url);
  if (ratio !== undefined) {
    cache.delete(url);
    cache.set(url, ratio);
  }
  return ratio;
}

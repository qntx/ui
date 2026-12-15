import { useEffect, useState } from "react";

/**
 * Debounced mirror of `value` — updates land `delayMs` after the last change. Search inputs feed
 * this into query hooks so each keystroke does not rescan the index.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);
  return debounced;
}

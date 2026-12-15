import { useEffect, useState } from "react";

/**
 * False for the first painted frame, then true: an entrance transition needs its starting style on
 * screen before the end style lands, or the browser coalesces both and nothing animates.
 */
export function useEntered(): boolean {
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        setEntered(true);
      });
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, []);
  return entered;
}

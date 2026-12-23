import { useSyncExternalStore } from "react";

import { breakpoints } from "../generated/tokens.gen";
import type { Breakpoint } from "./use-breakpoint.types";

const ORDERED = [
  ["sm", breakpoints.sm],
  ["md", breakpoints.md],
  ["lg", breakpoints.lg],
  ["xl", breakpoints.xl],
] as const;

function snapshot(): Breakpoint {
  let active: Breakpoint = "base";
  for (const [name, px] of ORDERED) {
    if (globalThis.matchMedia(`(min-width: ${px}px)`).matches) {
      active = name;
    }
  }
  return active;
}

function subscribe(onChange: () => void): () => void {
  const queries = ORDERED.map(([, px]) => globalThis.matchMedia(`(min-width: ${px}px)`));
  for (const query of queries) {
    query.addEventListener("change", onChange);
  }
  return () => {
    for (const query of queries) {
      query.removeEventListener("change", onChange);
    }
  };
}

export function useBreakpoint(): Breakpoint {
  return useSyncExternalStore(subscribe, snapshot);
}

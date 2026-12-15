import { createContext, use } from "react";

/**
 * `false` while the route's push transition is still running; the native stack fires its own
 * `transitionEnd`. The web and routes opened without a push (tab roots, cold deep links) are always
 * settled. The mobile `Screen` supplies the value.
 */
export const ScreenSettledContext = createContext(true);

export function useScreenSettled(): boolean {
  return use(ScreenSettledContext);
}

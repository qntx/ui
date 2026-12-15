import { createContext, use } from "react";

/**
 * Whether the screen containing the component is the focused route. The native chrome supplies
 * expo-router's `useIsFocused`; every other context — web routes (mounted only while active),
 * tests, galleries — keeps the default `true`.
 */
export const ScreenFocusContext = createContext(true);

export function useScreenFocused(): boolean {
  return use(ScreenFocusContext);
}

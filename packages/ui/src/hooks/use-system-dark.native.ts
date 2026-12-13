import { useColorScheme } from "react-native";

import type { SystemDark } from "./use-system-dark.types";

/**
 * The live OS dark-mode state — `theme-sync` leaves Appearance unspecified when the theme follows
 * the system.
 */
export function useSystemDark(): SystemDark {
  return useColorScheme() === "dark";
}

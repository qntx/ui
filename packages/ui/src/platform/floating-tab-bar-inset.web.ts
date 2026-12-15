import type { FloatingTabBarInset } from "./floating-tab-bar-inset.types";

/**
 * No floating tab bar exists on web — the app layout pads its own main column under the mobile bar
 * and any tab-bar accessory, so list content needs no extra bottom clearance.
 */
export function useFloatingTabBarInset(): FloatingTabBarInset {
  return 0;
}

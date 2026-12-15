import type { OpenAppSettings } from "./open-app-settings.types";

// Browsers have no per-site settings page a script can open, and no web flow asks for a device
// permission that would need one.
export const openAppSettings: OpenAppSettings = () => undefined;

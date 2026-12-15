import { cn } from "../cn";
import type { MenuSize } from "./menu.types";

export const SIZE_CLASSES: Record<MenuSize, { item: string; text: string }> = {
  md: { item: "min-h-13 gap-3 px-4 py-2 text-body font-bold", text: "text-body font-bold" },
  lg: { item: "min-h-14 gap-3 px-4 py-2 text-xl font-bold", text: "text-xl font-bold" },
};

export const MENU_PANEL_CLASS = "bg-surface-raised shadow-popover rounded-xl py-2";
export const MENU_POPUP_CLASS = cn(MENU_PANEL_CLASS, "z-popover w-75");

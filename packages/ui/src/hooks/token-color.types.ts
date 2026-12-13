import type { ColorValue } from "react-native";

/** Resolves a theme token class (`bg-*`, `text-*`, `border-*`) to a platform color. */
export type TokenColor = (className: string) => ColorValue;

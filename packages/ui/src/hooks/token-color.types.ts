import type { ColorClass } from "../generated/tokens.gen";
import type { ColorValue } from "../host.types";

/** Resolves a theme token class (`bg-*`, `text-*`, `border-*`) to a platform color. */
export type TokenColor = (className: ColorClass) => ColorValue;

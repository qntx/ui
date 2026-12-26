import { createUniwindMock } from "@qntx/ui/testing/uniwind";

import { colors } from "./generated/theme";

export const { ScopedTheme, Uniwind, useResolveClassNames, useUniwind, withUniwind } =
  createUniwindMock({
    accent: colors.native.light["accent.solid"],
    product: colors.native.light.product,
    productFill: colors.native.light.productFill,
  });

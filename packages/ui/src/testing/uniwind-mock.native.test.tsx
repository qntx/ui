import { describe, expect, it } from "@jest/globals";

import { colors } from "@qntx/ui-tokens";

import { createUniwindMock } from "../../testing/uniwind";
import type { TokenColor } from "../hooks/token-color.types";

describe("uniwind jest mock", () => {
  it("resolves consumer extension colours over the core light tokens", () => {
    const mock = createUniwindMock({ product: "#123456" });
    expect(mock.useResolveClassNames("bg-product text-line border-product")).toStrictEqual({
      backgroundColor: "#123456",
      color: colors.web.light["border.subtle"],
      borderColor: "#123456",
    });
  });

  it("keeps unresolved and non-colour classes empty", () => {
    const mock = createUniwindMock({ product: "#123456" });
    // @ts-expect-error -- unknown colours fail at typed call sites
    const missing: Parameters<TokenColor>[0] = "bg-missing";
    expect(mock.useResolveClassNames(`${missing} text-body rounded-xl`)).toStrictEqual({});
  });

  it("resolves text-accent to accent.fg and bg-accent/bg-accent-solid to accent.solid", () => {
    const mock = createUniwindMock({
      "accent.solid": "#2C67EC",
      "accent.fg": "#3E7BFF",
    });
    expect(mock.useResolveClassNames("text-accent")).toStrictEqual({ color: "#3E7BFF" });
    expect(mock.useResolveClassNames("bg-accent")).toStrictEqual({ backgroundColor: "#2C67EC" });
    expect(mock.useResolveClassNames("bg-accent-solid")).toStrictEqual({
      backgroundColor: "#2C67EC",
    });
  });

  it("mirrors accent.solid to accent-fg when accent.fg is omitted and preserves explicit overrides", () => {
    const partial = createUniwindMock({ "accent.solid": "#2C67EC" });
    expect(partial.useResolveClassNames("text-accent")).toStrictEqual({ color: "#2C67EC" });
    expect(partial.useResolveClassNames("text-accent-fg")).toStrictEqual({ color: "#2C67EC" });

    const fgFirst = createUniwindMock({ "accent.fg": "#3E7BFF", "accent.solid": "#2C67EC" });
    expect(fgFirst.useResolveClassNames("text-accent")).toStrictEqual({ color: "#3E7BFF" });
    expect(fgFirst.useResolveClassNames("text-accent-fg")).toStrictEqual({ color: "#3E7BFF" });
  });
});

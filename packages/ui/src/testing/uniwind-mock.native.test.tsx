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
});

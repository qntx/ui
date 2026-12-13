import { describe, expect, it } from "vite-plus/test";

import { needsUseClient } from "./check-compiled-output.ts";

describe("needsUseClient", () => {
  it("marks hook and component modules as client modules", () => {
    expect(
      needsUseClient(
        'import { useState } from "react";\nexport function useX(): number { return useState(0)[0]; }\n',
        "x.ts",
      ),
    ).toBe(true);
    expect(needsUseClient("export function Button(): null { return null; }\n", "x.tsx")).toBe(true);
  });

  it("leaves pure modules and barrels unmarked", () => {
    expect(needsUseClient("export const answer = 42;\n", "x.ts")).toBe(false);
    expect(needsUseClient("export { Button } from './button';\n", "index.ts")).toBe(false);
  });
});

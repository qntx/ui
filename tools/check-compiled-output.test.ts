import { describe, expect, it } from "vite-plus/test";

import { needsUseClient } from "../packages/ui/scripts/client-directive.ts";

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

  it("marks a default-exported component as a client module", () => {
    expect(
      needsUseClient("export default function Button(): null { return null; }\n", "x.tsx"),
    ).toBe(true);
    expect(needsUseClient("export default Button;\n", "x.tsx")).toBe(true);
  });

  it("exempts only the root src/index.ts", () => {
    const source = "export function Button(): null { return null; }\n";
    expect(needsUseClient(source, "src/index.ts")).toBe(false);
    expect(needsUseClient(source, "/repo/packages/ui/src/index.ts")).toBe(false);
    expect(needsUseClient(source, "src/primitives/index.ts")).toBe(true);
  });

  it("leaves pure modules and barrels unmarked", () => {
    expect(needsUseClient("export const answer = 42;\n", "x.ts")).toBe(false);
    expect(needsUseClient("export { formatCount } from './format';\n", "index.ts")).toBe(false);
  });
});

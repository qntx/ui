import { describe, expect, it } from "vite-plus/test";

import { gitleaksAsset } from "./check-secrets.ts";

describe("gitleaksAsset", () => {
  it("selects the pinned release asset for supported platforms", () => {
    expect(gitleaksAsset("darwin", "arm64")).toBe("darwin_arm64");
    expect(gitleaksAsset("linux", "x64")).toBe("linux_x64");
  });

  it("rejects an unsupported platform/architecture pair", () => {
    expect(() => gitleaksAsset("plan9", "arm64")).toThrow("no pinned archive");
  });
});

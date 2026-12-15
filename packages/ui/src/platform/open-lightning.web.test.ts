import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { openLightning } from "./open-lightning.web";

describe("openLightning (web)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hands a lightning URI to the browser", () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { assign });
    openLightning("lightning:lnbc1abc");
    expect(assign).toHaveBeenCalledWith("lightning:lnbc1abc");
  });

  it("refuses anything that is not a lightning URI", () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { assign });
    // oxlint-disable-next-line eslint/no-script-url -- a script URL must be refused
    openLightning("javascript:alert(1)");
    openLightning("lightning:lnbc1 injected");
    openLightning("https://example.com");
    expect(assign).not.toHaveBeenCalled();
  });
});

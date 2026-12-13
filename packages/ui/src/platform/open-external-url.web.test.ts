import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { testHttp } from "../testing/brands";
import { openExternalUrl } from "./open-external-url";

describe("openExternalUrl (web)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens http(s) URLs in a new browsing context without opener access", () => {
    const open = vi.spyOn(globalThis, "open").mockReturnValue(null);
    openExternalUrl(testHttp("https://example.com/image.png"));
    expect(open).toHaveBeenCalledWith(
      "https://example.com/image.png",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("ignores non-http hrefs", () => {
    const open = vi.spyOn(globalThis, "open").mockReturnValue(null);
    // oxlint-disable-next-line eslint/no-script-url -- a malicious URL must be rejected
    openExternalUrl(testHttp("javascript:alert(1)"));
    openExternalUrl(testHttp("/notes/abc"));
    expect(open).not.toHaveBeenCalled();
  });
});

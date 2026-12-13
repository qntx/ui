import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { openBrowserAsync } from "expo-web-browser";

import { testHttp } from "../testing/brands";
import { openExternalUrl } from "./open-external-url";

jest.mock("expo-web-browser", () => ({
  openBrowserAsync: jest.fn(async () => {}),
}));

describe("openExternalUrl (native)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("opens http(s) URLs in the in-app browser", () => {
    openExternalUrl(testHttp("https://example.com/image.png"));
    expect(openBrowserAsync).toHaveBeenCalledWith("https://example.com/image.png");
  });

  it("ignores non-http hrefs", () => {
    // oxlint-disable-next-line eslint/no-script-url -- a malicious URL must be rejected
    openExternalUrl(testHttp("javascript:alert(1)"));
    openExternalUrl(testHttp("/notes/abc"));
    expect(openBrowserAsync).not.toHaveBeenCalled();
  });
});

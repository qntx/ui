import { describe, expect, it, vi } from "vite-plus/test";

import {
  formatCount,
  formatDecimalSeparator,
  formatFullTime,
  formatList,
  formatRelativeTime,
} from "./format";

const NOW = Math.floor(new Date("2026-09-27T12:00:00Z").getTime() / 1000);

describe("formatRelativeTime", () => {
  it("reads the given now text for under a minute and for future timestamps", () => {
    expect(formatRelativeTime(NOW - 30, NOW, "en", "now")).toBe("now");
    expect(formatRelativeTime(NOW + 120, NOW, "en", "now")).toBe("now");
    expect(formatRelativeTime(NOW - 30, NOW, "zh-Hans", "刚刚")).toBe("刚刚");
  });

  it("formats narrow minutes", () => {
    expect(formatRelativeTime(NOW - 5 * 60, NOW, "en", "now")).toBe("5m");
    expect(formatRelativeTime(NOW - 5 * 60, NOW, "zh-Hans", "刚刚")).toBe("5分钟");
  });

  it("formats narrow hours", () => {
    expect(formatRelativeTime(NOW - 3 * 3600, NOW, "en", "now")).toBe("3h");
    expect(formatRelativeTime(NOW - 3 * 3600, NOW, "zh-Hans", "刚刚")).toBe("3小时");
  });

  it("formats same-year dates without the year", () => {
    const sep1 = Math.floor(new Date("2026-09-01T12:00:00").getTime() / 1000);
    const now = Math.floor(new Date("2026-09-27T12:00:00").getTime() / 1000);
    expect(formatRelativeTime(sep1, now, "en", "now")).toBe("Sep 1");
    expect(formatRelativeTime(sep1, now, "zh-Hans", "刚刚")).toBe("9月1日");
  });

  it("formats other-year dates with the year", () => {
    const old = Math.floor(new Date("2025-09-26T12:00:00").getTime() / 1000);
    const now = Math.floor(new Date("2026-09-27T12:00:00").getTime() / 1000);
    expect(formatRelativeTime(old, now, "en", "now")).toBe("Sep 26, 2025");
    expect(formatRelativeTime(old, now, "zh-Hans", "刚刚")).toBe("2025年9月26日");
  });
});

describe("formatFullTime", () => {
  it("formats medium date with short time per locale", () => {
    const en = formatFullTime(NOW, "en");
    const zh = formatFullTime(NOW, "zh-Hans");
    expect(en).toContain("2026");
    expect(en).not.toBe(zh);
    expect(zh).toContain("2026");
  });
});

describe("formatCount", () => {
  it.each([
    [0, "0"],
    [999, "999"],
    [1000, "1K"],
    [1234, "1.2K"],
    [9999, "10K"],
    [12345, "12.3K"],
    [1_000_000, "1M"],
    [3_400_000, "3.4M"],
    [1_230_000_000, "1.2B"],
  ])("formats %i as %s in English", (n, expected) => {
    expect(formatCount(n, "en")).toBe(expected);
  });

  it.each([
    [0, "0"],
    [999, "999"],
    [1000, "1000"],
    [9999, "9999"],
    [10_000, "1万"],
    [12_345, "1.2万"],
    [99_999, "10万"],
    [1_000_000, "100万"],
    [120_000_000, "1.2亿"],
  ])("formats %i as %s in zh-Hans", (n, expected) => {
    expect(formatCount(n, "zh-Hans")).toBe(expected);
  });
});

describe("formatList", () => {
  it("joins names in a conjunction per locale", () => {
    const names = ["Alice", "Bob", "Carol"];
    expect(formatList(names, "en")).toBe("Alice, Bob, and Carol");
    expect(formatList(names, "zh-Hans")).toBe("Alice、Bob和Carol");
  });
});

describe("formatDecimalSeparator", () => {
  it("reads the locale's decimal separator", () => {
    expect(formatDecimalSeparator("en")).toBe(".");
    expect(formatDecimalSeparator("fr")).toBe(",");
  });
});

describe("formatter cache", () => {
  it("constructs nothing on a second call with the same locale and options", () => {
    const numberSpy = vi.spyOn(Intl, "NumberFormat");
    formatCount(1111, "en");
    const afterFirst = numberSpy.mock.calls.length;
    formatCount(2222, "en");
    expect(numberSpy).toHaveBeenCalledTimes(afterFirst);
    numberSpy.mockRestore();

    const listSpy = vi.spyOn(Intl, "ListFormat");
    formatList(["a"], "zh-Hans");
    const afterListFirst = listSpy.mock.calls.length;
    formatList(["b", "c"], "zh-Hans");
    expect(listSpy).toHaveBeenCalledTimes(afterListFirst);
    listSpy.mockRestore();
  });
});

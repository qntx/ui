import { describe, expect, it } from "vite-plus/test";

import { formatMediaTime } from "./format-time";

describe("formatMediaTime", () => {
  it("renders m:ss below an hour", () => {
    expect(formatMediaTime(0)).toBe("0:00");
    expect(formatMediaTime(61)).toBe("1:01");
    expect(formatMediaTime(3599)).toBe("59:59");
  });

  it("rounds down by default", () => {
    expect(formatMediaTime(0.2)).toBe("0:00");
    expect(formatMediaTime(59.5)).toBe("0:59");
    expect(formatMediaTime(59.5, "down")).toBe("0:59");
  });

  it("rounds up on demand so a remaining second still shows", () => {
    expect(formatMediaTime(0.2, "up")).toBe("0:01");
    expect(formatMediaTime(59.5, "up")).toBe("1:00");
  });

  it("switches to h:mm:ss at an hour", () => {
    expect(formatMediaTime(3600)).toBe("1:00:00");
    expect(formatMediaTime(3725)).toBe("1:02:05");
  });

  it("clamps non-finite and negative input to zero", () => {
    expect(formatMediaTime(-3)).toBe("0:00");
    expect(formatMediaTime(Number.NaN)).toBe("0:00");
    expect(formatMediaTime(-3, "up")).toBe("0:00");
    expect(formatMediaTime(Number.POSITIVE_INFINITY)).toBe("0:00");
  });
});

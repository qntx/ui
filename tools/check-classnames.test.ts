import { describe, expect, it } from "vite-plus/test";

import { classReason } from "./check-classnames.ts";

describe("classReason", () => {
  it("rejects forbidden raw CSS colours", () => {
    expect(classReason("text-[#fff]")).toContain("arbitrary values are banned");
  });

  it("accepts token utilities and platform variants", () => {
    expect(classReason("web:bg-card")).toBeNull();
    expect(classReason("text-body")).toBeNull();
  });
});

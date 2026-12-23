import { describe, expect, it } from "vite-plus/test";

import { cn } from "./cn";

describe("cn", () => {
  it("joins class names", () => {
    expect(cn("a", "b")).toBe("a b");
  });

  it("merges conflicting tailwind classes", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });

  it("handles falsy inputs and arrays", () => {
    expect(cn("a", null, undefined, ["c"])).toBe("a c");
  });

  it("merges level radii with each other and with the classic sizes", () => {
    expect(cn("rounded-block", "rounded-nested")).toBe("rounded-nested");
    expect(cn("rounded-xl", "rounded-block")).toBe("rounded-block");
    expect(cn("rounded-card", "rounded-block")).toBe("rounded-block");
  });

  it("merges logical radii per side and corner", () => {
    expect(cn("rounded-s-block", "rounded-s-nested")).toBe("rounded-s-nested");
    expect(cn("rounded-s-card", "rounded-ss-sm")).toBe("rounded-s-card rounded-ss-sm");
    expect(cn("rounded-e-card", "rounded-e-xl")).toBe("rounded-e-xl");
  });

  it("keeps custom font-size tokens out of the color group", () => {
    expect(cn("text-muted", "text-2xs")).toBe("text-muted text-2xs");
    expect(cn("text-2xs", "text-muted")).toBe("text-2xs text-muted");
  });

  it("merges font-size classes", () => {
    expect(cn("text-xs", "text-lg")).toBe("text-lg");
  });

  it("merges text color classes", () => {
    expect(cn("text-ink", "text-danger")).toBe("text-danger");
  });

  it("merges z-index classes", () => {
    expect(cn("z-popover", "z-modal")).toBe("z-modal");
  });

  it("merges custom spacing tokens", () => {
    expect(cn("h-header", "h-tab")).toBe("h-tab");
    expect(cn("w-fab", "w-12")).toBe("w-12");
  });

  it("merges control utilities by property", () => {
    expect(cn("rounded-card min-h-9 px-4", "min-h-control-md px-control-lg rounded-control")).toBe(
      "min-h-control-md px-control-lg rounded-control",
    );
  });

  it("merges shadow tokens", () => {
    expect(cn("shadow-popover", "shadow-none")).toBe("shadow-none");
  });
});

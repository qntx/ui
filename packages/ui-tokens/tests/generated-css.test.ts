import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { designSystem, NATIVE_ENTRY, WEB_ENTRY } from "./support";

function candidates(css: Array<string | null>): string {
  return css.filter((entry): entry is string => entry !== null).join("\n");
}

describe("generated card-edge utilities", () => {
  const webCss = readFileSync(join(import.meta.dirname, "../generated/tailwind.css"), "utf8");
  const nativeCss = readFileSync(join(import.meta.dirname, "../generated/uniwind.css"), "utf8");

  it("lays the card edge on web and keeps it out of the Uniwind stylesheet", () => {
    expect(webCss).toContain("@utility card-edge {");
    expect(webCss).toContain("@utility card-edge-open-t {");
    expect(webCss).toContain("@utility card-edge-open-b {");
    expect(webCss).toContain("@media (min-width: 500px)");
    expect(nativeCss).not.toContain("@media (min-width: 500px)");
    expect(nativeCss).not.toContain("@utility card-edge");
  });

  it("leaves the tailwindcss import to the consumer", () => {
    expect(webCss).not.toContain('@import "tailwindcss"');
    expect(nativeCss).not.toContain('@import "tailwindcss"');
    expect(nativeCss).not.toContain('@import "uniwind"');
  });
});

describe("generated radius utilities", () => {
  it("emits logical radius utilities on web", async () => {
    const ds = await designSystem(WEB_ENTRY);
    const css = candidates(
      ds.candidatesToCss([
        "rounded-s-md",
        "rounded-e-card",
        "rounded-ss-sm",
        "rounded-ee-xl",
        "rounded-t-card",
      ]),
    );
    expect(css).toContain("border-start-start-radius: 6px;");
    expect(css).toContain("border-end-start-radius: 6px;");
    expect(css).toContain("border-start-start-radius: 7.64px;");
    expect(css).toContain("border-start-end-radius: var(--qntx-radius-card);");
    expect(css).toContain("border-end-end-radius: var(--qntx-radius-card);");
    expect(css).toContain("border-start-end-radius: var(--qntx-squircle-card);");
    expect(css).toContain("border-start-start-radius: 4px;");
    expect(css).toContain("border-end-end-radius: 16px;");
    expect(css).toContain("border-top-left-radius: var(--qntx-radius-card);");
    expect(css).toContain("corner-shape: superellipse(1.43);");
  });

  it("emits logical radius utilities on native", async () => {
    const ds = await designSystem(NATIVE_ENTRY);
    const css = candidates(
      ds.candidatesToCss([
        "rounded-s-md",
        "rounded-e-card",
        "rounded-ss-sm",
        "rounded-ee-xl",
        "rounded-t-card",
      ]),
    );
    expect(css).toContain("border-start-start-radius: 6px;");
    expect(css).toContain("border-end-start-radius: 6px;");
    expect(css).toContain("border-start-end-radius: var(--qntx-radius-card);");
    expect(css).toContain("border-end-end-radius: var(--qntx-radius-card);");
    expect(css).toContain("border-start-start-radius: 4px;");
    expect(css).toContain("border-end-end-radius: 16px;");
    expect(css).toContain("border-top-left-radius: var(--qntx-radius-card);");
    expect(css).not.toContain("corner-shape: superellipse");
  });

  it("has no physical radius direction left", async () => {
    const webDs = await designSystem(WEB_ENTRY);
    const nativeDs = await designSystem(NATIVE_ENTRY);
    expect(webDs.candidatesToCss(["rounded-l-md"])).toStrictEqual([null]);
    expect(nativeDs.candidatesToCss(["rounded-l-md"])).toStrictEqual([null]);
  });
});


describe("generated RFC 0006 responsive defaults", () => {
  const webCss = readFileSync(join(import.meta.dirname, "../generated/tailwind.css"), "utf8");
  const nativeCss = readFileSync(join(import.meta.dirname, "../generated/uniwind.css"), "utf8");

  it("emits the compact desktop type and control scales only at wide web widths", () => {
    expect(webCss).toContain("--text-body: calc(0.9375rem * var(--qntx-text-scale));");
    expect(webCss).toContain("--min-height-control-md: 36px;");
    expect(webCss).toContain("--spacing-control-md: 16px;");
    const wide = webCss.slice(webCss.indexOf("@media (min-width: 500px)"));
    for (const line of [
      "--text-body: calc(0.875rem * var(--qntx-text-scale));",
      "--text-body--line-height: calc(1.25rem * var(--qntx-text-scale));",
      "--text-reading: calc(0.9375rem * var(--qntx-text-scale));",
      "--text-reading--line-height: calc(1.5rem * var(--qntx-text-scale));",
      "--text-label-sm: calc(0.8125rem * var(--qntx-text-scale));",
      "--text-label-sm--line-height: calc(1.125rem * var(--qntx-text-scale));",
      "--text-code: calc(0.8125rem * var(--qntx-text-scale));",
      "--text-code--line-height: calc(1.25rem * var(--qntx-text-scale));",
      "--min-height-control-sm: 28px;",
      "--spacing-control-sm: 8px;",
      "--min-height-control-md: 32px;",
      "--spacing-control-md: 12px;",
      "--min-height-control-lg: 40px;",
      "--spacing-control-lg: 16px;",
    ]) {
      expect(wide).toContain(line);
    }
    expect(nativeCss).toContain("--text-body: 15px;");
    expect(nativeCss).toContain("--min-height-control-md: 36px;");
    expect(nativeCss).toContain("--spacing-control-md: 16px;");
    expect(nativeCss).not.toContain("--min-height-control-md: 32px;");
  });

  it("emits the reading, compact label and code utilities on both platforms", async () => {
    for (const entry of [WEB_ENTRY, NATIVE_ENTRY]) {
      const ds = await designSystem(entry);
      for (const cls of ["text-reading", "text-label-sm", "text-code"]) {
        expect(ds.candidatesToCss([cls])[0], cls).not.toBeNull();
      }
    }
  });
});

describe("generated native platform tokens", () => {
  it("pins font families per platform", async () => {
    const ds = await designSystem(NATIVE_ENTRY);
    const plain = candidates(ds.candidatesToCss(["font-sans", "font-mono"]));
    expect(plain).toContain("font-family: var(--font-sans);");
    expect(plain).toContain("font-family: var(--font-mono);");
    const android = candidates(ds.candidatesToCss(["android:font-sans", "android:font-mono"]));
    expect(android).toContain("@media android");
    expect(android).toContain("font-family: var(--font-sans);");
    expect(android).toContain("font-family: var(--font-mono);");
  });

  it("emits border-x-hairline on native", async () => {
    const ds = await designSystem(NATIVE_ENTRY);
    expect(candidates(ds.candidatesToCss(["border-x-hairline"]))).toContain(
      "border-inline-width: hairlineWidth();",
    );
  });
});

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

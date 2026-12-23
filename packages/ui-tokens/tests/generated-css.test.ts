import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { core } from "../src/core";
import { colorStem } from "../src/emit/shared";
import { designSystem, NATIVE_ENTRY, WEB_ENTRY } from "./support";

describe("generated wide surface overlay", () => {
  const webCss = readFileSync(join(import.meta.dirname, "../generated/tailwind.css"), "utf8");
  const nativeCss = readFileSync(join(import.meta.dirname, "../generated/uniwind.css"), "utf8");

  it("lays the wide web floor in card and emits every wide overlay entry in both themes", () => {
    const start = webCss.indexOf("@media (min-width: 500px)");
    expect(start).toBeGreaterThanOrEqual(0);
    const overlay = webCss.slice(start, webCss.indexOf("[data-accent=", start));
    expect(overlay).toContain(
      `--qntx-light-base: ${core.brands.meowl.colors["bg.surface"].light};`,
    );
    expect(overlay).toContain(`--qntx-dark-base: ${core.brands.meowl.colors["bg.surface"].dark};`);
    for (const theme of ["light", "dark"] as const) {
      for (const [key, value] of Object.entries(core.brands.meowl.wide[theme])) {
        expect(overlay).toContain(`--qntx-${theme}-${colorStem(key)}: ${value};`);
      }
    }
    expect(webCss).toContain("@utility card-edge {");
    expect(webCss).toContain("@utility card-edge-open-t {");
    expect(webCss).toContain("@utility card-edge-open-b {");
  });

  it("keeps the wide overlay and card-edge utilities out of the Uniwind stylesheet", () => {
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
    expect(ds.candidatesToCss(["rounded-s-md"])).toMatchInlineSnapshot(`
      [
        ".rounded-s-md {
        border-start-start-radius: 8px;
        border-end-start-radius: 8px;
        &.squircle {
          @supports (corner-shape: superellipse(2)) {
            border-start-start-radius: 10.19px;
            border-end-start-radius: 10.19px;
            corner-shape: superellipse(1.43);
          }
        }
      }
      ",
      ]
    `);
    expect(ds.candidatesToCss(["rounded-e-card"])).toMatchInlineSnapshot(`
      [
        ".rounded-e-card {
        border-start-end-radius: var(--qntx-radius-card);
        border-end-end-radius: var(--qntx-radius-card);
        &.squircle {
          @supports (corner-shape: superellipse(2)) {
            border-start-end-radius: var(--qntx-squircle-card);
            border-end-end-radius: var(--qntx-squircle-card);
            corner-shape: superellipse(1.43);
          }
        }
      }
      ",
      ]
    `);
    expect(ds.candidatesToCss(["rounded-ss-sm"])).toMatchInlineSnapshot(`
      [
        ".rounded-ss-sm {
        border-start-start-radius: 4px;
        &.squircle {
          @supports (corner-shape: superellipse(2)) {
            border-start-start-radius: 5.10px;
            corner-shape: superellipse(1.43);
          }
        }
      }
      ",
      ]
    `);
    expect(ds.candidatesToCss(["rounded-ee-xl"])).toMatchInlineSnapshot(`
      [
        ".rounded-ee-xl {
        border-end-end-radius: 16px;
        &.squircle {
          @supports (corner-shape: superellipse(2)) {
            border-end-end-radius: 20.38px;
            corner-shape: superellipse(1.43);
          }
        }
      }
      ",
      ]
    `);
    expect(ds.candidatesToCss(["rounded-t-card"])).toMatchInlineSnapshot(`
      [
        ".rounded-t-card {
        border-top-left-radius: var(--qntx-radius-card);
        border-top-right-radius: var(--qntx-radius-card);
        &.squircle {
          @supports (corner-shape: superellipse(2)) {
            border-top-left-radius: var(--qntx-squircle-card);
            border-top-right-radius: var(--qntx-squircle-card);
            corner-shape: superellipse(1.43);
          }
        }
      }
      ",
      ]
    `);
  });

  it("emits logical radius utilities on native", async () => {
    const ds = await designSystem(NATIVE_ENTRY);
    expect(ds.candidatesToCss(["rounded-s-md"])).toMatchInlineSnapshot(`
      [
        ".rounded-s-md {
        border-start-start-radius: 8px;
        border-end-start-radius: 8px;
      }
      ",
      ]
    `);
    expect(ds.candidatesToCss(["rounded-e-card"])).toMatchInlineSnapshot(`
      [
        ".rounded-e-card {
        border-start-end-radius: var(--qntx-radius-card);
        border-end-end-radius: var(--qntx-radius-card);
      }
      ",
      ]
    `);
    expect(ds.candidatesToCss(["rounded-ss-sm"])).toMatchInlineSnapshot(`
      [
        ".rounded-ss-sm {
        border-start-start-radius: 4px;
      }
      ",
      ]
    `);
    expect(ds.candidatesToCss(["rounded-ee-xl"])).toMatchInlineSnapshot(`
      [
        ".rounded-ee-xl {
        border-end-end-radius: 16px;
      }
      ",
      ]
    `);
    expect(ds.candidatesToCss(["rounded-t-card"])).toMatchInlineSnapshot(`
      [
        ".rounded-t-card {
        border-top-left-radius: var(--qntx-radius-card);
        border-top-right-radius: var(--qntx-radius-card);
      }
      ",
      ]
    `);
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
    expect(ds.candidatesToCss(["font-sans"])).toMatchInlineSnapshot(`
      [
        ".font-sans {
        font-family: var(--font-sans);
      }
      ",
      ]
    `);
    expect(ds.candidatesToCss(["font-mono"])).toMatchInlineSnapshot(`
      [
        ".font-mono {
        font-family: var(--font-mono);
      }
      ",
      ]
    `);
    expect(ds.candidatesToCss(["android:font-sans"])).toMatchInlineSnapshot(`
      [
        "@media android {
        .android\\:font-sans {
          font-family: var(--font-sans);
        }
      }
      ",
      ]
    `);
    expect(ds.candidatesToCss(["android:font-mono"])).toMatchInlineSnapshot(`
      [
        "@media android {
        .android\\:font-mono {
          font-family: var(--font-mono);
        }
      }
      ",
      ]
    `);
  });

  it("emits border-x-hairline on native", async () => {
    const ds = await designSystem(NATIVE_ENTRY);
    expect(ds.candidatesToCss(["border-x-hairline"])).toMatchInlineSnapshot(`
      [
        ".border-x-hairline {
        border-inline-width: hairlineWidth();
      }
      ",
      ]
    `);
  });
});

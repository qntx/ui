import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

import { collectSpecimens, statesOnPlatform } from "../../tools/gen-gallery.ts";

// The visual clock is fixed at 2023-11-14T23:13:20.000Z: social's SEED_BASE (1_700_000_000)
// plus one hour, kept so same-named qntx/ui and social gallery baselines remain comparable.
const FIXED_TIME = new Date("2023-11-14T23:13:20.000Z");
const ROOT = fileURLToPath(new URL("../..", import.meta.url));

type Theme = "light" | "dark";

const SPECIMENS = collectSpecimens(ROOT).filter((s) => s.platforms.includes("web"));

test.describe.configure({ mode: "parallel" });

test.describe("gallery specimens", () => {
  for (const specimen of SPECIMENS) {
    const states = statesOnPlatform(specimen, "web");
    if (states.length === 0) {
      continue;
    }
    for (const theme of ["light", "dark"] satisfies Theme[]) {
      for (const width of specimen.responsive ? [375, 1280] : [375]) {
        test(`${specimen.component} ${width} ${theme}`, async ({ page }) => {
          await page.setViewportSize({ width, height: 844 });
          // Animated media freeze to their first frame under reduced motion, which keeps
          // consecutive screenshots stable.
          await page.emulateMedia({ reducedMotion: "reduce" });
          await page.clock.setFixedTime(FIXED_TIME);
          await page.goto(`/${specimen.group}/${specimen.component}?theme=${theme}`);
          await expect(page.getByTestId("gallery")).toBeVisible({ timeout: 30_000 });
          await page.waitForLoadState("networkidle");
          // Lazy media only fetches once it enters the viewport — walk every frame into view
          // first so the completeness check doesn't deadlock on off-screen lazy images.
          for (const state of states) {
            await page.getByTestId(`gallery-preview-${state}`).scrollIntoViewIfNeeded();
          }
          await page.waitForFunction(() => [...document.images].every((img) => img.complete));
          // The Audio specimen renders real media elements whose duration only arrives with the
          // metadata — wait for HAVE_METADATA so the `m:ss / m:ss` line is stable. Require one
          // element too: `every` over zero elements would pass vacuously.
          await page.waitForFunction((requireAudio) => {
            const els = [...document.querySelectorAll("audio")];
            return els.every((el) => el.readyState >= 1) && (!requireAudio || els.length > 0);
          }, specimen.component === "Audio");
          await page.evaluate(async () => document.fonts.ready);
          for (const state of states) {
            const frame = page.getByTestId(`gallery-preview-${state}`);
            await frame.scrollIntoViewIfNeeded();
            await expect.soft(frame).toHaveScreenshot(
              `gallery-${specimen.group}-${specimen.component}-${state}-${width}-${theme}.png`,
              // Video playback positions are unstable, and spinner SMIL animations keep running
              // under `animations: "disabled"`.
              {
                maxDiffPixels: 0,
                mask: [page.locator("video"), page.locator("svg.qntx-spinner")],
              },
            );
          }
        });
      }
    }
  }
});

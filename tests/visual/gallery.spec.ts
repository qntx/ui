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

test.describe("gallery brand runtime", () => {
  test("missing parameters select Meowl light and every combination reaches html", async ({
    page,
  }) => {
    await page.goto("/");
    await expect
      .poll(async () =>
        page.evaluate(() => [
          document.documentElement.dataset["brand"],
          document.documentElement.dataset["theme"],
        ]),
      )
      .toEqual(["meowl", "light"]);

    for (const [brand, theme] of [
      ["meowl", "light"],
      ["meowl", "dark"],
      ["qntx", "light"],
      ["qntx", "dark"],
    ] as const) {
      await page.goto(`/?brand=${brand}&theme=${theme}`);
      await expect
        .poll(async () =>
          page.evaluate(() => [
            document.documentElement.dataset["brand"],
            document.documentElement.dataset["theme"],
          ]),
        )
        .toEqual([brand, theme]);
    }
  });

  test("applies the validated brand before the app module executes", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    let releaseModule: (() => void) | undefined;
    const moduleGate = new Promise<void>((resolve) => {
      releaseModule = resolve;
    });
    await page.route(/\/assets\/index-[^/]+\.js$/, async (route) => {
      await moduleGate;
      await route.continue();
    });

    await page.goto("/?brand=qntx&theme=light", { waitUntil: "commit" });
    await page.waitForFunction(() => document.documentElement.dataset["theme"] === "light");
    try {
      const painted = await page.evaluate(
        async () =>
          new Promise<{ brand: string | undefined; background: string }>((resolve) => {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                resolve({
                  brand: document.documentElement.dataset["brand"],
                  background: getComputedStyle(document.body).backgroundColor,
                });
              });
            });
          }),
      );
      expect(painted).toStrictEqual({ brand: "qntx", background: "rgb(243, 243, 243)" });
    } finally {
      releaseModule?.();
    }
    await expect(page.getByTestId("gallery")).toBeVisible();
  });

  test("rejects an unknown explicit brand", async ({ page }) => {
    await page.goto("/?brand=acme");
    await expect(page.getByText("Unknown brand")).toBeVisible();
  });

  test("keeps a root-owned action sheet at the root pair", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.goto("/overlays/ActionSheet?brand=qntx&theme=light");
    await expect(page.getByTestId("gallery")).toBeVisible();
    await page.getByTestId("gallery-theme-Default").getByText("Dark", { exact: true }).click();
    await page.getByTestId("open-actions").click();
    await expect(page.getByTestId("action-read")).toBeVisible();

    const sheet = await page.getByTestId("action-read").evaluate((element) => {
      const boundary = element.closest<HTMLElement>("[data-theme]");
      const card = element.closest<HTMLElement>(".bg-card");
      return {
        atRoot: boundary === document.documentElement,
        brand: boundary?.dataset["brand"],
        theme: boundary?.dataset["theme"],
        card: card === null ? undefined : getComputedStyle(card).backgroundColor,
      };
    });
    expect(sheet).toStrictEqual({
      atRoot: true,
      brand: "qntx",
      theme: "light",
      card: "rgb(255, 255, 255)",
    });
  });

  test("preserves the query across links and history", async ({ page }) => {
    await page.goto("/?brand=qntx&theme=dark");
    await expect(page.getByTestId("gallery")).toBeVisible();
    const first = page.locator('a[href^="/"]').first();
    await expect(first).toHaveAttribute("href", /brand=qntx/);
    await expect(first).toHaveAttribute("href", /theme=dark/);
    await first.click();
    await expect(page.getByTestId("gallery")).toBeVisible();
    expect(new URL(page.url()).search).toBe("?brand=qntx&theme=dark");
    await page.goBack();
    await expect(page.getByTestId("gallery")).toBeVisible();
    expect(new URL(page.url()).search).toBe("?brand=qntx&theme=dark");
  });

  for (const theme of ["light", "dark"] as const) {
    test(`QNTX ${theme} renders a branded specimen`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 844 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.clock.setFixedTime(FIXED_TIME);
      await page.goto(`/actions/Button?brand=qntx&theme=${theme}`);
      await expect(page.getByTestId("gallery")).toBeVisible({ timeout: 30_000 });
      await page.waitForLoadState("networkidle");
      await page.evaluate(async () => document.fonts.ready);
      const frame = page.getByTestId("gallery-preview-Variants");
      await frame.scrollIntoViewIfNeeded();
      await expect(frame).toHaveScreenshot(
        `gallery-actions-Button-Variants-375-qntx-${theme}.png`,
        { maxDiffPixels: 0 },
      );
    });
  }
});

test.describe("gallery web fonts", () => {
  const FONT_FIXTURE = `0123456789, theofPpl'sRubicCnadywBrzGjT.Lkm]JFvgAN-HDMIE"S()xWQYqVáKU=[Oé$:|/%Z;X`;

  test("Meowl makes zero font fetches and QNTX fetches only the Latin pair", async ({ page }) => {
    const fonts: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith(".woff2")) {
        fonts.push(new URL(request.url()).pathname);
      }
    });

    await page.goto("/?brand=meowl");
    await expect(page.getByTestId("gallery")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.evaluate(async () => document.fonts.ready);
    expect(fonts).toEqual([]);

    await page.goto("/?brand=qntx");
    await expect(page.getByTestId("gallery")).toBeVisible();
    await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.textContent = "0x1a2b9f0e";
      probe.style.fontFamily = '"Geist Mono"';
      document.body.append(probe);
    });
    await page.waitForLoadState("networkidle");
    await page.evaluate(async () => document.fonts.ready);
    expect(
      fonts
        .map((path) => path.split("/").at(-1) ?? "")
        .toSorted((left, right) => left.localeCompare(right)),
    ).toEqual([
      expect.stringMatching(/^geist-mono-latin-wght-normal-.*\.woff2$/),
      expect.stringMatching(/^inter-latin-wght-normal-.*\.woff2$/),
    ]);
  });

  test("brand boundaries recompute inherited fonts in both directions", async ({ page }) => {
    await page.goto("/?brand=meowl&theme=light");
    await expect(page.getByTestId("gallery")).toBeVisible();
    const fonts = await page.evaluate(() => {
      const fonts: Record<string, string> = {};
      for (const [key, rootBrand, scopedBrand] of [
        ["meowlToQntx", "meowl", "qntx"],
        ["qntxToMeowl", "qntx", "meowl"],
      ] as const) {
        document.documentElement.dataset["brand"] = rootBrand;
        const boundary = document.createElement("div");
        boundary.dataset["brand"] = scopedBrand;
        boundary.dataset["theme"] = "light";
        boundary.style.display = "contents";
        const text = document.createElement("span");
        text.textContent = "Brand font probe";
        boundary.append(text);
        document.body.append(boundary);
        fonts[key] = getComputedStyle(text).fontFamily;
        boundary.remove();
      }
      document.documentElement.dataset["brand"] = "meowl";
      return fonts;
    });
    expect(fonts["meowlToQntx"]).toContain("Inter");
    expect(fonts["meowlToQntx"]).not.toContain("-apple-system");
    expect(fonts["qntxToMeowl"]).toContain("-apple-system");
    expect(fonts["qntxToMeowl"]).not.toContain("Inter");
  });

  test("metric-adjusted fallbacks match the measured fixture widths", async ({ page }) => {
    await page.goto("/?brand=qntx");
    await expect(page.getByTestId("gallery")).toBeVisible();
    const widths = await page.evaluate(async (sample) => {
      const fixture = (family: string): HTMLSpanElement => {
        const element = document.createElement("span");
        element.textContent = sample;
        element.style.fontFamily = family;
        element.style.fontSize = "20px";
        element.style.fontKerning = "none";
        element.style.fontVariantLigatures = "none";
        element.style.whiteSpace = "pre";
        element.style.position = "absolute";
        element.style.visibility = "hidden";
        document.body.append(element);
        return element;
      };
      const inter = fixture('"Inter"');
      const interFallback = fixture('"Inter Fallback"');
      const mono = fixture('"Geist Mono"');
      const monoFallback = fixture('"Geist Mono Fallback"');
      await document.fonts.ready;
      return {
        inter: inter.getBoundingClientRect().width,
        interFallback: interFallback.getBoundingClientRect().width,
        mono: mono.getBoundingClientRect().width,
        monoFallback: monoFallback.getBoundingClientRect().width,
      };
    }, FONT_FIXTURE);
    expect(Math.abs(widths.inter - widths.interFallback) / widths.inter).toBeLessThanOrEqual(
      0.0025,
    );
    expect(Math.abs(widths.mono - widths.monoFallback) / widths.mono).toBeLessThanOrEqual(0.0025);
  });
});

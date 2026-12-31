import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import { serverTheme } from "../../apps/gallery/theme-hydration.ts";
import { collectSpecimens, collectVisualShots } from "../../tools/gen-gallery.ts";
import type { SpecimenDriver, VisualShot } from "../../tools/gen-gallery.ts";

// The visual clock is fixed at 2023-11-14T23:13:20.000Z: social's SEED_BASE (1_700_000_000)
// plus one hour, kept so same-named qntx/ui and social gallery baselines remain comparable.
const FIXED_TIME = new Date("2023-11-14T23:13:20.000Z");
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const HEIGHT = 844;

const SHOTS = collectVisualShots(collectSpecimens(ROOT));

test.describe.configure({ mode: "parallel" });

function caseName(shot: VisualShot): string {
  const action = shot.action === "static" ? "static" : `${shot.action}-${shot.driverIndex ?? 0}`;
  return [
    shot.specimen.component,
    shot.state,
    `${shot.width}px`,
    shot.theme,
    shot.direction,
    shot.scale,
    action,
  ].join(" ");
}

async function prepareCase(page: Page, shot: VisualShot): Promise<Locator> {
  await page.setViewportSize({ width: shot.width, height: HEIGHT });
  // Animated media freeze to their first frame under reduced motion, which keeps
  // consecutive screenshots stable.
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Timers keep real time for most cases, exactly as the reviewed baselines did. Toast is the
  // exception: its four-second expiry must stay frozen across capture and the axe scan, which is
  // why the issue reserves install + pauseAt for it.
  if (shot.specimen.component === "ToastHost") {
    // Time advances between install and pauseAt, which cannot jump backwards.
    await page.clock.install({ time: FIXED_TIME.getTime() - 60_000 });
    await page.clock.pauseAt(FIXED_TIME);
  } else {
    await page.clock.setFixedTime(FIXED_TIME);
  }
  const search = new URLSearchParams({ theme: shot.theme });
  if (shot.direction === "rtl") {
    search.set("dir", "rtl");
  }
  if (shot.scale === "largest") {
    search.set("scale", "largest");
  }
  await page.goto(
    `/${shot.specimen.group}/${shot.specimen.component}/${shot.state}?${search.toString()}`,
  );
  await expect(page.getByTestId("gallery")).toBeVisible({ timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  const frame = page.getByTestId(`gallery-preview-${shot.state}`);
  await expect(frame).toBeVisible();
  // Lazy media only fetches once it enters the viewport — walk every rendered image into view
  // first so the completeness check doesn't deadlock on off-screen lazy images. Hidden images
  // (the inline-image still frame keeps a display:none img) never scroll into view.
  for (const image of await frame.locator("img").all()) {
    if (await image.isVisible()) {
      await image.scrollIntoViewIfNeeded();
    }
  }
  await page.waitForFunction(() => [...document.images].every((img) => img.complete));
  // Real media elements only publish their duration once metadata arrives — wait for
  // HAVE_METADATA so the `m:ss / m:ss` line is stable. An isolated state may render no
  // media at all, so there is no minimum count.
  await page.waitForFunction(() =>
    [...document.querySelectorAll("audio")].every((el) => el.readyState >= 1),
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.evaluate(() => {
    globalThis.scrollTo(0, 0);
  });
  await frame.scrollIntoViewIfNeeded();
  return frame;
}

function targetLocator(page: Page, frame: Locator, driver: SpecimenDriver): Locator {
  // Every driven target belongs to the isolated frame except `open`, whose target is the
  // already-visible portal content itself.
  return (driver.action === "open" ? page : frame).getByTestId(driver.target).first();
}

async function performDriver(
  page: Page,
  frame: Locator,
  driver: SpecimenDriver,
  name: string,
): Promise<void> {
  const target = targetLocator(page, frame, driver);
  if (driver.action === "open") {
    await expect(target).toBeVisible();
    return;
  }
  await expect(target).toBeVisible();
  if (driver.action === "hover") {
    await target.hover();
    await expect
      .poll(async () => target.evaluate((element) => element.matches(":hover")))
      .toBe(true);
    return;
  }
  if (driver.action === "press") {
    const box = await target.boundingBox();
    if (box === null) {
      throw new Error(`${name}: press target has no bounding box`);
    }
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect
      .poll(async () => target.evaluate((element) => element.matches(":active")))
      .toBe(true);
    return;
  }
  if (driver.action === "focus") {
    const focusable = page.locator(
      "a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
    );
    const maximumTabs = (await focusable.count()) + 1;
    for (let index = 0; index < maximumTabs; index += 1) {
      await page.keyboard.press("Tab");
      const focused = await target.evaluate(
        (element) => element === document.activeElement && element.matches(":focus-visible"),
      );
      if (focused) {
        return;
      }
    }
    throw new Error(`${name}: Tab did not reach ${driver.target} as :focus-visible`);
  }
  if (driver.action === "click") {
    await target.click();
    return;
  }
  if (driver.action === "contextmenu") {
    await target.click({ button: "right" });
  }
}

async function releaseDriver(page: Page, shot: VisualShot): Promise<void> {
  const { driver } = shot;
  if (driver === undefined) {
    return;
  }
  if (driver.action === "press") {
    await page.mouse.up();
  }
  if (driver.action === "hover") {
    await page.mouse.move(0, 0);
  }
  if (driver.action === "focus") {
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    });
  }
  if (driver.popup !== undefined) {
    await page.keyboard.press("Escape");
  }
}

async function assertStaticState(frame: Locator, shot: VisualShot): Promise<void> {
  const { component } = shot.specimen;
  if (component === "Button" && shot.state === "Variants") {
    const primary = frame.getByTestId("button-primary");
    await expect(primary).toBeEnabled();
    expect(
      await primary.evaluate((element) => ({
        active: element.matches(":active"),
        focusVisible: element.matches(":focus-visible"),
        hover: element.matches(":hover"),
      })),
    ).toStrictEqual({ active: false, focusVisible: false, hover: false });
  }
  if (component === "Button" && shot.state === "Disabled") {
    await expect(frame.getByTestId("button-disabled")).toBeDisabled();
  }
  if (component === "Button" && shot.state === "Loading") {
    await expect(frame.getByTestId("button-loading")).toBeDisabled();
    await expect(frame.locator("svg.qntx-spinner")).toHaveCount(1);
  }
  if (component === "Switch" && shot.state === "OnOff") {
    await expect(frame.getByTestId("switch-notifications")).toHaveAttribute("aria-checked", "true");
  }
  if (component === "Switch" && shot.state === "Disabled") {
    await expect(frame.getByTestId("switch-disabled")).toBeDisabled();
  }
  if (component === "Checkbox" && shot.state === "CheckedUnchecked") {
    await expect(frame.getByTestId("checkbox-keep-signed-in")).toHaveAttribute(
      "aria-checked",
      "true",
    );
  }
  if (component === "Checkbox" && shot.state === "Disabled") {
    await expect(frame.getByTestId("checkbox-disabled")).toBeDisabled();
  }
  if (component === "SegmentedControl" && shot.state === "Default") {
    await expect(frame.getByTestId("segmented-feed-forYou")).toHaveAttribute(
      "aria-checked",
      "true",
    );
  }
  if (component === "TextField" && shot.state === "WithError") {
    await expect(frame.getByTestId("field-error")).toHaveAttribute("aria-invalid", "true");
    await expect(frame.getByText("Required")).toBeVisible();
  }
}

function popupLocator(page: Page, selector: string): Locator {
  return page.locator(selector).filter({ visible: true }).first();
}

function expectedOverlayText(shot: VisualShot): string | undefined {
  const key = `${shot.specimen.component}/${shot.state}`;
  const text: Record<string, string> = {
    "ActionSheet/Default": "Mark read",
    "ConfirmDialog/Default": "Delete post?",
    "ContextMenu/Default": "Copy handle",
    "ContextMenu/Kinds": "Copy text",
    "ContextMenu/LongLabel": "A menu item label long enough to wrap well past the row's edge",
    "Dialog/Default": "Dialog title",
    "HoverCard/Default": "Alice from the fediverse",
    "MenuButton/Default": "Share",
    "MenuButton/Submenu": "Newest",
    "Sheet/Default": "Sheet content",
    "Sheet/ScrollableList": "Row 1",
    "ToastHost/Default": "Post published",
    "ToastHost/Danger": "Something went wrong",
    "ToastHost/WithAction": "Post deleted",
    "Tooltip/Default": "Tooltip text",
  };
  return text[key];
}

async function expectSettledBaseUi(page: Page): Promise<void> {
  await expect(page.locator("[data-starting-style], [data-ending-style]")).toHaveCount(0, {
    timeout: 10_000,
  });
}

async function assertOverlay(page: Page, frame: Locator, shot: VisualShot): Promise<void> {
  const { driver } = shot;
  if (driver?.popup === undefined) {
    throw new Error(`${caseName(shot)}: overlay case has no popup selector`);
  }
  let popup = popupLocator(page, driver.popup);
  await expect(popup).toBeVisible({ timeout: 10_000 });
  await page.waitForFunction(() => [...document.images].every((img) => img.complete));

  if (driver.thenClick !== undefined && shot.width === 1440) {
    await page.getByTestId(driver.thenClick).click();
    popup = popupLocator(page, driver.popup);
    await expect(popup).toBeVisible();
  }

  // Portal content must be outside the isolated preview rather than inside its frame.
  await expect(frame.locator(driver.popup)).toHaveCount(0);
  const text = expectedOverlayText(shot);
  if (text !== undefined) {
    await expect(popup).toContainText(text);
  }
  if (shot.specimen.component === "ImageViewer") {
    await expect(page.getByTestId("image-viewer-close")).toBeVisible();
  }
  if (shot.specimen.component === "ToastHost" && shot.state === "WithAction") {
    await expect(popup).toContainText("Undo");
  }
  if (!["ImageViewer", "ToastHost"].includes(shot.specimen.component)) {
    await expect(popup).toHaveAttribute("data-open", "");
  }
  await expectSettledBaseUi(page);
}

/**
 * Covers every video and spinner with a fixed-position overlay whose box is the element box snapped
 * outward to integer page coordinates, and returns the overlays as mask targets. The fractional
 * edge of an element box (a 16:9 video is 165.375px tall at the preview width) rasterizes
 * differently depending on the absolute sub-pixel position of the specimen on the page, which the
 * isolated route cannot reproduce from the old list layout. Snapped to integer rows and columns the
 * mask covers whole pixels only, so the capture is independent of where the frame lands on the
 * device pixel grid.
 */
async function snappedMaskCovers(page: Page): Promise<Locator> {
  await page.evaluate(() => {
    for (const cover of document.querySelectorAll("[data-visual-mask-cover]")) {
      cover.remove();
    }
    for (const element of document.querySelectorAll("video, svg.qntx-spinner")) {
      const box = element.getBoundingClientRect();
      const cover = document.createElement("div");
      cover.dataset["visualMaskCover"] = "";
      const left = Math.floor(box.x + globalThis.scrollX);
      const top = Math.floor(box.y + globalThis.scrollY);
      cover.style.cssText = `position:absolute;pointer-events:none;background:transparent;left:${String(left)}px;top:${String(top)}px;width:${String(Math.ceil(box.x + globalThis.scrollX + box.width) - left)}px;height:${String(Math.ceil(box.y + globalThis.scrollY + box.height) - top)}px;`;
      document.body.append(cover);
    }
  });
  return page.locator("[data-visual-mask-cover]");
}

async function captureShot(page: Page, frame: Locator, shot: VisualShot): Promise<void> {
  const options = {
    maxDiffPixels: 0,
    // Video playback positions are unstable, and spinner SMIL animations keep running
    // under `animations: "disabled"`.
    mask: [await snappedMaskCovers(page)],
  };
  const target = shot.overlay ? page : frame;
  await expect.soft(target).toHaveScreenshot(shot.filename, options);
}

type AxeResults = Awaited<ReturnType<AxeBuilder["analyze"]>>;
type AxeCompletion =
  | { readonly ok: true; readonly results: AxeResults }
  | { readonly ok: false; readonly error: unknown };

async function completeAxe(analysis: Promise<AxeResults>): Promise<AxeCompletion> {
  try {
    return { ok: true, results: await analysis };
  } catch (error) {
    return { ok: false, error };
  }
}

async function pumpZeroTimers(page: Page): Promise<undefined> {
  await page.clock.runFor(1);
  return undefined;
}

async function analyzeWithPausedClock(page: Page, builder: AxeBuilder): Promise<AxeResults> {
  // The context clock also pauses axe's aggregation page. This gallery has no cross-origin
  // frames, so axe can run entirely in the page whose timers we pump.
  const completion = completeAxe(builder.setLegacyMode().analyze());
  // Axe resolves every rule through a zero-delay timer, which the paused clock never fires.
  // Pump one millisecond at a time: the whole scan needs only a few, so the toast's
  // four-second expiry still has almost its full budget left when the scan finishes.
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const outcome = await Promise.race([completion, pumpZeroTimers(page)]);
    if (outcome !== undefined) {
      if (!outcome.ok) {
        throw outcome.error;
      }
      return outcome.results;
    }
  }
  throw new Error("axe did not finish with the visual clock paused");
}

async function axeCase(page: Page, shot: VisualShot): Promise<void> {
  const builder = new AxeBuilder({ page }).exclude("[data-base-ui-focus-guard]");
  const results =
    shot.specimen.component === "ToastHost"
      ? await analyzeWithPausedClock(page, builder)
      : await builder.analyze();
  const violations = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  if (violations.length === 0) {
    return;
  }
  const details = violations
    .map(
      (violation) =>
        `${violation.id} (${String(violation.impact)}): ${violation.nodes
          .map((node) => node.target.join(" "))
          .join("; ")}`,
    )
    .join("\n");
  throw new Error(`axe serious/critical violations in ${caseName(shot)}\n${details}`);
}

test.describe("gallery specimens", () => {
  for (const shot of SHOTS) {
    test(caseName(shot), async ({ page, context }) => {
      const frame = await prepareCase(page, shot);
      try {
        const overlayStep = async (): Promise<void> => {
          if (shot.driver !== undefined) {
            await performDriver(page, frame, shot.driver, caseName(shot));
          }
          await assertOverlay(page, frame, shot);
          await captureShot(page, frame, shot);
        };
        const interactionStep = async (): Promise<void> => {
          if (shot.action === "static") {
            await assertStaticState(frame, shot);
          }
          if (shot.driver !== undefined) {
            await performDriver(page, frame, shot.driver, caseName(shot));
          }
          await captureShot(page, frame, shot);
        };
        await (shot.overlay
          ? test.step("open overlays", overlayStep)
          : test.step("interaction states", interactionStep));
        await test.step("axe on every state", async () => {
          if (shot.specimen.component !== "ToastHost") {
            return axeCase(page, shot);
          }
          const opened: Page[] = [];
          const recordPage = (other: Page) => opened.push(other);
          context.once("page", recordPage);
          try {
            await axeCase(page, shot);
          } finally {
            context.off("page", recordPage);
          }
          expect(opened).toHaveLength(0);
          if (shot.driver?.popup !== undefined) {
            await expect(popupLocator(page, shot.driver.popup)).toBeVisible();
          }
        });
      } finally {
        await releaseDriver(page, shot);
      }
    });
  }
});

test("a violation in a toast portal fails the scan", async ({ page }) => {
  const shot = SHOTS.find((item) => item.specimen.component === "ToastHost" && item.overlay);
  if (shot?.driver?.popup === undefined) {
    throw new Error("Missing ToastHost overlay driver");
  }
  const frame = await prepareCase(page, shot);
  try {
    await performDriver(page, frame, shot.driver, caseName(shot));
    await assertOverlay(page, frame, shot);
    const portal = popupLocator(page, shot.driver.popup);
    await portal.evaluate((element) => {
      const button = document.createElement("button");
      button.id = "toast-action-probe";
      element.append(button);
    });
    await expect(axeCase(page, shot)).rejects.toThrow(
      "button-name (critical): #toast-action-probe",
    );

    // Fix the critical violation so low contrast alone must fail the second scan.
    await portal.locator("#toast-action-probe").evaluate((button) => {
      button.textContent = "Retry";
      button.style.cssText = "color: #eee; background: white";
    });
    await expect(axeCase(page, shot)).rejects.toThrow(
      "color-contrast (serious): #toast-action-probe",
    );
  } finally {
    await releaseDriver(page, shot);
  }
});

test("a rejected toast scan preserves the axe error", async ({ page }) => {
  await page.clock.pauseAt(FIXED_TIME);
  const builder = new AxeBuilder({ page, axeSource: 'throw new Error("axe injection failed");' });
  await expect(analyzeWithPausedClock(page, builder)).rejects.toThrow("axe injection failed");
});

test.describe("gallery theme runtime", () => {
  test("missing parameters select neutral light and both appearances reach html", async ({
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
      .toEqual([undefined, "light"]);

    for (const theme of ["light", "dark"] as const) {
      await page.goto(`/?theme=${theme}`);
      await expect
        .poll(async () =>
          page.evaluate(() => [
            document.documentElement.dataset["brand"],
            document.documentElement.dataset["theme"],
          ]),
        )
        .toEqual([undefined, theme]);
    }
  });

  test("applies the neutral theme before the app module executes", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    let releaseModule: (() => void) | undefined;
    const moduleGate = new Promise<void>((resolve) => {
      releaseModule = resolve;
    });
    await page.route(/\/assets\/index-[^/]+\.js$/, async (route) => {
      await moduleGate;
      await route.continue();
    });

    await page.goto("/?theme=light", { waitUntil: "commit" });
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
      expect(painted).toStrictEqual({ brand: undefined, background: "rgb(247, 247, 247)" });
    } finally {
      releaseModule?.();
    }
    await expect(page.getByTestId("gallery")).toBeVisible();
  });

  test("keeps a root-owned action sheet at the root theme", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 844 });
    await page.goto("/overlays/ActionSheet?theme=light");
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
      brand: undefined,
      theme: "light",
      card: "rgb(255, 255, 255)",
    });
  });

  test("drops brand from links and preserves the query across history", async ({ page }) => {
    await page.goto("/?brand=legacy&theme=dark");
    await expect(page.getByTestId("gallery")).toBeVisible();
    const first = page.locator('a[href^="/"]').first();
    await expect(first).not.toHaveAttribute("href", /brand=/);
    await expect(first).toHaveAttribute("href", /theme=dark/);
    await first.click();
    await expect(page.getByTestId("gallery")).toBeVisible();
    expect(new URL(page.url()).search).toBe("?theme=dark");
    await page.goBack();
    await expect(page.getByTestId("gallery")).toBeVisible();
    expect(new URL(page.url()).search).toBe("?brand=legacy&theme=dark");
  });

  test("keeps first paint through hydration", async ({ page }) => {
    const client = execFileSync(
      "bun",
      ["build", "apps/gallery/theme-hydration.ts", "--minify", "--target=browser"],
      { cwd: ROOT, encoding: "utf8", timeout: 30000 },
    );
    const read = async () =>
      page.evaluate(() => {
        const root = document.documentElement;
        const style = getComputedStyle(root);
        return [
          root.dataset["theme"],
          root.style.colorScheme,
          root.dataset["textSize"],
          root.dataset["accent"] ?? "",
          style.getPropertyValue("--qntx-accent").trim(),
          style.getPropertyValue("--qntx-text-scale").trim(),
          document.querySelector('meta[name="theme-color"]')?.getAttribute("content"),
        ];
      });
    const index = await page.request.get("/");
    const html = await index.text();
    const css = html.match(/<link rel="stylesheet"[^>]*>/g)?.join("");
    if (css === undefined) {
      throw new Error("Missing compiled gallery stylesheet");
    }
    for (const colorScheme of ["light", "dark"] as const) {
      const light = colorScheme === "light";
      await page.emulateMedia({ colorScheme });
      for (const width of [375, 600]) {
        await page.setViewportSize({ width, height: HEIGHT });
        const wide = width >= 500;
        const primary = wide ? (light ? "#262626" : "#E5E5E5") : light ? "#171717" : "#F5F5F5";
        const canvas = wide ? (light ? "#FFFFFF" : "#171717") : light ? "#F7F4EE" : "#101614";
        for (const choice of ["copper", "missing", undefined]) {
          const known = choice === "copper";
          const body = `<!doctype html><head>${css}</head><body>${serverTheme(choice)}</body>`;
          await page.route(
            "**/theme-test",
            async (route) => route.fulfill({ contentType: "text/html", body }),
            { times: 1 },
          );
          await page.goto("/theme-test");
          const before = await read();
          expect(before).toEqual([
            colorScheme,
            colorScheme,
            "larger",
            known ? choice : "",
            known ? (light ? "#8A4B16" : "#F2A35E") : primary,
            "1.25",
            canvas,
          ]);
          await page.evaluate((value) => {
            if (value !== undefined) {
              document.body.dataset["choice"] = value;
            }
          }, choice);
          await page.addScriptTag({ content: client, type: "module" });
          await expect(page.locator("body")).toHaveId("hydrated");
          expect(await read()).toEqual(before);
        }
      }
    }
  });

  test("switches the complete type ramp at 640", async ({ page }) => {
    const roles = [
      ["display", [32, 40, 600, -0.64], [40, 48, 600]],
      ["title-1", [26, 32, 600, -0.39], [28, 36, 600]],
      ["title-2", [22, 28, 600, -0.22], [22, 28, 600]],
      ["title-3", [20, 24, 600], [16, 24, 600]],
      ["headline", [17, 24, 600], [16, 24, 600]],
      ["reading", [16, 24, 400], [15, 24, 400]],
      ["body", [16, 24, 400], [14, 20, 400]],
      ["label", [15, 20, 500], [14, 20, 500]],
      ["body-sm", [14, 20, 400], [13, 18, 400]],
      ["label-sm", [15, 20, 500], [13, 18, 500]],
      ["code", [14, 20, 400], [13, 20, 400]],
      ["footnote", [13, 16, 400], [12, 16, 500]],
      ["caption", [12, 16, 500], [12, 16, 500]],
      ["amount-hero", [48, 56, 700, -0.96], [48, 56, 700]],
      ["amount-lg", [26, 32, 600, -0.39], [28, 36, 600]],
      ["amount", [16, 24, 500], [14, 20, 500]],
    ] as const;
    await page.goto("/");
    await expect(page.getByTestId("gallery")).toBeVisible();
    for (const width of [375, 600, 639, 640, 1440]) {
      await page.setViewportSize({ width, height: HEIGHT });
      const actual = await page.evaluate(
        (names) =>
          names.map((name) => {
            const probe = document.createElement("span");
            probe.className = `text-${name}`;
            document.body.append(probe);
            const style = getComputedStyle(probe);
            const result = [
              name,
              Number(style.fontSize.replace("px", "")),
              Number(style.lineHeight.replace("px", "")),
              Number(style.fontWeight),
              style.letterSpacing === "normal" ? 0 : Number(style.letterSpacing.replace("px", "")),
              style.fontFamily.includes("Geist Mono"),
            ];
            probe.remove();
            return result;
          }),
        roles.map(([name]) => name),
      );
      expect(actual, `${width}px`).toEqual(
        roles.map(([name, phone, desktop]) => {
          const [size, line, weight, tracking = 0] = width < 640 ? phone : desktop;
          return [name, size, line, weight, tracking, name === "code"];
        }),
      );
    }
  });

  test("renders the neutral default", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.setFixedTime(FIXED_TIME);
    for (const width of [375, 1440] as const) {
      for (const theme of ["light", "dark"] as const) {
        await page.setViewportSize({ width, height: HEIGHT });
        await page.goto(`/?theme=${theme}`);
        await expect(page.getByTestId("gallery")).toBeVisible({ timeout: 30_000 });
        await page.waitForLoadState("networkidle");
        await page.evaluate(async () => document.fonts.ready);
        const paint = await page.evaluate(() => ({
          background: getComputedStyle(document.body).backgroundColor,
          ink: getComputedStyle(document.querySelector("main h1")!).color,
          meta: document.querySelector('meta[name="theme-color"]')?.getAttribute("content"),
        }));
        expect(paint).toStrictEqual(
          theme === "light"
            ? { background: "rgb(247, 247, 247)", ink: "rgb(23, 23, 23)", meta: "#F7F7F7" }
            : { background: "rgb(17, 17, 17)", ink: "rgb(245, 245, 245)", meta: "#111111" },
        );
        const results = await new AxeBuilder({ page })
          .exclude("[data-base-ui-focus-guard]")
          .analyze();
        expect(
          results.violations.filter(
            (violation) => violation.impact === "serious" || violation.impact === "critical",
          ),
        ).toEqual([]);
        await expect(page).toHaveScreenshot(`gallery-neutral-default-${width}-${theme}.png`, {
          maxDiffPixels: 0,
        });
      }
    }
  });
});

test.describe("gallery web fonts", () => {
  const FONT_FIXTURE = `0123456789, theofPpl'sRubicCnadywBrzGjT.Lkm]JFvgAN-HDMIE"S()xWQYqVáKU=[Oé$:|/%Z;X`;

  test("the neutral theme fetches only the Latin pair", async ({ page }) => {
    const fonts: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith(".woff2")) {
        fonts.push(new URL(request.url()).pathname);
      }
    });

    await page.goto("/");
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

  test("metric-adjusted fallbacks match the measured fixture widths", async ({ page }) => {
    await page.goto("/");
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

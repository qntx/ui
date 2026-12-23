import { fileURLToPath } from "node:url";

import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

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
    await page.clock.install({ time: FIXED_TIME });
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
    "ContextMenu/Default": "Copy NIP-05",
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

  if (driver.thenClick !== undefined && shot.width === 1280) {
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

async function captureShot(page: Page, frame: Locator, shot: VisualShot): Promise<void> {
  const options = {
    maxDiffPixels: 0,
    // Video playback positions are unstable, and spinner SMIL animations keep running
    // under `animations: "disabled"`.
    mask: [page.locator("video"), page.locator("svg.qntx-spinner")],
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

async function analyzeWithPausedClock(page: Page): Promise<AxeResults> {
  const completion = completeAxe(
    new AxeBuilder({ page }).exclude("[data-base-ui-focus-guard]").analyze(),
  );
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
  const results =
    shot.specimen.component === "ToastHost"
      ? await analyzeWithPausedClock(page)
      : await new AxeBuilder({ page }).exclude("[data-base-ui-focus-guard]").analyze();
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
    test(caseName(shot), async ({ page }) => {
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
          await axeCase(page, shot);
        });
      } finally {
        await releaseDriver(page, shot);
      }
    });
  }
});

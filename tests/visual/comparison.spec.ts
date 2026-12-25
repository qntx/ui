/**
 * Button baseline task harness: drives the locked German slow-validation dialog against the
 * current Button implementation and records the raw observations the baseline study cites.
 * The run is deterministic inside the pinned Playwright image: with COMPARISON_WRITE_OBSERVATIONS=1
 * the observations file is regenerated, otherwise the fresh observations must match it exactly.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const OBSERVATIONS_PATH = fileURLToPath(
  new URL(
    "../../evidence/comparisons/button-observations.json",
    import.meta.url,
  ),
);
const VIEWPORT = { width: 375, height: 812 };
const SAVE_LABEL =
  "Einstellungen für Benachrichtigungen auf diesem Gerät speichern";
const LATENCY_MS = 1200;

// Injected before the page loads: records focus movement and live-region announcements so the
// spec can count what an assistive user would actually hear and where focus actually lands.
const INSTRUMENTATION = `
globalThis.__focusLog = [];
globalThis.__announcements = [];
document.addEventListener("focusin", (event) => {
  const target = event.target;
  const id = target instanceof HTMLElement ? (target.dataset.testid ?? target.id ?? target.tagName) : "?";
  globalThis.__focusLog.push(id);
});
const seen = new Map();
const scan = () => {
  for (const node of document.querySelectorAll("[aria-live], [role='status'], [role='alert']")) {
    const text = node.textContent ?? "";
    if (text.trim() !== "" && seen.get(node) !== text) {
      seen.set(node, text);
      globalThis.__announcements.push(text);
    }
  }
};
globalThis.__scanAnnouncements = scan;
new MutationObserver(scan).observe(document.documentElement, {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: ["aria-live"],
});
`;

type Metrics = {
  pendingDisabled: boolean;
  focusLostDuringPending: boolean;
  recoveryActions: number;
  repeatedActivations: number;
  wrongActivations: number;
  lostInputCount: number;
  usefulAnnouncementCount: number;
  nameContinuity: boolean;
  labelFullyVisible: boolean;
  adjacentMovementPx: number;
  addedNavigationActions: number;
  saveTargetWidthPx: number;
  saveTargetHeightPx: number;
  dragOutsideActivations: number;
  pressFeedbackDistinct: boolean;
};

const visualProperties = [
  "background-color",
  "color",
  "opacity",
  "transform",
  "box-shadow",
  "border-color",
] as const;

async function computedVisuals(
  page: Page,
  testId: string,
): Promise<Record<string, string>> {
  return page.evaluate(
    ({ id, properties }) => {
      const node = document.querySelector(`[data-testid="${id}"]`);
      if (!(node instanceof HTMLElement)) {
        return {};
      }
      const style = getComputedStyle(node);
      const out: Record<string, string> = {};
      for (const property of properties) {
        out[property] = style.getPropertyValue(property);
      }
      return out;
    },
    { id: testId, properties: [...visualProperties] },
  );
}

async function box(
  page: Page,
  testId: string,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const locator = page.getByTestId(testId);
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error(`${testId} has no layout box`);
  }
  return box;
}

async function activations(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      (globalThis as { __comparisonActivations?: number })
        .__comparisonActivations ?? 0,
  );
}

test.use({ locale: "de-DE" });
test.describe.configure({ mode: "serial" });

test("button slow-validation dialog observations", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize(VIEWPORT);
  await page.addInitScript(INSTRUMENTATION);
  await page.goto("/comparison/Button/slow-validation-dialog?theme=light");
  const dialog = page.getByTestId("comparison-dialog");
  await expect(dialog).toBeVisible({ timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => {
    (
      globalThis as { __scanAnnouncements?: () => void }
    ).__scanAnnouncements?.();
  });

  // Target size of the save control before any interaction.
  const saveBox = await box(page, "comparison-save");
  const metrics: Metrics = {
    pendingDisabled: false,
    focusLostDuringPending: false,
    recoveryActions: 0,
    repeatedActivations: 0,
    wrongActivations: 0,
    lostInputCount: 0,
    usefulAnnouncementCount: 0,
    nameContinuity: true,
    labelFullyVisible: true,
    adjacentMovementPx: 0,
    addedNavigationActions: 0,
    saveTargetWidthPx: Math.round(saveBox.width),
    saveTargetHeightPx: Math.round(saveBox.height),
    dragOutsideActivations: 0,
    pressFeedbackDistinct: false,
  };

  // Long-text: the whole German label must render inside the button without clipping.
  metrics.labelFullyVisible = await page.evaluate(() => {
    const button = document.querySelector('[data-testid="comparison-save"]');
    if (!(button instanceof HTMLElement)) {
      return false;
    }
    if (
      button.scrollWidth > button.clientWidth + 1 ||
      button.scrollHeight > button.clientHeight + 1
    ) {
      return false;
    }
    const rect = button.getBoundingClientRect();
    return rect.left >= 0 && rect.right <= globalThis.innerWidth + 1;
  });

  // Accessible name continuity is tracked across resting, pending and recovered states.
  const accessibleName = async (): Promise<string> =>
    page.evaluate(() => {
      const button = document.querySelector('[data-testid="comparison-save"]');
      return button instanceof HTMLElement
        ? (button.getAttribute("aria-label") ?? "")
        : "";
    });
  const restingName = await accessibleName();

  // Resting vs hover vs pressed visual treatment.
  const restVisuals = await computedVisuals(page, "comparison-save");
  const cancelRest = await box(page, "comparison-cancel");
  await page.getByTestId("comparison-save").hover();
  // Hover and press measurements read settled styles only — a transition still in flight is
  // timing noise, not a visual treatment difference.
  await page.waitForTimeout(400);
  const hoverVisuals = await computedVisuals(page, "comparison-save");

  // Cancellation: press inside, drag well outside, release — a normalized press must not fire.
  const beforeDrag = await activations(page);
  const center = {
    x: saveBox.x + saveBox.width / 2,
    y: saveBox.y + saveBox.height / 2,
  };
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.waitForTimeout(400);
  const pressedVisuals = await computedVisuals(page, "comparison-save");
  await page.mouse.move(center.x, center.y + 160, { steps: 5 });
  await page.mouse.up();
  metrics.dragOutsideActivations = (await activations(page)) - beforeDrag;
  // The pointer is still over the control while it is held down, so a real pressed treatment is
  // whatever the press adds beyond the already-hovering style. Resting is recorded only as
  // diagnostics evidence.
  metrics.pressFeedbackDistinct = visualProperties.some(
    (property) => pressedVisuals[property] !== hoverVisuals[property],
  );

  // Type user input, then drive the save flow by keyboard only.
  const input = page.getByTestId("comparison-input");
  await input.click();
  await page.keyboard.type("X");
  const typedValue = await input.inputValue();

  let guard = 0;
  while (
    (await page.evaluate(() =>
      document.activeElement?.getAttribute("data-testid"),
    )) !== "comparison-save"
  ) {
    if (guard++ > 10) {
      throw new Error("save button is not reachable by keyboard");
    }
    await page.keyboard.press("Tab");
  }
  const tabsToSave = guard;
  await page.keyboard.press("Enter");
  await expect
    .poll(() => activations(page), { message: "first activation registers" })
    .toBe(1);

  // During pending: is the control disabled, and where did focus go?
  await page.waitForTimeout(100);
  metrics.pendingDisabled = await page.evaluate(() => {
    const button = document.querySelector('[data-testid="comparison-save"]');
    return button instanceof HTMLButtonElement && button.disabled;
  });
  metrics.focusLostDuringPending = await page.evaluate(
    () =>
      document.activeElement?.getAttribute("data-testid") !== "comparison-save",
  );
  const pendingName = await accessibleName();

  // Pressing Enter again while pending must not re-fire the action.
  await page.keyboard.press("Enter");
  await page.waitForTimeout(150);
  metrics.repeatedActivations = (await activations(page)) - 1;

  // Adjacent movement: the cancel control must not shift when the pending spinner appears.
  const cancelPending = await box(page, "comparison-cancel");
  metrics.adjacentMovementPx = Math.round(
    Math.max(
      Math.abs(cancelPending.x - cancelRest.x),
      Math.abs(cancelPending.y - cancelRest.y),
    ),
  );

  // Wait out the rejection, then measure the focus-recovery cost.
  await expect(page.getByTestId("comparison-error")).toBeVisible({
    timeout: LATENCY_MS + 2500,
  });
  const focusAfterRejection = await page.evaluate(
    () => document.activeElement?.getAttribute("data-testid") ?? "body",
  );
  let recovery = 0;
  if (focusAfterRejection !== "comparison-save") {
    while (
      (await page.evaluate(() =>
        document.activeElement?.getAttribute("data-testid"),
      )) !== "comparison-save"
    ) {
      if (recovery++ > 12) {
        break;
      }
      await page.keyboard.press("Tab");
    }
  }
  metrics.recoveryActions = recovery;
  metrics.addedNavigationActions = recovery;
  const valueAfterRejection = await input.inputValue();
  metrics.lostInputCount =
    valueAfterRejection === typedValue
      ? 0
      : Math.max(1, typedValue.length - valueAfterRejection.length);

  // Wrong activations: no other control may have fired during the keyboard flow.
  metrics.wrongActivations = await page.evaluate(
    () =>
      (globalThis as { __comparisonCancelActivations?: number })
        .__comparisonCancelActivations ?? 0,
  );

  // Retry to acceptance and confirm the pending state ends.
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("comparison-saved")).toBeVisible({
    timeout: LATENCY_MS + 2500,
  });
  const recoveredName = await accessibleName();
  metrics.nameContinuity =
    restingName !== "" &&
    restingName === pendingName &&
    restingName === recoveredName;
  metrics.usefulAnnouncementCount = await page.evaluate(
    () =>
      (globalThis as { __announcements?: string[] }).__announcements?.length ??
      0,
  );

  // The measured facts are the baseline claims — assert each one so a behavior change fails here.
  expect(metrics.pendingDisabled, "pending disables the native control").toBe(
    true,
  );
  expect(
    metrics.focusLostDuringPending,
    "focus drops when the pending control disables",
  ).toBe(true);
  expect(
    metrics.recoveryActions,
    "keyboard recovery after rejection has a cost",
  ).toBeGreaterThan(0);
  expect(
    metrics.repeatedActivations,
    "no repeated activation while pending",
  ).toBe(0);
  expect(metrics.wrongActivations, "no wrong activation").toBe(0);
  expect(metrics.lostInputCount, "typed input survives the failed save").toBe(
    0,
  );
  expect(
    metrics.dragOutsideActivations,
    "dragging outside cancels the press",
  ).toBe(0);
  expect(metrics.saveTargetWidthPx, "target width is measured").toBeGreaterThan(
    0,
  );
  expect(tabsToSave, "save is keyboard reachable").toBeGreaterThanOrEqual(0);

  const observations = {
    schema: "qntx-ui-button-observations/v1",
    component: "Button",
    scenario: "slow-validation-dialog",
    capturedHead: process.env["COMPARISON_CAPTURE_HEAD"] ?? "",
    diagnostics: {
      pressVisuals: { rest: restVisuals, hover: hoverVisuals, pressed: pressedVisuals },
    },
    settings: {
      viewport: `${VIEWPORT.width}x${VIEWPORT.height}`,
      locale: "de-DE",
      motion: "default",
      latencyMs: LATENCY_MS,
      saveLabel: SAVE_LABEL,
    },
    metrics,
  };

  if (process.env["COMPARISON_WRITE_OBSERVATIONS"] === "1") {
    writeFileSync(
      OBSERVATIONS_PATH,
      `${JSON.stringify(observations, null, 2)}\n`,
    );
    return;
  }
  const committed: unknown = JSON.parse(
    readFileSync(OBSERVATIONS_PATH, "utf8"),
  );
  const comparable = (value: unknown): unknown => {
    if (typeof value !== "object" || value === null) {
      return value;
    }
    const clone = { ...(value as Record<string, unknown>) };
    delete clone["capturedHead"];
    return clone;
  };
  expect(comparable(observations)).toStrictEqual(comparable(committed));
});

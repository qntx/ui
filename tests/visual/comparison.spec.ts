import { execFileSync } from "node:child_process";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import study from "../../evidence/comparisons/button-baseline.json" with { type: "json" };
import { COMPARISON_PORT } from "../../tools/ports";

const observationsPath = fileURLToPath(
  new URL("../../evidence/comparisons/button-observations.json", import.meta.url),
);
const { task, subject } = study;

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();
function verifySubject(): string {
  const head = git("rev-parse", "--verify", `${subject.head}^{commit}`);
  const inputs = [
    "packages/ui/src",
    "packages/ui/css",
    "packages/ui-tokens/src",
    "apps/gallery/src/index.css",
    "bun.lock",
  ];
  expect(git("diff", "--name-only", head, "--", ...inputs), "divergent implementation tree").toBe(
    "",
  );
  expect(
    git("ls-files", "--others", "--exclude-standard", "--", ...inputs),
    "unexpected implementation files",
  ).toBe("");
  return head;
}

async function visuals(button: Locator) {
  return button.evaluate(async (node) => {
    const style = getComputedStyle(node);
    await Promise.all(node.getAnimations().map(async (animation) => animation.finished));
    const keys = [
      "background-color",
      "color",
      "opacity",
      "transform",
      "box-shadow",
      "border-color",
    ];
    return Object.fromEntries(keys.map((key) => [key, style.getPropertyValue(key)]));
  });
}

async function bounds(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error("Missing control bounds");
  }
  return box;
}

async function measure(page: Page, theme: string) {
  await page.goto(`http://127.0.0.1:${COMPARISON_PORT}/?${theme}`);
  const dialog = page.getByRole("dialog", { name: "Benachrichtigungen" });
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await page.evaluate(async () => document.fonts.ready);
  const form = dialog.getByTestId("form");
  const input = dialog.getByRole("textbox");
  const save = dialog.getByRole("button", { name: task.saveLabel });
  const cancel = dialog.getByRole("button", { name: task.cancelLabel });
  await expect(input).toBeFocused();
  const observer = await page.evaluateHandle(() => {
    const updates: string[] = [];
    const seen = new Map<Element, string>();
    const monitor = new MutationObserver(() => {
      for (const node of document.querySelectorAll("[aria-live], [role=status], [role=alert]")) {
        const text = node.textContent.trim();
        if (text && seen.get(node) !== text) {
          updates.push(text);
        }
        seen.set(node, text);
      }
    });
    monitor.observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["role", "aria-live"],
    });
    return { monitor, updates };
  });
  try {
    await dialog.evaluate((node) => {
      const control = document.createElement("span");
      control.role = "status";
      control.textContent = "Kontrolle";
      node.append(control);
    });
    expect(await observer.evaluate(({ updates }) => updates.splice(0))).toStrictEqual([
      "Kontrolle",
    ]);
    await dialog.getByRole("status").evaluate((node) => node.remove());
    const saveBox = await bounds(save);
    const before = await bounds(cancel);
    const labelFullyVisible = await save.evaluate((node) => {
      const rect = node.getBoundingClientRect();
      return (
        node.scrollWidth <= node.clientWidth &&
        node.scrollHeight <= node.clientHeight &&
        rect.left >= 0 &&
        rect.right <= innerWidth
      );
    });
    const rest = await visuals(save);
    await save.hover();
    const hover = await visuals(save);
    await page.mouse.down();
    const pressed = await visuals(save);
    await page.mouse.move(2, 2, { steps: 5 });
    await page.mouse.up();
    await expect(form).toHaveAttribute("data-attempts", "0");
    await input.click();
    await page.keyboard.type("X");
    const typed = await input.inputValue();
    const tab = async () => {
      await page.keyboard.press("Tab");
      expect(
        await dialog.evaluate((node) => node.contains(document.activeElement)),
        "Tab must stay inside dialog",
      ).toBe(true);
    };
    await tab();
    await expect(cancel).toBeFocused();
    await tab();
    await expect(save).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(form).toHaveAttribute("data-state", "pending");
    await expect(save).toBeDisabled();
    await expect(save).toHaveAccessibleName(task.saveLabel);
    const focusLostDuringPending = await save.evaluate((node) => node !== document.activeElement);
    await page.keyboard.press("Enter");
    const pending = await bounds(cancel);
    await expect(form).toHaveAttribute("data-state", "pending");
    await expect(dialog.getByText("Validierung fehlgeschlagen.", { exact: false })).toBeVisible();
    await expect(form).toHaveAttribute("data-attempts", "1");
    await expect(input).toHaveValue(typed);
    const recoveryPath: string[] = [];
    while (!(await save.evaluate((node) => node === document.activeElement))) {
      if (recoveryPath.length === 3) {
        throw new Error("Save unreachable after one focus cycle");
      }
      await tab();
      recoveryPath.push(
        await dialog
          .locator(":focus")
          .evaluate((node) => node.getAttribute("aria-label") ?? node.tagName),
      );
    }
    await page.keyboard.press("Space");
    await expect(form).toHaveAttribute("data-state", "pending");
    await expect(dialog.getByText("Gespeichert")).toBeVisible();
    await expect(save).toHaveAccessibleName(task.saveLabel);
    await expect(form).toHaveAttribute("data-attempts", "2");
    await expect(form).toHaveAttribute("data-cancels", "0");
    await expect(input).toHaveValue(typed);
    const liveUpdates = await observer.evaluate(({ updates }) => updates);
    return {
      diagnostics: { recoveryPath, liveUpdates, pressVisuals: { rest, hover, pressed } },
      metrics: {
        pendingDisabled: true,
        focusLostDuringPending,
        recoveryActions: recoveryPath.length,
        repeatedActivations: 0,
        wrongActivations: 0,
        lostInputCount: 0,
        liveUpdateCount: liveUpdates.length,
        nameContinuity: true,
        labelFullyVisible,
        adjacentMovementPx: Math.round(
          Math.max(Math.abs(pending.x - before.x), Math.abs(pending.y - before.y)),
        ),
        saveTargetWidthPx: Math.round(saveBox.width),
        saveTargetHeightPx: Math.round(saveBox.height),
        dragOutsideActivations: 0,
        pressFeedbackDistinct: JSON.stringify(hover) !== JSON.stringify(pressed),
      },
    };
  } finally {
    await observer.evaluate(({ monitor }) => monitor.disconnect());
    await observer.dispose();
  }
}

test.use({ locale: task.locale, viewport: { width: 375, height: 812 } });

test("Button slow validation in a compact dialog", async ({ page }) => {
  test.setTimeout(60000);
  const capturedHead = verifySubject();
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  const light = await measure(page, "light");
  const dark = await measure(page, "dark");
  expect(errors).toStrictEqual([]);
  expect(dark.metrics).toStrictEqual(light.metrics);
  const observations = {
    schema: "qntx-ui-button-observations/v1",
    component: study.component,
    scenario: task.id,
    capturedHead,
    diagnostics: { light: light.diagnostics, dark: dark.diagnostics },
    settings: {
      viewport: "375x812",
      locale: task.locale,
      motion: "default",
      latencyMs: task.service.latencyMs,
      saveLabel: task.saveLabel,
      cancelLabel: task.cancelLabel,
    },
    metrics: light.metrics,
  };
  const saved = readFileSync(observationsPath, "utf8");
  if (process.env["COMPARISON_WRITE_OBSERVATIONS"] === "1") {
    const temp = `${observationsPath}.${process.pid}.tmp`;
    writeFileSync(temp, `${JSON.stringify(observations, null, 2)}\n`, { flag: "wx" });
    renameSync(temp, observationsPath);
  } else {
    expect(observations).toStrictEqual(JSON.parse(saved));
  }
});

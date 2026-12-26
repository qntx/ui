import { fileURLToPath } from "node:url";

import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import { PIXEL_THRESHOLD } from "./threshold.ts";

const draft = "Use the east pier.\n请保留旧地名。";
const phone = { width: 375, height: 844 };
const desktop = { width: 1440, height: 900 };
const layouts = ["index", "reader"] as const;
const sheet = { index: "27", reader: "14" };
type Layout = (typeof layouts)[number];

async function openStudy(page: Page, layout: Layout | "survey") {
  const root = new URL("../../", import.meta.url);
  const study = "docs/rfc/0006/study/";
  for (const asset of [
    `${study}index.html`,
    `${study}style.css`,
    "apps/gallery/node_modules/@fontsource-variable/inter/files/inter-latin-standard-normal.woff2",
    "packages/ui/icons/settings-line.svg",
  ]) {
    await page.route(`**/${asset}`, async (route) =>
      route.fulfill({ path: fileURLToPath(new URL(asset, root)) }),
    );
  }
  await page.goto(`/${study}index.html#${layout}`);
  await page.evaluate(async () => document.fonts.ready);
  await expect(page.getByRole("heading", { name: /Tide atlas/ })).toBeVisible();
  expect(
    await page.evaluate(() =>
      [...document.fonts].some((font) => font.family === "Inter" && font.status === "loaded"),
    ),
  ).toBe(true);
}

function controls(page: Page) {
  return {
    unread: page.getByRole("button", { name: /East pier.*Unread/ }),
    editor: page.getByRole("textbox", { name: "Reply" }),
    preferences: page.getByRole("button", { name: "Preferences" }),
    timestamps: page.getByRole("checkbox", { name: "Show timestamps" }),
    done: page.getByRole("button", { name: "Done" }),
    send: page.getByRole("button", { name: "Send", exact: true }),
    status: page.getByRole("status"),
  };
}

for (const input of ["keyboard", "pointer", "touch"] as const) {
  test.describe(input, () => {
    test.use({ hasTouch: input === "touch", viewport: input === "touch" ? phone : desktop });
    for (const layout of layouts) {
      test(`renders both directions and completes the task · ${layout}`, async ({ page }) => {
        await openStudy(page, layout);
        const { unread, editor, preferences, timestamps, done, send, status } = controls(page);
        const keyboard = input === "keyboard";
        async function activate(target: Locator) {
          if (keyboard) {
            await page.keyboard.press("Tab");
            await expect(target).toBeFocused();
            await page.keyboard.press("Space");
          } else if (input === "touch") {
            await target.tap();
          } else {
            await target.click();
          }
        }
        await activate(unread);
        await expect(page.getByText(/The east pier opens at 06:40/)).toBeInViewport();
        await expect(editor).toBeFocused();
        await expect(page.locator("article time").first()).toBeVisible();
        await expect(send).toBeDisabled();
        await page.keyboard.insertText(draft);
        await activate(preferences);
        await expect(page.getByRole("dialog", { name: "Preferences" })).toBeVisible();
        await expect(timestamps).toBeFocused();
        if (keyboard) {
          await page.keyboard.press("Space");
          await page.keyboard.press("Escape");
        } else {
          await activate(timestamps);
          await activate(done);
        }
        await expect(editor).toBeFocused();
        await expect(editor).toHaveValue(draft);
        await expect(page.locator("article time:visible")).toHaveCount(0);
        await page.clock.install();
        await page.clock.pauseAt(new Date(Date.now() + 60000));
        if (keyboard) {
          await page.keyboard.press("Tab");
        }
        const origin = await send.boundingBox();
        await activate(send);
        expect(await send.boundingBox()).toEqual(origin);
        if (keyboard) {
          await capture(page, `${sheet[layout]}-sending`);
        }
        await expect(status).toHaveText("Sending…");
        await expect(send).toBeDisabled();
        await expect(send).toBeFocused();
        await page.keyboard.press("Enter");
        await page.clock.runFor(1200);
        await expect(status).toHaveText("Send failed. Try again.");
        await expect(editor).toHaveValue(draft);
        await expect(send).toBeEnabled();
        expect(await send.boundingBox()).toEqual(origin);
        if (keyboard) {
          await capture(page, `${sheet[layout]}-failure`);
        }
        await expect(send).toBeFocused();
        await page.keyboard.press("Enter");
        await page.clock.runFor(1200);
        await expect(status).toHaveText("Sent");
        await expect(page.getByText(draft)).toHaveCount(1);
        await expect(editor).toHaveValue("");
        await expect(editor).toBeFocused();
        if (keyboard) {
          await capture(page, `${sheet[layout]}-sent`);
        }
      });
    }
  });
}

async function geometry(page: Page) {
  return page.evaluate(() => {
    const scope = document.querySelector("dialog[open]") ?? document.body;
    const problems: string[] = [];
    const targets: DOMRect[] = [];
    for (const node of scope.querySelectorAll<HTMLElement>("*")) {
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        continue;
      }
      const name = node.id || node.tagName;
      if (rect.left < 0 || rect.right > innerWidth || node.scrollWidth > node.clientWidth + 1) {
        problems.push(`${name} overflows`);
      }
      if (
        node.scrollHeight > node.clientHeight + 1 &&
        getComputedStyle(node).overflowY !== "auto"
      ) {
        problems.push(`${name} clips`);
      }
      if (node.matches("button, summary, dialog label, textarea")) {
        if (rect.height < (innerWidth === 375 ? 48 : 32)) {
          problems.push(`${name} too small`);
        }
        if (
          targets.some(
            (box) =>
              rect.left < box.right &&
              rect.right > box.left &&
              rect.top < box.bottom &&
              rect.bottom > box.top,
          )
        ) {
          problems.push(`${name} overlaps`);
        }
        targets.push(rect);
      }
    }
    return problems;
  });
}

async function inspect(page: Page) {
  expect(await geometry(page)).toEqual([]);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter(({ impact }) => impact === "serious" || impact === "critical")).toEqual(
    [],
  );
}

async function capture(page: Page, name: string) {
  expect(await page.screenshot({ caret: "hide" })).toMatchSnapshot(`${name}.png`, {
    threshold: PIXEL_THRESHOLD,
    maxDiffPixels: 0,
  });
}

for (const layout of layouts) {
  for (const viewport of [phone, desktop]) {
    for (const colorScheme of ["light", "dark"] as const) {
      const pair = `${sheet[layout]}-${viewport.width}-${colorScheme}`;
      test(`keeps actions visible and text readable · ${pair}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await openStudy(page, layout);
        const { unread, editor, preferences, send, done } = controls(page);
        await inspect(page);
        await unread.click();
        await editor.fill(draft);
        await expect(editor).toBeFocused();
        await expect(send).toBeInViewport({ ratio: 1 });
        await expect(preferences).toBeInViewport({ ratio: 1 });
        await inspect(page);
        await expect(page.locator("article").last()).toBeInViewport({ ratio: 1 });
        await capture(page, `${pair}-conversation`);
        await page.keyboard.press("Tab");
        await page.keyboard.press("Enter");
        await expect(done).toBeInViewport({ ratio: 1 });
        await inspect(page);
        await capture(page, `${pair}-preferences`);
      });
    }
  }

  test(`reflows at 200% in RTL with reduced motion · ${layout}`, async ({ page }) => {
    await page.setViewportSize(phone);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openStudy(page, layout);
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
      document.documentElement.style.fontSize = "200%";
    });
    const { unread, editor, preferences, done, send } = controls(page);
    await inspect(page);
    await unread.click();
    await editor.fill("المرفأ الشرقي\n东码头");
    await inspect(page);
    await preferences.click();
    await inspect(page);
    await done.click();
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue("المرفأ الشرقي\n东码头");
    await send.scrollIntoViewIfNeeded();
    await expect(send).toBeInViewport({ ratio: 1 });
    await page.addStyleTag({ content: "#send { min-width: 400px }" });
    expect(await geometry(page)).toContain("send overflows");
  });
}

async function answerCovered(page: Page) {
  return page
    .locator("article")
    .last()
    .evaluate((answer) => {
      const layer = document.querySelector("dialog[open]");
      if (!layer) {
        throw new Error("Preferences must be open");
      }
      const panel = layer.getBoundingClientRect();
      const box = answer.getBoundingClientRect();
      return (
        box.top < 0 ||
        box.bottom > innerHeight ||
        (box.bottom > panel.top &&
          box.top < panel.bottom &&
          box.right > panel.left &&
          box.left < panel.right)
      );
    });
}

test("exposes the obscured answer in 27", async ({ page }) => {
  await page.setViewportSize(phone);
  await openStudy(page, "index");
  const { unread, preferences } = controls(page);
  await unread.click();
  await preferences.click();
  expect(await answerCovered(page)).toBe(true);
});

test("exposes the missing index in 14", async ({ page }) => {
  await page.setViewportSize(desktop);
  await openStudy(page, "reader");
  await controls(page).unread.click();
  await expect(page.locator("#pier")).toBeHidden();
});

for (const viewport of [phone, desktop]) {
  test(`keeps the reply context during preference changes · ${viewport.width}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openStudy(page, "survey");
    const { unread, editor, preferences, timestamps, done } = controls(page);
    await unread.click();
    if (viewport === desktop) {
      await expect(page.getByRole("button", { name: /East pier.*Reading/ })).toBeInViewport({
        ratio: 1,
      });
      await expect(page.locator("#pier")).toHaveAttribute("aria-current", "true");
    }
    await editor.fill(draft);
    await editor.evaluate((field: HTMLTextAreaElement) =>
      field.setSelectionRange(4, 13, "backward"),
    );
    await preferences.click();
    await expect(timestamps).toBeFocused();
    expect(await answerCovered(page)).toBe(false);
    await timestamps.click();
    expect(await answerCovered(page)).toBe(false);
    await done.click();
    await expect(editor).toBeFocused();
    await expect(editor).toHaveValue(draft);
    expect(
      await editor.evaluate((field: HTMLTextAreaElement) => [
        field.selectionStart,
        field.selectionEnd,
        field.selectionDirection,
      ]),
    ).toEqual([4, 13, "backward"]);
  });
}

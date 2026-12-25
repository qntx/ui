import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

const draft = "Use the east pier.\n请保留旧地名。";
const phone = { width: 375, height: 844 };
const desktop = { width: 1440, height: 900 };
const layouts = ["index", "reader"] as const;
type Layout = (typeof layouts)[number];

async function openStudy(page: Page, layout: Layout) {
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
        await expect(page.locator("article time").first()).toBeHidden();
        await page.clock.install();
        await page.clock.pauseAt(new Date(Date.now() + 60000));
        if (keyboard) {
          await page.keyboard.press("Tab");
        }
        await activate(send);
        await expect(status).toHaveText("Sending…");
        await expect(send).toBeDisabled();
        await expect(send).toBeFocused();
        await page.keyboard.press("Enter");
        await page.clock.runFor(1200);
        await expect(status).toHaveText("Send failed. Try again.");
        await expect(editor).toHaveValue(draft);
        await expect(send).toBeEnabled();
        await expect(send).toBeFocused();
        await page.keyboard.press("Enter");
        await page.clock.runFor(1200);
        await expect(status).toHaveText("Sent");
        await expect(page.getByText(draft)).toHaveCount(1);
        await expect(editor).toHaveValue("");
      });
    }
  });
}

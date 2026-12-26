import { fileURLToPath } from "node:url";

import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

import { PIXEL_THRESHOLD } from "./threshold.ts";

const draft = "Use the east pier.\n请保留旧地名。";
const phone = { width: 375, height: 844 };
const desktop = { width: 1440, height: 900 };
const layouts = ["index", "reader"] as const;
const trials = [...layouts, "survey"] as const;
const sheet = { index: "27", reader: "14", survey: "63", reach: "42" };
type Layout = keyof typeof sheet;
const histories = ["short", "fit", "over", "dense"] as const;
type HistorySize = (typeof histories)[number];

async function openStudy(page: Page, layout: Layout, history: HistorySize = "short") {
  const root = new URL("../../", import.meta.url);
  const study = "docs/rfc/0006/study/";
  const query = history === "short" ? "" : "?dense";
  for (const asset of [
    `${study}index.html`,
    `${study}style.css`,
    "apps/gallery/node_modules/@fontsource-variable/inter/files/inter-latin-standard-normal.woff2",
    "packages/ui/icons/settings-line.svg",
  ]) {
    await page.route(`**/${asset}${asset.endsWith(".html") ? query : ""}`, async (route) =>
      route.fulfill({ path: fileURLToPath(new URL(asset, root)) }),
    );
  }
  await page.goto(`/${study}index.html${query}#${layout}`);
  if (history === "fit" || history === "over") {
    await page.locator("article").evaluateAll(
      (articles, count) => {
        for (const turn of articles.slice(0, count)) {
          turn.remove();
        }
      },
      history === "fit" ? 6 : 5,
    );
  }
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

type Input = "keyboard" | "pointer" | "touch";

async function rejectSend(page: Page, input: Input, layout: Layout, frames?: string) {
  const { unread, editor, preferences, timestamps, done, send, status } = controls(page);
  const keepsContext = layout === "survey" || layout === "reach";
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
  const answer = page.getByText(/The east pier opens at 06:40/);
  await expect(answer).toBeInViewport();
  await expect(editor).toBeFocused();
  await expect(page.locator("article time").first()).toBeVisible();
  await expect(send).toBeDisabled();
  await page.keyboard.insertText(draft);
  await activate(preferences);
  await expect(page.getByRole("dialog", { name: "Preferences" })).toBeVisible();
  await expect(timestamps).toBeFocused();
  if (keepsContext) {
    expect(await answerCovered(page)).toBe(false);
  }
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
  const readingPosition = await answer.boundingBox();
  await activate(send);
  expect(await send.boundingBox()).toEqual(origin);
  if (frames) {
    await capture(page, `${frames}-sending`);
  }
  await expect(status).toHaveText("Sending…");
  await expect(editor).toHaveValue(draft);
  expect(await answer.boundingBox()).toEqual(readingPosition);
  await expect(send).toBeDisabled();
  await expect(send).toBeFocused();
  await page.keyboard.press("Enter");
  await page.clock.runFor(1200);
  await expect(status).toHaveText(
    layout === "reach" ? "Send failed. Choose Retry." : "Send failed. Try again.",
  );
  await expect(editor).toHaveValue(draft);
  const retry = keepsContext ? page.getByRole("button", { name: "Retry", exact: true }) : send;
  await expect(retry).toBeEnabled();
  expect(await retry.boundingBox()).toEqual(origin);
  expect(await answer.boundingBox()).toEqual(readingPosition);
  if (frames) {
    await capture(page, `${frames}-failure`);
  }
  return { retry, keepsContext };
}

async function expectSent(page: Page) {
  const { status, send, editor } = controls(page);
  await expect(status).toHaveText("Sent");
  await expect(page.getByText(draft)).toHaveCount(1);
  expect(await page.locator("article p").last().textContent()).toBe(draft);
  await expect(send).toBeDisabled();
  await expect(editor).toHaveValue("");
}

async function completeTask(page: Page, input: Input, layout: Layout, frames?: string) {
  const { send, status, editor } = controls(page);
  const { retry, keepsContext } = await rejectSend(page, input, layout, frames);
  if (keepsContext) {
    await expect(status).toBeInViewport({ ratio: 1 });
    await page.clock.resume();
    await inspect(page);
  }
  await expect(retry).toBeFocused();
  if (layout === "reach") {
    await expect(retry).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Enter");
    await expect(status).toHaveText("Sending…");
  }
  await page.keyboard.press("Enter");
  await page.clock.runFor(1200);
  await expectSent(page);
  if (keepsContext) {
    await expect(status).toBeInViewport({ ratio: 1 });
    await expect(send).toBeInViewport({ ratio: 1 });
  }
  await expect(editor).toBeFocused();
  if (frames) {
    await capture(page, `${frames}-sent`);
  }
}

for (const input of ["keyboard", "pointer", "touch"] as const) {
  test.describe(input, () => {
    test.use({ hasTouch: input === "touch", viewport: input === "touch" ? phone : desktop });
    for (const layout of [...trials, "reach"] as const) {
      test(`renders both directions and completes the task · ${layout}`, async ({ page }) => {
        await openStudy(page, layout);
        await completeTask(
          page,
          input,
          layout,
          input === "keyboard" && layout !== "reach" ? sheet[layout] : undefined,
        );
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
}

for (const layout of [...trials, "reach"] as const) {
  test(`reflows at 200% in RTL with reduced motion · ${layout}`, async ({ page }) => {
    await page.setViewportSize(phone);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const dense = layout === "survey" || layout === "reach";
    await openStudy(page, layout, dense ? "dense" : "short");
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
    if (dense) {
      expect(await answerCovered(page)).toBe(false);
      await expect(controls(page).timestamps).toBeFocused();
    }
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
  for (const dismissal of ["Done", "Escape"] as const) {
    test(`keeps the reply context during preference changes · ${viewport.width} · ${dismissal}`, async ({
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
      await (dismissal === "Escape" ? page.keyboard.press("Escape") : done.click());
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
}

async function reading(page: Page) {
  return page.locator("article").evaluateAll((turns) =>
    turns.map((turn) => {
      const range = document.createRange();
      range.selectNodeContents(turn);
      const box = range.getBoundingClientRect();
      const body = turn.querySelector("p");
      if (!body) {
        throw new Error("Missing message");
      }
      return {
        visible: box.top >= 0 && box.bottom <= innerHeight,
        lines: body.clientHeight / 24,
      };
    }),
  );
}

for (const layout of [...trials, "reach"] as const) {
  for (const viewport of [phone, desktop]) {
    for (const density of ["short", "dense"] as const) {
      for (const colorScheme of ["light", "dark"] as const) {
        const candidate = layout === "survey" || layout === "reach";
        if (!candidate && density === "short") {
          continue;
        }
        const pair = `${sheet[layout]}-${viewport.width}-${colorScheme}-${density}`;
        const task =
          layout === "reach"
            ? "keeps the answer above a focused reply"
            : "preserves reading and action order at both densities";
        test(`${task} · ${pair}`, async ({ page }) => {
          await page.setViewportSize(viewport);
          await page.emulateMedia({ colorScheme });
          await openStudy(page, layout, density);
          const { unread, editor, preferences, send, timestamps } = controls(page);
          if (candidate && density === "short") {
            await inspect(page);
          }
          await unread.click();
          await editor.fill(draft);
          if (density === "dense") {
            await expect(page.getByText("Unread", { exact: true })).toBeVisible();
            await page.locator("section").evaluate((node) => node.scrollIntoView({ block: "end" }));
          }
          const turns = await reading(page);
          const visible = turns.filter((turn) => turn.visible);
          const baseline = viewport === phone ? 7 : 8;
          if (!candidate) {
            expect(visible).toHaveLength(baseline);
          }
          await expect(editor).toBeFocused();
          await expect(send).toBeInViewport({ ratio: 1 });
          await expect(preferences).toBeInViewport({ ratio: 1 });
          if (candidate) {
            expect(visible.length).toBeGreaterThanOrEqual(density === "short" ? 3 : baseline + 1);
            expect(visible.slice(-3).map((turn) => turn.lines)).toEqual(
              viewport === phone ? [2, 1, 3] : [1, 1, 2],
            );
            await expect(page.locator("article p").last()).toHaveCSS(
              "font-size",
              viewport === phone ? "16px" : "15px",
            );
            await expect(page.locator("article p").last()).toHaveCSS("line-height", "24px");
            if (viewport === desktop) {
              await expect(page.locator("#pier")).toBeInViewport({ ratio: 1 });
              await expect(page.locator("#pier")).toHaveCSS("box-shadow", "none");
            }
            await expect(editor).toHaveCSS("border-color", "rgba(0, 0, 0, 0)");
            await expect(editor).toHaveCSS("outline-width", "2px");
            await inspect(page);
          }
          if (layout === "reach") {
            const answer = page.locator("article").last();
            await expect(answer.locator("time")).toHaveText("09:32");
            await expect(answer).toBeInViewport({ ratio: 1 });
            await expect(editor).toBeInViewport({ ratio: 1 });
            await expect(editor).toHaveCSS("outline-style", "solid");
            expect(await editor.evaluate((node) => node.scrollHeight === node.clientHeight)).toBe(
              true,
            );
            if (density === "dense") {
              expect(visible.length).toBeGreaterThanOrEqual(viewport === phone ? 8 : 10);
              await expect(page.getByText("Unread", { exact: true })).toBeInViewport({ ratio: 1 });
            }
            if (viewport === desktop) {
              await expect(page.locator("#pier")).toHaveAttribute("aria-current", "true");
              const width = await editor.evaluate((node) => node.getBoundingClientRect().width);
              expect(width).toBeLessThanOrEqual(656);
              expect(await answer.evaluate((node) => node.getBoundingClientRect().width)).toBe(
                width,
              );
            }
          }
          await capture(page, `${pair}-conversation`);
          if (layout === "reach") {
            return;
          }
          await page.keyboard.press("Tab");
          await expect(preferences).toBeFocused();
          await page.keyboard.press("Enter");
          await expect(timestamps).toBeFocused();
          if (candidate) {
            expect(await answerCovered(page)).toBe(false);
            await inspect(page);
          }
          await capture(page, `${pair}-preferences`);
        });
      }
    }
  }
}

async function compose(page: Page, layout: Layout, history: HistorySize) {
  await openStudy(page, layout, history);
  const { unread, editor } = controls(page);
  await unread.click();
  await editor.fill(draft);
  await page.locator("section").evaluate((node) => node.scrollIntoView({ block: "end" }));
}

async function center(target: Locator) {
  return target.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  });
}

async function reach(page: Page) {
  const { preferences, timestamps } = controls(page);

  const start = await center(preferences);
  await page.keyboard.press("Tab");
  await expect(preferences).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(timestamps).toBeFocused();
  const end = await center(timestamps);
  const bottom = await page
    .getByRole("dialog")
    .evaluate((node) => node.getBoundingClientRect().bottom === innerHeight);
  return { bottom, distance: Math.hypot(end.x - start.x, end.y - start.y) };
}

const surveyDistance = { short: 317.8, fit: 682.42, over: 740.55, dense: 740.55 };
for (const colorScheme of ["light", "dark"] as const) {
  for (const history of histories) {
    test(`exposes the changing phone edge in 63 · ${colorScheme} · ${history}`, async ({
      page,
    }) => {
      await page.setViewportSize(phone);
      await page.emulateMedia({ colorScheme });
      await compose(page, "survey", history);
      if (history === "fit" || history === "over") {
        await capture(page, `42-375-${colorScheme}-${history}-conversation`);
      }
      const height = await page.evaluate(() => document.body.scrollHeight);
      expect(height > phone.height).toBe(history === "over" || history === "dense");
      const result = await reach(page);
      expect(result.distance).toBeCloseTo(surveyDistance[history], 2);
      expect(result.bottom).toBe(history === "short");
      expect(await answerCovered(page)).toBe(false);
      if (history === "fit" || history === "over") {
        await capture(page, `63-375-${colorScheme}-${history}-preferences`);
      }
    });
  }
}

for (const viewport of [phone, desktop]) {
  for (const colorScheme of ["light", "dark"] as const) {
    for (const history of histories) {
      const threshold = history === "fit" || history === "over";
      if (threshold && viewport === desktop) {
        continue;
      }
      const pair = `${sheet.reach}-${viewport.width}-${colorScheme}-${history}`;
      const subjects =
        history === "dense" ? ([...trials, "reach"] as const) : (["survey", "reach"] as const);
      for (const layout of subjects) {
        const frames = `${sheet[layout]}-${viewport.width}-${colorScheme}-${history}`;
        if (layout === "survey" && history === "over") {
          test(`exposes the clipped rejection in 63 · ${colorScheme}`, async ({ page }) => {
            await page.setViewportSize(phone);
            await page.emulateMedia({ colorScheme });
            await openStudy(page, layout, history);
            await rejectSend(page, "keyboard", layout, frames);
            expect(
              await controls(page).status.evaluate((node) => node.getBoundingClientRect().bottom),
            ).toBe(phone.height + 1);
            await page.keyboard.press("Enter");
            await page.clock.runFor(1200);
            await expectSent(page);
            await expect(controls(page).status).toBeInViewport({ ratio: 1 });
            await expect(controls(page).editor).toBeFocused();
            await capture(page, `${pair}-sent`);
          });
          continue;
        }
        test(`recovers once without losing the reading position · ${frames}`, async ({ page }) => {
          await page.setViewportSize(viewport);
          await page.emulateMedia({ colorScheme });
          await openStudy(page, layout, history);
          await completeTask(page, "keyboard", layout, frames);
        });
      }
      test(`keeps preferences in reach across the history boundary · ${pair}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await compose(page, "reach", history);
        const { editor, timestamps, done } = controls(page);
        if (threshold) {
          await capture(page, `${pair}-conversation`);
        }
        const anchor = page.locator("article").last();
        const position = await anchor.boundingBox();
        await editor.evaluate((field: HTMLTextAreaElement) =>
          field.setSelectionRange(4, 13, "backward"),
        );
        const result = await reach(page);
        expect(await answerCovered(page)).toBe(false);
        if (viewport === phone) {
          expect(result.bottom).toBe(true);
          expect(result.distance).toBeLessThanOrEqual(
            Math.max(...Object.values(surveyDistance)) - 48,
          );
        } else {
          await expect(page.locator("#pier")).toBeInViewport({ ratio: 1 });
        }
        await expect(done).toBeInViewport({ ratio: 1 });
        await inspect(page);
        await capture(page, `${pair}-preferences`);
        await page.keyboard.press("Space");
        await expect(timestamps).not.toBeChecked();
        expect(await answerCovered(page)).toBe(false);
        await (colorScheme === "dark" ? page.keyboard.press("Escape") : done.click());
        await expect(editor).toBeFocused();
        await expect(editor).toHaveValue(draft);
        expect(
          await editor.evaluate((field: HTMLTextAreaElement) => [
            field.selectionStart,
            field.selectionEnd,
            field.selectionDirection,
          ]),
        ).toEqual([4, 13, "backward"]);
        expect(await anchor.boundingBox()).toEqual(position);
      });
    }
  }
}

test("keeps the sheet scrollable when the answer only partly fits", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 480 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStudy(page, "reach", "dense");
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
    document.documentElement.style.fontSize = "200%";
  });
  const { unread, editor, preferences, timestamps, done } = controls(page);
  await unread.click();
  await editor.fill("المرفأ الشرقي\n东码头");
  await inspect(page);
  await preferences.scrollIntoViewIfNeeded();
  const anchor = page.locator("article").last();
  const position = await anchor.boundingBox();
  await preferences.click();
  await expect(timestamps).toBeFocused();
  expect(await answerCovered(page)).toBe(true);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveCSS("overflow-y", "auto");
  const top = await dialog.evaluate((node) => node.getBoundingClientRect().top);
  expect(await anchor.evaluate((node) => node.getBoundingClientRect().bottom)).toBeGreaterThan(0);
  expect(await anchor.evaluate((node) => node.getBoundingClientRect().bottom)).toBeLessThanOrEqual(
    top,
  );
  await inspect(page);
  await page.keyboard.press("Tab");
  const notes = page.getByRole("checkbox", { name: /显示调查记录/ });
  await expect(notes).toBeFocused();
  await expect(notes).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Tab");
  await expect(done).toBeFocused();
  await expect(done).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue("المرفأ الشرقي\n东码头");
  expect(await anchor.boundingBox()).toEqual(position);
});

for (const viewport of [phone, desktop]) {
  for (const action of ["focus", "open", "dismiss"] as const) {
    test(`keeps confirmation visible when focus moves · ${viewport.width} · ${action}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await openStudy(page, "reach", "dense");
      const { editor, preferences, timestamps, status } = controls(page);
      await rejectSend(page, "keyboard", "reach");
      await page.keyboard.press("Enter");
      await expect(status).toHaveText("Sending…");
      await page.keyboard.press("Shift+Tab");
      await expect(preferences).toBeFocused();
      if (action !== "focus") {
        await page.keyboard.press("Enter");
        await expect(timestamps).toBeFocused();
      }
      if (action === "dismiss") {
        await page.keyboard.press("Escape");
        await expect(editor).toBeFocused();
      }
      await page.clock.runFor(1200);
      if (action === "open") {
        await expect(timestamps).toBeFocused();
        await page.keyboard.press("Escape");
      }
      const target = action === "focus" ? preferences : editor;
      await expect(target).toBeFocused();
      await expectSent(page);
      await expect(status).toBeInViewport({ ratio: 1 });
      await expect(target).toBeInViewport({ ratio: 1 });
    });
  }
}

for (const viewport of [phone, desktop]) {
  test(`recovers once without losing the reading position · near end · ${viewport.width}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await compose(page, "reach", "dense");
    await page.evaluate(
      (offset) => scrollTo(0, document.documentElement.scrollHeight - innerHeight - offset),
      viewport === phone ? 32 : 48,
    );
    const { editor, send, status } = controls(page);
    const answer = page.locator("article").last();
    const position = await answer.boundingBox();
    await reach(page);
    await page.keyboard.press("Space");
    await page.keyboard.press("Escape");
    await expect(editor).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(send).toBeFocused();
    const origin = await send.boundingBox();
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 60000));
    await page.keyboard.press("Enter");
    await expect(status).toHaveText("Sending…");
    await expect(status).toBeInViewport({ ratio: 1 });
    expect(await send.boundingBox()).toEqual(origin);
    expect(await answer.boundingBox()).toEqual(position);
    await page.clock.runFor(1200);
    await expect(status).toHaveText("Send failed. Choose Retry.");
    await expect(status).toBeInViewport({ ratio: 1 });
    const retry = page.getByRole("button", { name: "Retry" });
    expect(await retry.boundingBox()).toEqual(origin);
    await expect(retry).toBeInViewport({ ratio: 1 });
    await capture(page, `42-${viewport.width}-light-near-end-failure`);
    await page.clock.resume();
    await inspect(page);
    expect(await answer.boundingBox()).toEqual(position);
    await expect(editor).toHaveValue(draft);
    await page.keyboard.press("Enter");
    await page.clock.runFor(1200);
    await expectSent(page);
    await expect(status).toBeInViewport({ ratio: 1 });
    await expect(editor).toBeFocused();
  });
}

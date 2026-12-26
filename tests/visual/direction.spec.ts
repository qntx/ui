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
const sheet = { index: "27", reader: "14", survey: "63" };
type Layout = (typeof trials)[number];

async function openStudy(
  page: Page,
  layout: Layout | "pair",
  density: "short" | "dense" | "group" = "short",
) {
  const root = new URL("../../", import.meta.url);
  const study = "docs/rfc/0006/study/";
  const query = density === "short" ? "" : `?${density}`;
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

async function completeTask(page: Page, input: Input, layout: Layout | "pair", frames?: string) {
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
  const answer = page.getByText(/The east pier opens at 06:40/);
  await expect(answer).toBeInViewport();
  await expect(editor).toBeFocused();
  await expect(page.locator("article time").first()).toBeVisible();
  await expect(send).toBeDisabled();
  await page.keyboard.insertText(draft);
  await activate(preferences);
  await expect(page.getByRole("dialog", { name: "Preferences" })).toBeVisible();
  await expect(timestamps).toBeFocused();
  if (layout === "survey") {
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
  await expect(send).toBeDisabled();
  await expect(send).toBeFocused();
  await page.keyboard.press("Enter");
  await page.clock.runFor(1200);
  await expect(status).toHaveText(
    layout === "pair" ? "Send failed. Choose Retry." : "Send failed. Try again.",
  );
  await expect(editor).toHaveValue(draft);
  const retry =
    layout === "survey" || layout === "pair"
      ? page.getByRole("button", { name: "Retry", exact: true })
      : send;
  await expect(retry).toBeEnabled();
  expect(await retry.boundingBox()).toEqual(origin);
  expect(await answer.boundingBox()).toEqual(readingPosition);
  if (frames) {
    await capture(page, `${frames}-failure`);
  }
  if (layout === "survey") {
    await expect(status).toBeInViewport({ ratio: 1 });
    await page.clock.resume();
    await inspect(page);
  }
  await expect(retry).toBeFocused();
  await page.keyboard.press("Enter");
  await page.clock.runFor(1200);
  await expect(status).toHaveText("Sent");
  if (layout === "survey") {
    await expect(status).toBeInViewport({ ratio: 1 });
    await expect(send).toBeInViewport({ ratio: 1 });
  }
  await expect(page.getByText(draft)).toHaveCount(1);
  await expect(send).toBeDisabled();
  await expect(editor).toHaveValue("");
  await expect(editor).toBeFocused();
  if (frames) {
    await capture(page, `${frames}-sent`);
  }
}

for (const input of ["keyboard", "pointer", "touch"] as const) {
  test.describe(input, () => {
    test.use({ hasTouch: input === "touch", viewport: input === "touch" ? phone : desktop });
    test("recovers once without losing the reading position · pair", async ({ page }) => {
      await openStudy(page, "pair", "dense");
      await completeTask(page, input, "pair");
    });
    for (const layout of trials) {
      test(`renders both directions and completes the task · ${layout}`, async ({ page }) => {
        await openStudy(page, layout);
        await completeTask(page, input, layout, input === "keyboard" ? sheet[layout] : undefined);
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

for (const layout of trials) {
  test(`reflows at 200% in RTL with reduced motion · ${layout}`, async ({ page }) => {
    await page.setViewportSize(phone);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openStudy(page, layout, layout === "survey" ? "dense" : "short");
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
    if (layout === "survey") {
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

async function reading(page: Page, start = 0) {
  return page.locator("article").evaluateAll(
    (turns, edge) =>
      turns.map((turn) => {
        const range = document.createRange();
        range.selectNodeContents(turn);
        const box = range.getBoundingClientRect();
        const body = turn.querySelector("p");
        if (!body) {
          throw new Error("Missing message");
        }
        return {
          visible: box.top >= edge && box.bottom <= innerHeight,
          lines: body.clientHeight / 24,
        };
      }),
    start,
  );
}

for (const layout of trials) {
  for (const viewport of [phone, desktop]) {
    for (const density of ["short", "dense"] as const) {
      for (const colorScheme of ["light", "dark"] as const) {
        const candidate = layout === "survey";
        if (!candidate && density === "short") {
          continue;
        }
        const pair = `${sheet[layout]}-${viewport.width}-${colorScheme}-${density}`;
        test(`preserves reading and action order at both densities · ${pair}`, async ({ page }) => {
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
          await capture(page, `${pair}-conversation`);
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

for (const viewport of [phone, desktop]) {
  for (const colorScheme of ["light", "dark"] as const) {
    for (const layout of trials) {
      const pair = `${sheet[layout]}-${viewport.width}-${colorScheme}-dense`;
      test(`recovers once without losing the reading position · ${pair}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await openStudy(page, layout, "dense");
        await completeTask(page, "keyboard", layout, pair);
      });
    }
  }
}

const histories = ["short", "fit", "over", "next", "dense"] as const;
type HistorySize = (typeof histories)[number];
const rtlDraft = "المرفأ الشرقي\n东码头";

async function compose(page: Page, history: HistorySize, enlarged = false) {
  await openStudy(page, "pair", history === "short" ? "short" : "dense");
  const remove = { short: 0, fit: 6, over: 5, next: 4, dense: 0 }[history];
  if (remove) {
    await page.locator("article").evaluateAll((turns, count) => {
      for (const turn of turns.slice(0, count)) {
        turn.remove();
      }
    }, remove);
  }
  if (enlarged) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.evaluate(() => {
      document.documentElement.dir = "rtl";
      document.documentElement.style.fontSize = "200%";
    });
  }
  const { unread, editor } = controls(page);
  await unread.click();
  await expect(editor).toBeFocused();
  await page.keyboard.insertText(enlarged ? rtlDraft : draft);
}

async function readable(target: Locator) {
  const problems = await target.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const layer = document.querySelector("dialog[open]")?.getBoundingClientRect();
    const lines = [box];
    const text = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (text.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(text.currentNode);
      lines.push(...range.getClientRects());
    }
    return {
      clipped: lines.some(
        (r) =>
          r.width && (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight),
      ),
      covered: lines.some(
        (r) =>
          layer &&
          r.right > layer.left &&
          r.left < layer.right &&
          r.bottom > layer.top &&
          r.top < layer.bottom,
      ),
      overflow:
        node.scrollHeight > node.clientHeight ||
        node.scrollWidth > node.clientWidth ||
        node.scrollTop !== 0,
      empty: !box.width || !box.height,
    };
  });
  expect(problems, target.toString()).toEqual({
    clipped: false,
    covered: false,
    overflow: false,
    empty: false,
  });
}

async function checkContext(page: Page, value: string) {
  const field = page.locator("#reply");
  await expect(field).toHaveValue(value);
  await readable(field);
  const answer = page.locator("article").last();
  await expect(answer.locator("h3")).toContainText("Alexandra Montgomery-Westbrook");
  await expect(answer.locator("p")).toContainText("The east pier opens at 06:40.");
  await readable(answer);
  const heading = page.locator("main h2");
  expect(await answer.evaluate((node) => node.getBoundingClientRect().top)).toBeGreaterThanOrEqual(
    await heading.evaluate((node) => node.getBoundingClientRect().bottom),
  );
  if (page.viewportSize()?.width === desktop.width) {
    await readable(page.locator("#pier[aria-current=true]"));
  }
}

for (const viewport of [phone, desktop]) {
  for (const history of histories) {
    test(`keeps both the answer and the real draft readable with preferences open · ${viewport.width} · ${history}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await compose(page, history);
      if (viewport === phone) {
        expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(
          history === "next" || history === "dense",
        );
      }
      const { preferences, timestamps } = controls(page);
      await preferences.click();
      await expect(timestamps).toBeFocused();
      await checkContext(page, draft);
      await timestamps.click();
      await expect(page.locator("article time:visible")).toHaveCount(0);
      await checkContext(page, draft);
    });
  }
}

for (const order of [["timestamps"], ["timestamps", "notes"], ["notes", "timestamps"]]) {
  test(`keeps both the answer and the real draft readable with preferences open · enlarged RTL · ${order.join("-")}`, async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    await compose(page, "dense", true);
    if (order.length === 1) {
      await inspect(page);
    }
    await page.evaluate(() =>
      scrollTo(0, document.documentElement.scrollHeight - innerHeight - 32),
    );
    const { preferences, done, editor } = controls(page);
    const end = async () =>
      page
        .locator("article")
        .last()
        .evaluate((node) => node.getBoundingClientRect().bottom);
    for (const changes of [order, order.toReversed()]) {
      const anchor = await end();
      await preferences.click();
      await checkContext(page, rtlDraft);
      await expect(controls(page).timestamps).toBeInViewport({ ratio: 1 });
      if (order.length === 1) {
        await inspect(page);
      }
      for (const id of changes) {
        const toggle = page.locator(`#${id}`);
        await toggle.click();
        const part = page
          .locator("article")
          .last()
          .locator(id === "notes" ? '[lang="zh"]' : "time");
        await expect(part).toBeVisible({ visible: changes !== order });
        await checkContext(page, rtlDraft);
      }
      await (changes === order ? page.keyboard.press("Escape") : done.click());
      await expect(editor).toBeFocused();
      expect(await end()).toBe(anchor);
    }
  });
}

test("keeps the short viewport scrollable when only part of the answer fits", async ({ page }) => {
  await page.setViewportSize({ ...phone, height: 480 });
  await compose(page, "dense", true);
  await controls(page).preferences.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveCSS("overflow-y", "auto");
  await expect(controls(page).timestamps).toBeInViewport({ ratio: 1 });
  expect(await answerCovered(page)).toBe(true);
  for (const target of [page.locator("#notes"), controls(page).done]) {
    await page.keyboard.press("Tab");
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport({ ratio: 1 });
  }
});

async function centre(target: Locator) {
  return target.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
}

for (const viewport of [phone, desktop]) {
  for (const history of histories) {
    test(`restores the draft and reading anchor across the history boundary · ${viewport.width} · ${history}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await compose(page, history);
      const { editor, preferences, timestamps, done } = controls(page);
      const notes = page.getByRole("checkbox", { name: "显示调查记录中的中文地名和注释" });
      for (const dismissal of ["Done", "Escape"]) {
        await editor.evaluate((field: HTMLTextAreaElement) =>
          field.setSelectionRange(4, 13, "backward"),
        );
        await page.keyboard.press("Tab");
        await expect(preferences).toBeFocused();
        const start = await centre(preferences);
        const answer = page.locator("article").last();
        const anchor = await answer.boundingBox();
        await page.keyboard.press("Enter");
        await expect(timestamps).toBeFocused();
        if (viewport === phone) {
          const end = await centre(timestamps);
          expect(
            Number(Math.hypot(start.x - end.x, start.y - end.y).toFixed(2)),
          ).toBeLessThanOrEqual(317.8);
          expect(
            await page.locator("dialog").evaluate((d) => d.getBoundingClientRect().bottom),
          ).toBe(phone.height);
          for (const target of [
            page.locator("#preferences"),
            done,
            ...(await page.locator("dialog label").all()),
          ]) {
            expect(
              await target.evaluate((node) => Math.min(node.clientWidth, node.clientHeight)),
            ).toBeGreaterThanOrEqual(48);
          }
        }
        await expect(timestamps).toHaveAccessibleDescription(
          "Include the local time beside each author.",
        );
        await expect(notes).toHaveAccessibleDescription("Include Chinese notes in the transcript.");
        await page.keyboard.press("Shift+Tab");
        await expect(done).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(timestamps).toBeFocused();
        await page.keyboard.press("Space");
        await checkContext(page, draft);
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
        expect(await answer.boundingBox()).toEqual(anchor);
      }
    });
  }
}

for (const viewport of [phone, desktop]) {
  for (const history of ["short", "dense"] as const) {
    for (const colorScheme of ["light", "dark"] as const) {
      test(`preserves the reading measure and keyboard focus · ${viewport.width} · ${colorScheme} · ${history}`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await compose(page, history);
        const { editor, send } = controls(page);
        await page.keyboard.press("Tab");
        await page.keyboard.press("Shift+Tab");
        await expect(editor).toBeFocused();
        await expect(editor).toHaveCSS("outline-style", "solid");
        await expect(editor).toHaveCSS("outline-width", "2px");
        await checkContext(page, draft);
        await readable(send);
        const thread = page.getByRole("heading", { name: /East pier/ });
        await readable(thread);
        const turns = await reading(
          page,
          await thread.evaluate((node) => node.getBoundingClientRect().bottom),
        );
        const small = viewport === phone;
        const visible = turns.filter((turn) => turn.visible);
        expect(visible.length).toBeGreaterThanOrEqual(history === "short" ? 3 : small ? 8 : 10);
        if (history === "dense") {
          await readable(page.getByText("Unread", { exact: true }));
        }
        expect(visible.slice(-3).map((turn) => turn.lines)).toEqual(small ? [2, 1, 3] : [1, 1, 2]);
        const body = page.locator("article p").last();
        await expect(body).toHaveCSS("font-size", small ? "16px" : "15px");
        await expect(body).toHaveCSS("line-height", "24px");
        await inspect(page);
      });
    }
  }
}

async function finishInPreferences(
  page: Page,
  move: "open" | "dismiss",
  outcome: "Send failed. Choose Retry." | "Sent",
) {
  const { editor, status, timestamps } = controls(page);
  const message = await editor.inputValue();
  const updates = await status.evaluateHandle((node) => {
    const exposed: Array<string | null> = [];
    const observer = new MutationObserver((records) => {
      if (!document.querySelector(":modal")) {
        for (const record of records) {
          exposed.push(record.target.textContent);
        }
      }
    });
    observer.observe(node, { childList: true, characterData: true, subtree: true });
    return () => {
      observer.disconnect();
      return exposed;
    };
  });
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(timestamps).toBeFocused();
  await page.clock.runFor(1199);
  if (move === "dismiss") {
    await page.keyboard.press("Escape");
  }
  await page.clock.runFor(1);
  const sent = outcome === "Sent";
  await expect(page.locator("#send")).toHaveText(sent ? "Send" : "Retry");
  await expect(page.locator("article p").filter({ hasText: message })).toHaveCount(sent ? 1 : 0);
  if (move === "open") {
    await expect(timestamps).toBeFocused();
    await page.keyboard.press("Escape");
  }
  await expect(editor).toBeFocused();
  await expect(status).toHaveText(outcome);
  await expect(status).toMatchAriaSnapshot(`- status: ${outcome}`);
  const observed = await updates.evaluate((finish) => finish());
  await updates.dispose();
  expect(observed).toEqual([outcome]);
}

for (const { viewport, theme } of [
  { viewport: phone, theme: "light" },
  { viewport: desktop, theme: "light" },
  ...[322, 323, 324, 325].flatMap((width) =>
    (["light", "dark"] as const).map((theme) => ({
      viewport: { width, height: phone.height },
      theme,
    })),
  ),
] as const) {
  const actions = ["stay", "back", "open", "dismiss", "normal"] as const;
  for (const move of viewport.width < phone.width ? actions.slice(0, 1) : actions) {
    if (viewport === desktop && move === "normal") {
      continue;
    }
    test(`recovers once without losing the reading position · near end · ${viewport.width} · ${move} · ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: theme });
      const enlarged = viewport !== desktop && move !== "normal";
      const value = enlarged ? rtlDraft : draft;
      await compose(page, "dense", enlarged);
      const { editor, preferences, send, status, timestamps } = controls(page);
      await page.evaluate(() =>
        scrollTo(0, document.documentElement.scrollHeight - innerHeight - 32),
      );
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(timestamps).toBeFocused();
      await page.keyboard.press("Space");
      await page.keyboard.press("Escape");
      await expect(editor).toBeFocused();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      const answer = page.locator("article").last();
      const action = page.locator("#send");
      const origin = await send.boundingBox();
      const position = await answer.boundingBox();
      await page.clock.install();
      await page.clock.pauseAt(new Date(Date.now() + 60000));
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      for (const cue of ["Sending…", "Send failed. Choose Retry."] as const) {
        if (cue !== "Sending…") {
          if (move === "open" || move === "dismiss") {
            await finishInPreferences(page, move, cue);
            await page.keyboard.press("Tab");
            await page.keyboard.press("Tab");
          } else {
            await page.clock.runFor(1200);
          }
        }
        await expect(status).toHaveText(cue);
        await readable(status);
        await readable(editor);
        await readable(action);
        await expect(action).toBeFocused();
        await expect(editor).toHaveValue(value);
        expect(await action.boundingBox()).toEqual(origin);
        expect(await answer.boundingBox()).toEqual(position);
      }
      if (viewport.width < phone.width) {
        const cue = await status.evaluate((node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          const row = node.getBoundingClientRect();
          const rects = [...range.getClientRects()];
          return {
            height: row.height,
            lines: new Set(rects.map((rect) => rect.top)).size,
            contained: rects.every(
              (rect) =>
                rect.width > 0 &&
                rect.left >= row.left &&
                rect.right <= row.right &&
                rect.top >= row.top &&
                rect.bottom <= row.bottom,
            ),
          };
        });
        expect(cue).toEqual({
          height: viewport.width <= 323 ? 64 : 32,
          lines: viewport.width === 322 ? 2 : 1,
          contained: true,
        });
      }
      await expect(action).toHaveAccessibleName("Retry");
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      if (move === "open" || move === "dismiss") {
        await finishInPreferences(page, move, "Sent");
      } else {
        if (move === "back") {
          await page.keyboard.press("Shift+Tab");
        }
        await page.clock.runFor(1200);
      }
      await page.clock.resume();
      const focus = move === "back" ? preferences : editor;
      await expect(focus).toBeFocused();
      await expect(focus).toBeInViewport({ ratio: 1 });
      await expect(status).toHaveText("Sent");
      await readable(status);
      await expect(editor).toHaveValue("");
      await expect(send).toBeDisabled();
      await expect(page.locator("article p").last()).toHaveJSProperty("textContent", value);
      await expect(page.getByText(value)).toHaveCount(1);
    });
  }
}

for (const viewport of [phone, desktop]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`keeps thread identity and reply actions clear without decorative effects · ${viewport.width} · ${colorScheme}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await compose(page, "dense");
      await page.addStyleTag({
        content: "body { filter:grayscale(1) } dialog::backdrop { background:transparent }",
      });
      const { editor, preferences, send, timestamps } = controls(page);
      await expect(page.locator("#pier")).toHaveAttribute("aria-current", "true");
      await readable(page.getByRole("heading", { name: "East pier 东码头" }));
      await expect(
        page.getByRole("region", { name: "Composer" }).getByRole("textbox", { name: "Reply" }),
      ).toHaveValue(draft);
      const self = page.locator("article").filter({ hasText: "Check the new timetable" });
      await expect(self.locator("h3")).toHaveCSS("justify-content", "end");
      await expect(page.locator("article h3").last()).toHaveCSS("justify-content", "start");
      await expect(editor).toBeFocused();
      await checkContext(page, draft);
      for (const target of [preferences, send]) {
        await page.keyboard.press("Tab");
        await expect(target).toBeFocused();
        await expect(target).toHaveCSS("outline-style", "solid");
        await readable(target);
      }
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Space");
      await expect(timestamps).toBeFocused();
      await checkContext(page, draft);
      await inspect(page);
    });
  }
}

for (const viewport of [phone, desktop]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`keeps grouped authors and message metadata unambiguous · ${viewport.width} · ${colorScheme}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme });
      await openStudy(page, "pair", "group");
      await controls(page).unread.click();
      const deck = page.getByRole("article", { name: "Lin Wei · Deck" });
      await expect(deck).toHaveCount(3);
      await expect(deck.nth(1).getByRole("heading")).toHaveCount(0);
      await expect(page.getByRole("article", { name: "Lin Wei · Dispatch" })).toHaveCount(1);
      await expect(page.getByRole("article", { name: "Tide watch · Bot" })).toContainText(
        "High water",
      );
      await expect(page.getByRole("blockquote")).toContainText("Lin Wei · Dispatch");
      const failure = page.getByRole("article", { name: "You" });
      await expect(failure).toContainText("Not sent");
      await inspect(page);
      const last = failure.locator("p");
      const limit = await last.evaluate((p) => {
        p.style.width = "max-content";
        const width = Math.ceil(p.getBoundingClientRect().width);
        p.style.removeProperty("width");
        return width;
      });
      for (const offset of [-1, 0, 1]) {
        await last.evaluate((p, width) => {
          p.style.width = `${width}px`;
        }, limit + offset);
        const placement = await page.locator("article p").evaluateAll((messages) =>
          messages.map((message) => {
            const meta = message.querySelector("small");
            if (!meta) {
              throw new Error("Missing message time");
            }
            const box = meta.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(message);
            range.setEndBefore(meta);
            const lines = [...range.getClientRects()].filter((r) => r.width);
            return {
              overlap: lines.some(
                (r) =>
                  r.left < box.right &&
                  r.right > box.left &&
                  r.bottom > box.top &&
                  r.top < box.bottom,
              ),
              wrap: box.top >= range.getBoundingClientRect().bottom,
            };
          }),
        );
        expect(placement.some((result) => result.overlap)).toBe(false);
        expect(placement.at(-1)?.wrap).toBe(offset < 0);
        await readable(last);
      }
      await controls(page).preferences.click();
      await controls(page).timestamps.click();
      await controls(page).done.click();
      await expect(page.locator("article time:visible")).toHaveCount(0);
      await expect(failure.getByText("Not sent")).toBeVisible();
    });
  }
}

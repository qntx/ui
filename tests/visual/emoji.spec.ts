import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { PNG } from "pngjs";

const SIZE = 16;

function writeBits(bits: number[], value: number, width: number): void {
  let rem = value;
  for (let i = 0; i < width; i += 1) {
    bits.push(rem % 2);
    rem = Math.floor(rem / 2);
  }
}

function packBits(bits: ReadonlyArray<number>): Buffer {
  const bytes = Buffer.alloc(Math.ceil(bits.length / 8));
  for (let i = 0; i < bits.length; i += 1) {
    if (bits[i] === 1) {
      const byteIndex = Math.floor(i / 8);
      bytes[byteIndex] = (bytes[byteIndex] ?? 0) + 2 ** (i % 8);
    }
  }
  return bytes;
}

function encodeSolidVp8l(r: number, g: number, b: number, a = 255): Buffer {
  const bits: number[] = [];
  // width-1 (14b), height-1 (14b), alpha_is_used (1b), version (3b)
  writeBits(bits, SIZE - 1, 14);
  writeBits(bits, SIZE - 1, 14);
  writeBits(bits, a < 255 ? 1 : 0, 1);
  writeBits(bits, 0, 3);
  // transform present (0), color cache present (0), meta huffman present (0)
  writeBits(bits, 0, 1);
  writeBits(bits, 0, 1);
  writeBits(bits, 0, 1);
  // Five simple 1-symbol Huffman codes: Green, Red, Blue, Alpha, Distance.
  for (const symbol of [g, r, b, a, 0]) {
    writeBits(bits, 1, 1); // simple code
    writeBits(bits, 0, 1); // 1 symbol (num_symbols - 1)
    writeBits(bits, 1, 1); // 8-bit symbol
    writeBits(bits, symbol, 8);
  }
  return Buffer.concat([Buffer.from([0x2f]), packBits(bits)]);
}

function chunk(fourcc: string, payload: Buffer): Buffer {
  const header = Buffer.alloc(8);
  header.write(fourcc, 0, "ascii");
  header.writeUInt32LE(payload.length, 4);
  const pad = payload.length % 2 === 1 ? Buffer.from([0]) : Buffer.alloc(0);
  return Buffer.concat([header, payload, pad]);
}

function riffWebp(chunks: ReadonlyArray<Buffer>): Buffer {
  const body = Buffer.concat([Buffer.from("WEBP", "ascii"), ...chunks]);
  const header = Buffer.alloc(8);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

function buildStaticWebp(r: number, g: number, b: number): Buffer {
  return riffWebp([chunk("VP8L", encodeSolidVp8l(r, g, b))]);
}

function writeUInt24LE(buf: Buffer, value: number, offset: number): void {
  buf[offset] = value % 256;
  buf[offset + 1] = Math.floor(value / 256) % 256;
  buf[offset + 2] = Math.floor(value / 65_536) % 256;
}

function buildAnmf(vp8l: Buffer, durationMs: number): Buffer {
  const frameHeader = Buffer.alloc(16);
  writeUInt24LE(frameHeader, 0, 0); // x / 2
  writeUInt24LE(frameHeader, 0, 3); // y / 2
  writeUInt24LE(frameHeader, SIZE - 1, 6);
  writeUInt24LE(frameHeader, SIZE - 1, 9);
  writeUInt24LE(frameHeader, durationMs, 12);
  frameHeader[15] = 0x02; // dispose to background, no blending
  return chunk("ANMF", Buffer.concat([frameHeader, chunk("VP8L", vp8l)]));
}

function buildAnimatedRedBlueWebp(redMs = 800, blueMs = 1552): Buffer {
  const vp8x = Buffer.alloc(10);
  vp8x.writeUInt32LE(0x02, 0); // animation flag
  writeUInt24LE(vp8x, SIZE - 1, 4);
  writeUInt24LE(vp8x, SIZE - 1, 7);

  const anim = Buffer.alloc(6);
  anim.writeUInt32LE(0, 0); // background color
  anim.writeUInt16LE(0, 4); // infinite loop

  const red = buildAnmf(encodeSolidVp8l(255, 0, 0), redMs);
  const blue = buildAnmf(encodeSolidVp8l(0, 0, 255), blueMs);
  return riffWebp([chunk("VP8X", vp8x), chunk("ANIM", anim), red, blue]);
}

async function sampleCenterRgb(
  locator: Locator,
): Promise<{ readonly r: number; readonly g: number; readonly b: number }> {
  const shot = await locator.screenshot({ animations: "allow" });
  const png = PNG.sync.read(shot);
  const x = Math.floor(png.width / 2);
  const y = Math.floor(png.height / 2);
  const idx = (y * png.width + x) * 4;
  return { r: png.data[idx] ?? 0, g: png.data[idx + 1] ?? 0, b: png.data[idx + 2] ?? 0 };
}

async function createRowSampler(
  page: Page,
  row: Locator,
  first: Locator,
  second: Locator,
): Promise<() => Promise<{ readonly first: string; readonly second: string }>> {
  const [rowBox, firstBox, secondBox] = await Promise.all([
    row.boundingBox(),
    first.boundingBox(),
    second.boundingBox(),
  ]);
  if (rowBox === null || firstBox === null || secondBox === null) {
    throw new Error("missing bounding box for sibling pixel sample");
  }
  const offset = (box: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  }) => ({
    x: Math.max(0, Math.floor(box.x - rowBox.x + box.width / 2)),
    y: Math.max(0, Math.floor(box.y - rowBox.y + box.height / 2)),
  });
  const firstPt = offset(firstBox);
  const secondPt = offset(secondBox);
  return async () => {
    const shot = await page.screenshot({ clip: rowBox, animations: "allow" });
    const png = PNG.sync.read(shot);
    const readAt = (pt: { readonly x: number; readonly y: number }): string => {
      const cx = Math.min(png.width - 1, pt.x);
      const cy = Math.min(png.height - 1, pt.y);
      const idx = (cy * png.width + cx) * 4;
      return colorName({
        r: png.data[idx] ?? 0,
        g: png.data[idx + 1] ?? 0,
        b: png.data[idx + 2] ?? 0,
      });
    };
    return { first: readAt(firstPt), second: readAt(secondPt) };
  };
}

const isRed = (p: { r: number; g: number; b: number }): boolean =>
  p.r > 180 && p.g < 75 && p.b < 75;
const isBlue = (p: { r: number; g: number; b: number }): boolean =>
  p.b > 180 && p.r < 75 && p.g < 75;
const isGreen = (p: { r: number; g: number; b: number }): boolean =>
  p.g > 180 && p.r < 75 && p.b < 75;

function colorName(p: { readonly r: number; readonly g: number; readonly b: number }): string {
  if (isRed(p)) {
    return "red";
  }
  if (isBlue(p)) {
    return "blue";
  }
  if (isGreen(p)) {
    return "green";
  }
  return `rgb(${p.r},${p.g},${p.b})`;
}

const STILL_GREEN = buildStaticWebp(0, 255, 0);
const ANIM_RED_BLUE = buildAnimatedRedBlueWebp(800, 1552);

async function setHarnessWidth(page: Page, width: number): Promise<void> {
  await page.evaluate(async (w) => {
    (globalThis as { __setEmojiHarnessWidth?: (next: number) => void }).__setEmojiHarnessWidth?.(w);
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resolve();
        });
      });
    });
  }, width);
}

test.describe("Emoji browser regressions", () => {
  test("Emoji picker measured coordinates align first visible cell after extended and wrapping headers", async ({
    page,
  }) => {
    for (const query of ["case=packs-before-smileys", "case=packs-before-smileys&wrap=1"]) {
      await page.setViewportSize({ width: 520, height: 800 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/__test/emoji?${query}`);
      const smileysTab = page.getByRole("tab", { name: "Smileys" });
      await expect(smileysTab).toBeVisible({ timeout: 30_000 });
      await smileysTab.click();

      const smileysSection = page.getByTestId("emoji-picker-section-smileys");
      await expect(smileysSection.locator("td").first()).toBeVisible();

      const layout = await page.evaluate(() => {
        const gridEl = document.querySelector('[data-testid="emoji-picker-grid"]')!;
        const sectionEl = document.querySelector('[data-testid="emoji-picker-section-smileys"]')!;
        const tableEl = sectionEl.querySelector("table")!;
        const headerEl = sectionEl.firstElementChild!;
        const firstCell = sectionEl.querySelector("td")!;
        const topSpacer =
          tableEl.previousElementSibling instanceof HTMLElement &&
          tableEl.previousElementSibling.getAttribute("aria-hidden") === "true"
            ? Number(tableEl.previousElementSibling.style.height.replace("px", ""))
            : 0;
        const gridRect = gridEl.getBoundingClientRect();
        const headerRect = headerEl.getBoundingClientRect();
        const firstRect = firstCell.getBoundingClientRect();
        return {
          firstLabel: firstCell.getAttribute("aria-label") ?? "",
          topSpacer,
          gapBelowHeader: firstRect.top - headerRect.bottom,
          cellTopInsideGrid: firstRect.top - gridRect.top,
        };
      });

      expect(layout.firstLabel).toMatch(/grinning face/i);
      expect(layout.topSpacer).toBe(0);
      expect(layout.gapBelowHeader).toBeLessThanOrEqual(8);
      expect(layout.cellTopInsideGrid).toBeGreaterThanOrEqual(0);
    }
  });

  test("Emoji picker preserves keyboard focus across scrolled media grid resizes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 720, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/__test/emoji?case=media-resize&width=320");
    const grid = page.getByTestId("emoji-picker-grid");
    await expect(grid).toBeVisible({ timeout: 30_000 });

    await page.evaluate(() => {
      const el = document.querySelector('[data-testid="emoji-picker-grid"]')!;
      el.scrollTop = 2000;
    });
    await expect(page.getByRole("gridcell", { name: "item-25" })).toBeVisible();
    await page.getByRole("gridcell", { name: "item-25" }).focus();
    expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe(
      "item-25",
    );

    // Narrow -> wide several viewports down.
    await setHarnessWidth(page, 600);
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const active = document.activeElement;
          const row = active?.closest("tr");
          return {
            label: active?.getAttribute("aria-label") ?? "",
            cellsInRow: row?.querySelectorAll("td").length ?? 0,
          };
        }),
      )
      .toEqual({ label: "item-25", cellsInRow: 2 });
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(async () => page.evaluate(() => document.activeElement?.getAttribute("aria-label")))
      .toBe("item-26");

    // Wide -> narrow back down while focused on item-26.
    await setHarnessWidth(page, 320);
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const active = document.activeElement;
          const row = active?.closest("tr");
          return {
            label: active?.getAttribute("aria-label") ?? "",
            cellsInRow: row?.querySelectorAll("td").length ?? 0,
          };
        }),
      )
      .toEqual({ label: "item-26", cellsInRow: 1 });
    await page.keyboard.press("ArrowDown");
    await expect
      .poll(async () => page.evaluate(() => document.activeElement?.getAttribute("aria-label")))
      .toBe("item-27");

    // External search focus is never stolen by resizes.
    const search = page.getByRole("searchbox", { name: "Search emoji" });
    await search.focus();
    await setHarnessWidth(page, 600);
    await setHarnessWidth(page, 320);
    await expect(search).toBeFocused();
  });

  test("Emoji picker preserves focus on round-trip media resize without moving off second column", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 720, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/__test/emoji?case=media-resize&width=320");
    const grid = page.getByTestId("emoji-picker-grid");
    await expect(grid).toBeVisible({ timeout: 30_000 });

    await page.evaluate(() => {
      const el = document.querySelector('[data-testid="emoji-picker-grid"]')!;
      el.scrollTop = 2000;
    });
    await expect(page.getByRole("gridcell", { name: "item-25" })).toBeVisible();
    await page.getByRole("gridcell", { name: "item-25" }).focus();

    await setHarnessWidth(page, 600);
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const active = document.activeElement;
          const row = active?.closest("tr");
          return {
            label: active?.getAttribute("aria-label") ?? "",
            cellsInRow: row?.querySelectorAll("td").length ?? 0,
          };
        }),
      )
      .toEqual({ label: "item-25", cellsInRow: 2 });

    await page.waitForTimeout(200);
    await setHarnessWidth(page, 320);
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const active = document.activeElement;
          const row = active?.closest("tr");
          const el = document.querySelector('[data-testid="emoji-picker-grid"]')!;
          return {
            label: active?.getAttribute("aria-label") ?? "",
            cellsInRow: row?.querySelectorAll("td").length ?? 0,
            scrollTop: Math.round(el.scrollTop),
          };
        }),
      )
      .toMatchObject({ label: "item-25", cellsInRow: 1 });

    const scrollTopAfterNarrow = await page.evaluate(
      () => document.querySelector('[data-testid="emoji-picker-grid"]')!.scrollTop,
    );
    expect(scrollTopAfterNarrow).toBeGreaterThan(1500);

    await page.keyboard.press("ArrowDown");
    await expect
      .poll(async () => page.evaluate(() => document.activeElement?.getAttribute("aria-label")))
      .toBe("item-26");
  });

  test("Emoji picker preserves bottom scroll position when pagination appends items", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 720, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/__test/emoji?case=media-resize&width=320");
    const grid = page.getByTestId("emoji-picker-grid");
    await expect(grid).toBeVisible({ timeout: 30_000 });

    await page.getByRole("gridcell", { name: "item-0" }).focus();
    await page.evaluate(() => {
      const el = document.querySelector('[data-testid="emoji-picker-grid"]')!;
      el.scrollTop = el.scrollHeight;
    });
    await expect(page.getByRole("gridcell", { name: "item-0" })).toHaveCount(0);
    await expect(page.getByRole("gridcell", { name: "item-89" })).toBeVisible();

    const scrollTopBefore = await page.evaluate(
      () => document.querySelector('[data-testid="emoji-picker-grid"]')!.scrollTop,
    );
    expect(scrollTopBefore).toBeGreaterThan(6000);

    await page.evaluate(async () => {
      (
        globalThis as { __appendEmojiHarnessItems?: (count: number) => void }
      ).__appendEmojiHarnessItems?.(10);
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve();
          });
        });
      });
    });
    await page.waitForTimeout(150);

    const after = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="emoji-picker-grid"]')!;
      return {
        scrollTop: el.scrollTop,
        item0Count: el.querySelectorAll('td[aria-label="item-0"]').length,
        visibleLabels: [...el.querySelectorAll("td")].map((td) => td.getAttribute("aria-label")),
      };
    });
    expect(Math.abs(after.scrollTop - scrollTopBefore)).toBeLessThanOrEqual(20);
    expect(after.item0Count).toBe(0);
    for (const label of ["item-86", "item-87", "item-88", "item-89"]) {
      expect(after.visibleLabels).toContain(label);
    }
  });

  test("Emoji picker handles constructor section key without collapsing scrollHeight", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 720, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/__test/emoji?case=media-resize&width=320&sectionKey=constructor");
    const grid = page.getByTestId("emoji-picker-grid");
    await expect(grid).toBeVisible({ timeout: 30_000 });
    const firstCell = page.getByRole("gridcell", { name: "item-0" });
    await expect(firstCell).toBeVisible();

    const scrollHeight = await page.evaluate(
      () => document.querySelector('[data-testid="emoji-picker-grid"]')!.scrollHeight,
    );
    expect(scrollHeight).toBeGreaterThan(5000);

    await firstCell.focus();
    await page.keyboard.press("End");
    await expect
      .poll(async () => page.evaluate(() => document.activeElement?.getAttribute("aria-label")))
      .toBe("item-89");
  });

  test("Emoji mid-play WebP replay restarts painted pixels at frame zero", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 320 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.route("**/__test/emoji/still.webp", async (route) =>
      route.fulfill({ contentType: "image/webp", body: STILL_GREEN }),
    );
    await page.route("**/__test/emoji/anim.webp", async (route) =>
      route.fulfill({ contentType: "image/webp", body: ANIM_RED_BLUE }),
    );
    await page.goto("/__test/emoji?case=webp-replay");
    const target = page.getByTestId("replay-webp");
    await expect(target).toBeVisible({ timeout: 30_000 });
    // Warm both the screenshot pipeline and WebKit's CachedImage before asserting frame timing.
    await sampleCenterRgb(target);
    await expect(target).toHaveAttribute("data-still", "true", { timeout: 6000 });
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [50],
        timeout: 2000,
      })
      .toBe("green");

    // Start a warm play: confirm frame 0 (red), then wait for frame 1 (blue).
    await target.click();
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [50],
        timeout: 2000,
      })
      .toBe("red");
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [50],
        timeout: 3000,
      })
      .toBe("blue");

    // Click during blue phase and prove rendered pixels restart at red (frame 0).
    await target.click();
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [50],
        timeout: 1500,
      })
      .toBe("red");

    // Rapid clicks still restart cleanly and expire to green still.
    for (let i = 0; i < 5; i += 1) {
      await target.click();
    }
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [50],
        timeout: 1500,
      })
      .toBe("red");
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [50],
        timeout: 6000,
      })
      .toBe("green");
    await expect(target).toHaveAttribute("data-still", "true");
  });

  test("Emoji two-sibling replay restarts clicked copy independently with HTTP cache reuse", async ({
    page,
  }, testInfo) => {
    let animHits = 0;
    const server = createServer((req, res) => {
      res.setHeader("access-control-allow-origin", "*");
      res.setHeader("cache-control", "public, max-age=3600, immutable");
      res.setHeader("content-type", "image/webp");
      if (req.url === "/still.webp") {
        res.end(STILL_GREEN);
        return;
      }
      if (req.url === "/anim.webp") {
        animHits += 1;
        res.end(ANIM_RED_BLUE);
        return;
      }
      res.statusCode = 404;
      res.end();
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        resolve();
      });
    });

    try {
      const { port } = server.address() as AddressInfo;
      const base = `http://127.0.0.1:${port}`;
      const stillUrl = encodeURIComponent(`${base}/still.webp`);
      const animUrl = encodeURIComponent(`${base}/anim.webp`);

      await page.setViewportSize({ width: 320, height: 320 });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(`/__test/emoji?case=webp-siblings&stillUrl=${stillUrl}&animUrl=${animUrl}`);

      const row = page.getByTestId("sibling-row");
      const first = page.getByTestId("sibling-1");
      const second = page.getByTestId("sibling-2");
      await expect(first).toBeVisible({ timeout: 30_000 });
      await expect(second).toBeVisible();

      const sampleColors = await createRowSampler(page, row, first, second);

      // Warm screenshot pipeline and wait until both siblings enter their blue phase.
      await sampleColors();
      await expect
        .poll(sampleColors, { intervals: [40], timeout: 3000 })
        .toEqual({ first: "blue", second: "blue" });

      // Click sibling 1 during blue and confirm sibling 1 paints red while sibling 2 stays blue.
      await first.click();
      await expect
        .poll(sampleColors, { intervals: [40], timeout: 1200 })
        .toEqual({ first: "red", second: "blue" });

      const hitsAfterFirstReplay = animHits;
      if (testInfo.project.name === "emoji-chromium") {
        expect(hitsAfterFirstReplay).toBe(1);
      } else {
        // Playwright WebKit ephemeral contexts do not share disk HTTP cache between <img> and fetch.
        expect(hitsAfterFirstReplay).toBeLessThanOrEqual(2);
      }

      // Sibling 1 expires cleanly back to green still.
      await expect(first).toHaveAttribute("data-still", "true", { timeout: 4000 });
      await expect
        .poll(async () => colorName(await sampleCenterRgb(first)), {
          intervals: [50],
          timeout: 2000,
        })
        .toBe("green");

      // Second replay after expiry hits in-memory Blob cache with zero additional HTTP requests.
      await first.click();
      await expect
        .poll(async () => colorName(await sampleCenterRgb(first)), {
          intervals: [40],
          timeout: 1200,
        })
        .toBe("red");
      expect(animHits).toBe(hitsAfterFirstReplay);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    }
  });

  test("Emoji two-sibling data URL replay restarts clicked copy independently", async ({
    page,
  }) => {
    const stillData = encodeURIComponent(
      `data:image/webp;base64,${STILL_GREEN.toString("base64")}`,
    );
    const animData = encodeURIComponent(
      `data:image/webp;base64,${ANIM_RED_BLUE.toString("base64")}`,
    );

    await page.setViewportSize({ width: 320, height: 320 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(`/__test/emoji?case=webp-siblings&stillUrl=${stillData}&animUrl=${animData}`);

    const row = page.getByTestId("sibling-row");
    const first = page.getByTestId("sibling-1");
    const second = page.getByTestId("sibling-2");
    await expect(first).toBeVisible({ timeout: 30_000 });
    await expect(second).toBeVisible();

    const sampleColors = await createRowSampler(page, row, first, second);

    await sampleColors();
    await expect
      .poll(sampleColors, { intervals: [40], timeout: 3000 })
      .toEqual({ first: "blue", second: "blue" });

    await first.click();
    await expect
      .poll(sampleColors, { intervals: [40], timeout: 1200 })
      .toEqual({ first: "red", second: "blue" });

    await expect(first).toHaveAttribute("data-still", "true", { timeout: 4000 });
    await expect
      .poll(async () => colorName(await sampleCenterRgb(first)), {
        intervals: [50],
        timeout: 2000,
      })
      .toBe("green");
  });

  test("Emoji picker End key triggers onEndReached at most once under font scaling", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 520, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/__test/emoji?case=scaled-end");
    const firstCell = page.getByTestId("emoji-picker-grid").locator("td").first();
    await expect(firstCell).toBeVisible({ timeout: 30_000 });
    await firstCell.focus();
    await page.keyboard.press("End");
    await page.waitForTimeout(400);
    expect(await page.getByTestId("end-reached-count").textContent()).toBe("1");
  });

  test("Emoji picker adapts columns under narrow font scaling without clipping final cell", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 520, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/__test/emoji?case=scaled-end&width=320");
    const firstCell = page.getByTestId("emoji-picker-grid").locator("td").first();
    await expect(firstCell).toBeVisible({ timeout: 30_000 });

    const bounds = await page.evaluate(() => {
      const gridEl = document.querySelector('[data-testid="emoji-picker-grid"]')!;
      const gridRect = gridEl.getBoundingClientRect();
      const firstRow = gridEl.querySelector("tr")!;
      const cells = [...firstRow.querySelectorAll("td")];
      const maxCellRight = Math.max(...cells.map((c) => c.getBoundingClientRect().right));
      const imgs = [...firstRow.querySelectorAll("img")];
      const maxImgRight =
        imgs.length > 0 ? Math.max(...imgs.map((img) => img.getBoundingClientRect().right)) : 0;
      return {
        gridRight: gridRect.right,
        cellsInFirstRow: cells.length,
        maxCellRight,
        maxImgRight,
      };
    });

    expect(bounds.cellsInFirstRow).toBeLessThan(8);
    expect(bounds.maxCellRight).toBeLessThanOrEqual(bounds.gridRight + 0.5);
    expect(bounds.maxImgRight).toBeLessThanOrEqual(bounds.gridRight + 0.5);

    await firstCell.focus();
    await page.keyboard.press("End");
    await page.waitForTimeout(400);
    expect(await page.getByTestId("end-reached-count").textContent()).toBe("1");
  });

  test("Emoji animated playback starts duration clock after slow asset load", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 320 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    let releaseAnim: (() => void) | undefined;
    const animGate = new Promise<void>((resolve) => {
      releaseAnim = resolve;
    });
    await page.route("**/__test/emoji/still.webp", async (route) =>
      route.fulfill({ contentType: "image/webp", body: STILL_GREEN }),
    );
    await page.route("**/__test/emoji/anim.webp", async (route) => {
      await animGate;
      await route.fulfill({ contentType: "image/webp", body: ANIM_RED_BLUE });
    });

    await page.goto("/__test/emoji?case=webp-replay&glyph=heart");
    const target = page.getByTestId("replay-webp");
    await expect(target).toBeVisible({ timeout: 30_000 });

    // Hold longer than heart's 546 ms duration before delivering animated bytes.
    await page.waitForTimeout(950);
    await expect(target).toHaveAttribute("data-animated", "true");
    const pendingState = await page.evaluate(() => {
      const container = document.querySelector<HTMLElement>('[data-testid="replay-webp"]')!;
      const img = container.querySelector("img")!;
      const probe: {
        loadedAt?: number;
        expiredAt?: number;
        loadedPixel?: { readonly r: number; readonly g: number; readonly b: number };
      } = {};
      (globalThis as { __slowLoadProbe?: typeof probe }).__slowLoadProbe = probe;
      container.addEventListener(
        "load",
        (event) => {
          const loadedImg = event.target;
          if (
            loadedImg instanceof HTMLImageElement &&
            loadedImg.getAttribute("src") === "/__test/emoji/anim.webp"
          ) {
            probe.loadedAt = performance.now();
            const canvas = document.createElement("canvas");
            canvas.width = 16;
            canvas.height = 16;
            const ctx = canvas.getContext("2d");
            if (ctx !== null) {
              ctx.drawImage(loadedImg, 0, 0, 16, 16);
              const px = ctx.getImageData(8, 8, 1, 1).data;
              probe.loadedPixel = { r: px[0] ?? 0, g: px[1] ?? 0, b: px[2] ?? 0 };
            }
          }
        },
        true,
      );
      const observer = new MutationObserver(() => {
        if (container.dataset["still"] === "true" && probe.expiredAt === undefined) {
          probe.expiredAt = performance.now();
          observer.disconnect();
        }
      });
      observer.observe(container, { attributes: true, attributeFilter: ["data-still"] });
      return { src: img.getAttribute("src"), naturalWidth: img.naturalWidth };
    });
    expect(pendingState).toEqual({ src: "/__test/emoji/anim.webp", naturalWidth: 0 });
    releaseAnim?.();

    // Wait for expiry, then prove animated frame 0 decoded red and ran for >= 450 ms post-load.
    await expect(target).toHaveAttribute("data-still", "true", { timeout: 3000 });
    const result = await page.evaluate(() => {
      const probe = (
        globalThis as {
          __slowLoadProbe?: {
            loadedAt?: number;
            expiredAt?: number;
            loadedPixel?: { readonly r: number; readonly g: number; readonly b: number };
          };
        }
      ).__slowLoadProbe;
      return {
        loadedPixel: probe?.loadedPixel,
        elapsedMs:
          probe?.loadedAt !== undefined && probe.expiredAt !== undefined
            ? probe.expiredAt - probe.loadedAt
            : -1,
      };
    });
    expect(result.loadedPixel).toBeDefined();
    expect(colorName(result.loadedPixel!)).toBe("red");
    expect(result.elapsedMs).toBeGreaterThanOrEqual(450);

    // Final settled visual is the green still image.
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [50],
        timeout: 3000,
      })
      .toBe("green");
  });

  test("Emoji stalled no-store replay fetch aborts on timeout and retries cleanly", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    let stallNext = false;
    const stalled: Array<{
      readonly url: string;
      aborted: boolean;
      end: (buf: Buffer) => void;
    }> = [];
    let animHits = 0;

    const server = createServer((req, res) => {
      res.setHeader("access-control-allow-origin", "*");
      res.setHeader("cache-control", "no-store");
      res.setHeader("content-type", "image/webp");
      if (req.url === "/still.webp") {
        res.end(STILL_GREEN);
        return;
      }
      if (req.url === "/anim.webp") {
        animHits += 1;
        if (stallNext) {
          const entry = {
            url: req.url,
            aborted: false,
            end: (buf: Buffer) => {
              if (!res.writableEnded) {
                res.end(buf);
              }
            },
          };
          stalled.push(entry);
          res.on("close", () => {
            if (!res.writableEnded) {
              entry.aborted = true;
            }
          });
          return;
        }
        res.end(ANIM_RED_BLUE);
        return;
      }
      res.statusCode = 404;
      res.end();
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        resolve();
      });
    });

    try {
      const { port } = server.address() as AddressInfo;
      const base = `http://127.0.0.1:${port}`;
      const stillUrl = encodeURIComponent(`${base}/still.webp`);
      const animUrl = encodeURIComponent(`${base}/anim.webp`);

      await page.setViewportSize({ width: 320, height: 320 });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(`/__test/emoji?case=webp-replay&stillUrl=${stillUrl}&animUrl=${animUrl}`);

      const target = page.getByTestId("replay-webp");
      await expect(target).toBeVisible({ timeout: 30_000 });
      await expect(target).toHaveAttribute("data-animated", "true", { timeout: 5000 });
      await expect(target).toHaveAttribute("data-still", "true", { timeout: 5000 });
      await expect
        .poll(async () => colorName(await sampleCenterRgb(target)), {
          intervals: [50],
          timeout: 2000,
        })
        .toBe("green");

      stallNext = true;
      await target.click();
      await expect(target).toHaveAttribute("data-animated", "true", { timeout: 3000 });
      await expect.poll(() => stalled.length, { intervals: [50], timeout: 3000 }).toBe(1);

      // Timeout (8 s) must abort the stalled fetch and release the slot cleanly.
      await expect(target).toHaveAttribute("data-still", "true", { timeout: 12_000 });
      await expect
        .poll(() => stalled[0]?.aborted ?? false, { intervals: [50], timeout: 3000 })
        .toBe(true);

      // Next click issues a fresh request and plays normally when the server responds.
      const hitsBeforeRetry = animHits;
      stallNext = false;
      await target.click();
      await expect
        .poll(() => animHits, { intervals: [50], timeout: 3000 })
        .toBeGreaterThan(hitsBeforeRetry);
      await expect
        .poll(async () => colorName(await sampleCenterRgb(target)), {
          intervals: [40],
          timeout: 2000,
        })
        .toBe("red");
      await expect(target).toHaveAttribute("data-still", "true", { timeout: 5000 });
      await expect
        .poll(async () => colorName(await sampleCenterRgb(target)), {
          intervals: [50],
          timeout: 2000,
        })
        .toBe("green");
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    }
  });

  test("Emoji stalled no-store replay aborts on unmount and coordinates shared siblings", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    let stallNext = false;
    const stalled: Array<{
      readonly url: string;
      aborted: boolean;
      end: (buf: Buffer) => void;
    }> = [];

    const server = createServer((req, res) => {
      res.setHeader("access-control-allow-origin", "*");
      res.setHeader("cache-control", "no-store");
      res.setHeader("content-type", "image/webp");
      if (req.url === "/still.webp") {
        res.end(STILL_GREEN);
        return;
      }
      if (req.url?.startsWith("/anim-")) {
        if (stallNext) {
          const entry = {
            url: req.url,
            aborted: false,
            end: (buf: Buffer) => {
              if (!res.writableEnded) {
                res.end(buf);
              }
            },
          };
          stalled.push(entry);
          res.on("close", () => {
            if (!res.writableEnded) {
              entry.aborted = true;
            }
          });
          return;
        }
        res.end(ANIM_RED_BLUE);
        return;
      }
      res.statusCode = 404;
      res.end();
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        resolve();
      });
    });

    try {
      const { port } = server.address() as AddressInfo;
      const base = `http://127.0.0.1:${port}`;
      const stillUrl = encodeURIComponent(`${base}/still.webp`);

      await page.setViewportSize({ width: 320, height: 320 });
      await page.emulateMedia({ reducedMotion: "no-preference" });

      // 1) Unmount aborts pending replay fetch.
      const singleUrl = encodeURIComponent(`${base}/anim-unmount.webp`);
      await page.goto(`/__test/emoji?case=webp-replay&stillUrl=${stillUrl}&animUrl=${singleUrl}`);
      const target = page.getByTestId("replay-webp");
      await expect(target).toHaveAttribute("data-animated", "true", { timeout: 30_000 });
      await expect(target).toHaveAttribute("data-still", "true", { timeout: 5000 });
      stallNext = true;
      await target.click();
      await expect(target).toHaveAttribute("data-animated", "true", { timeout: 3000 });
      await expect.poll(() => stalled.length, { intervals: [50], timeout: 3000 }).toBe(1);
      await page.evaluate(() => {
        (globalThis as { __unmountEmojiHarness?: () => void }).__unmountEmojiHarness?.();
      });
      await expect(target).toHaveCount(0);
      await expect
        .poll(() => stalled[0]?.aborted ?? false, { intervals: [50], timeout: 3000 })
        .toBe(true);

      // 2) Shared siblings Part A: leaving first sibling keeps request alive for second.
      stallNext = false;
      const sharedAUrl = encodeURIComponent(`${base}/anim-shared-a.webp`);
      await page.goto(
        `/__test/emoji?case=webp-siblings&stillUrl=${stillUrl}&animUrl=${sharedAUrl}`,
      );
      const firstA = page.getByTestId("sibling-1");
      const secondA = page.getByTestId("sibling-2");
      await expect(firstA).toHaveAttribute("data-animated", "true", { timeout: 30_000 });
      await expect(secondA).toHaveAttribute("data-animated", "true", { timeout: 5000 });
      await expect(firstA).toHaveAttribute("data-still", "true", { timeout: 5000 });
      await expect(secondA).toHaveAttribute("data-still", "true", { timeout: 5000 });
      stallNext = true;
      await firstA.click();
      await secondA.click();
      await expect(firstA).toHaveAttribute("data-animated", "true", { timeout: 3000 });
      await expect(secondA).toHaveAttribute("data-animated", "true", { timeout: 3000 });
      await expect.poll(() => stalled.length, { intervals: [50], timeout: 3000 }).toBe(2);
      await page.waitForTimeout(150);
      expect(stalled.length).toBe(2);

      await page.evaluate(() => {
        (globalThis as { __unmountFirstSibling?: () => void }).__unmountFirstSibling?.();
      });
      await expect(firstA).toHaveCount(0);
      await page.waitForTimeout(250);
      expect(stalled[1]?.aborted).toBe(false);

      stalled[1]?.end(ANIM_RED_BLUE);
      await expect
        .poll(async () => colorName(await sampleCenterRgb(secondA)), {
          intervals: [40],
          timeout: 2000,
        })
        .toBe("red");
      await expect(secondA).toHaveAttribute("data-still", "true", { timeout: 5000 });

      // 3) Shared siblings Part B: removing last sibling aborts the shared request.
      stallNext = false;
      const sharedBUrl = encodeURIComponent(`${base}/anim-shared-b.webp`);
      await page.goto(
        `/__test/emoji?case=webp-siblings&stillUrl=${stillUrl}&animUrl=${sharedBUrl}`,
      );
      const firstB = page.getByTestId("sibling-1");
      const secondB = page.getByTestId("sibling-2");
      await expect(firstB).toHaveAttribute("data-animated", "true", { timeout: 30_000 });
      await expect(secondB).toHaveAttribute("data-animated", "true", { timeout: 5000 });
      await expect(firstB).toHaveAttribute("data-still", "true", { timeout: 5000 });
      await expect(secondB).toHaveAttribute("data-still", "true", { timeout: 5000 });
      stallNext = true;
      await firstB.click();
      await secondB.click();
      await expect(firstB).toHaveAttribute("data-animated", "true", { timeout: 3000 });
      await expect(secondB).toHaveAttribute("data-animated", "true", { timeout: 3000 });
      await expect.poll(() => stalled.length, { intervals: [50], timeout: 3000 }).toBe(3);
      await page.waitForTimeout(150);
      expect(stalled.length).toBe(3);

      await page.evaluate(() => {
        (globalThis as { __unmountFirstSibling?: () => void }).__unmountFirstSibling?.();
      });
      await expect(firstB).toHaveCount(0);
      await page.waitForTimeout(250);
      expect(stalled[2]?.aborted).toBe(false);

      await page.evaluate(() => {
        (globalThis as { __unmountSecondSibling?: () => void }).__unmountSecondSibling?.();
      });
      await expect(secondB).toHaveCount(0);
      await expect
        .poll(() => stalled[2]?.aborted ?? false, { intervals: [50], timeout: 3000 })
        .toBe(true);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    }
  });

  test("Emoji CSP img-src self data falls back from blocked blob and allows subsequent replays", async ({
    page,
  }) => {
    const stillData = encodeURIComponent(
      `data:image/webp;base64,${STILL_GREEN.toString("base64")}`,
    );
    await page.addInitScript(() => {
      const blocked: string[] = [];
      (globalThis as { __cspBlockedUris?: string[] }).__cspBlockedUris = blocked;
      document.addEventListener("securitypolicyviolation", (event) => {
        if (
          event.effectiveDirective === "img-src" ||
          event.violatedDirective.startsWith("img-src")
        ) {
          blocked.push(event.blockedURI);
        }
      });
    });
    await page.route("**/__test/emoji*", async (route) => {
      if (route.request().resourceType() !== "document") {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "content-security-policy": "img-src 'self' data:",
        },
      });
    });
    await page.route("**/__test/emoji/anim.webp", async (route) => {
      await route.fulfill({
        contentType: "image/webp",
        headers: { "cache-control": "public, max-age=3600" },
        body: ANIM_RED_BLUE,
      });
    });

    await page.setViewportSize({ width: 320, height: 320 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(`/__test/emoji?case=webp-replay&stillUrl=${stillData}`);

    const target = page.getByTestId("replay-webp");
    await expect(target).toHaveAttribute("data-animated", "true", { timeout: 30_000 });
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [40],
        timeout: 2000,
      })
      .toMatch(/^(red|blue)$/);
    await expect(target).toHaveAttribute("data-still", "true", { timeout: 5000 });
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [50],
        timeout: 2000,
      })
      .toBe("green");

    // Click 1: CSP blocks blob:, component revokes it and falls back cleanly to original URL.
    await target.click();
    await expect
      .poll(
        async () =>
          page.evaluate(
            () => (globalThis as { __cspBlockedUris?: string[] }).__cspBlockedUris?.length ?? 0,
          ),
        { intervals: [40], timeout: 2000 },
      )
      .toBeGreaterThanOrEqual(1);
    const blocked = await page.evaluate(
      () => (globalThis as { __cspBlockedUris?: string[] }).__cspBlockedUris ?? [],
    );
    expect(blocked.some((uri) => uri.startsWith("blob"))).toBe(true);
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [40],
        timeout: 2000,
      })
      .toBe("red");
    await expect(target).toHaveAttribute("data-still", "true", { timeout: 5000 });
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [50],
        timeout: 2000,
      })
      .toBe("green");

    // Click 2: original URL was NOT poisoned, so replay acquires a slot and paints red again.
    await target.click();
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [40],
        timeout: 2000,
      })
      .toBe("red");
    await expect(target).toHaveAttribute("data-still", "true", { timeout: 5000 });
    await expect
      .poll(async () => colorName(await sampleCenterRgb(target)), {
        intervals: [50],
        timeout: 2000,
      })
      .toBe("green");
  });

  test("Emoji recovers independent single-sibling replay after one transient fetch rejection", async ({
    page,
  }) => {
    const server = createServer((req, res) => {
      res.setHeader("access-control-allow-origin", "*");
      res.setHeader("cache-control", "public, max-age=3600, immutable");
      res.setHeader("content-type", "image/webp");
      if (req.url === "/still.webp") {
        res.end(STILL_GREEN);
        return;
      }
      if (req.url === "/anim.webp") {
        res.end(ANIM_RED_BLUE);
        return;
      }
      res.statusCode = 404;
      res.end();
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        resolve();
      });
    });

    try {
      const { port } = server.address() as AddressInfo;
      const base = `http://127.0.0.1:${port}`;
      const stillUrl = encodeURIComponent(`${base}/still.webp`);
      const animUrl = encodeURIComponent(`${base}/anim.webp`);

      await page.setViewportSize({ width: 320, height: 320 });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(`/__test/emoji?case=webp-siblings&stillUrl=${stillUrl}&animUrl=${animUrl}`);

      const row = page.getByTestId("sibling-row");
      const first = page.getByTestId("sibling-1");
      const second = page.getByTestId("sibling-2");
      await expect(first).toHaveAttribute("data-animated", "true", { timeout: 30_000 });
      await expect(second).toHaveAttribute("data-animated", "true", { timeout: 5000 });
      await expect(first).toHaveAttribute("data-still", "true", { timeout: 5000 });
      await expect(second).toHaveAttribute("data-still", "true", { timeout: 5000 });

      await page.evaluate(() => {
        const origFetch = globalThis.fetch.bind(globalThis);
        let calls = 0;
        const win = globalThis as { __replayFetchCalls?: number };
        win.__replayFetchCalls = 0;
        globalThis.fetch = Object.assign(
          async (input: RequestInfo | URL, init?: RequestInit) => {
            calls += 1;
            win.__replayFetchCalls = calls;
            if (calls === 1) {
              throw new TypeError("Simulated transient fetch error");
            }
            return origFetch(input, init);
          },
          { preconnect: globalThis.fetch.preconnect },
        );
      });

      // Click 1 hits transient rejection and falls back cleanly.
      await first.click();
      await expect
        .poll(
          async () =>
            page.evaluate(
              () => (globalThis as { __replayFetchCalls?: number }).__replayFetchCalls ?? 0,
            ),
          { intervals: [40], timeout: 2000 },
        )
        .toBe(1);
      await expect(first).toHaveAttribute("data-still", "true", { timeout: 5000 });

      // Click 2 retries fetch, populates the blob cache, and restores independent sibling replay.
      const sampleColors = await createRowSampler(page, row, first, second);
      await first.click();
      await second.click();
      await expect
        .poll(
          async () =>
            page.evaluate(
              () => (globalThis as { __replayFetchCalls?: number }).__replayFetchCalls ?? 0,
            ),
          { intervals: [40], timeout: 2000 },
        )
        .toBeGreaterThanOrEqual(2);
      await sampleColors();
      await expect
        .poll(sampleColors, { intervals: [40], timeout: 3000 })
        .toEqual({ first: "blue", second: "blue" });

      await first.click();
      await expect
        .poll(sampleColors, { intervals: [40], timeout: 1200 })
        .toEqual({ first: "red", second: "blue" });
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    }
  });

  test("Emoji partial 503 error responses close on server across repeated replays and unmount", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    let total503 = 0;
    let open503 = 0;
    let closed503 = 0;

    const server = createServer((req, res) => {
      if (req.url === "/still.webp") {
        res.setHeader("access-control-allow-origin", "*");
        res.setHeader("cache-control", "no-store");
        res.setHeader("content-type", "image/webp");
        res.end(STILL_GREEN);
        return;
      }
      if (req.url === "/anim.webp") {
        if (req.headers.origin !== undefined) {
          total503 += 1;
          open503 += 1;
          let closed = false;
          res.on("close", () => {
            if (!closed) {
              closed = true;
              open503 -= 1;
              closed503 += 1;
            }
          });
          res.writeHead(503, {
            "access-control-allow-origin": "*",
            "cache-control": "no-store",
            "content-type": "text/plain",
            "content-length": "65536",
          });
          res.write(Buffer.alloc(50, 0x78));
          return;
        }
        res.writeHead(200, {
          "access-control-allow-origin": "*",
          "cache-control": "no-store",
          "content-type": "image/webp",
        });
        res.end(ANIM_RED_BLUE);
        return;
      }
      res.statusCode = 404;
      res.end();
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        resolve();
      });
    });

    try {
      const { port } = server.address() as AddressInfo;
      const base = `http://127.0.0.1:${port}`;
      const stillUrl = encodeURIComponent(`${base}/still.webp`);
      const animUrl = encodeURIComponent(`${base}/anim.webp`);

      await page.setViewportSize({ width: 320, height: 320 });
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(`/__test/emoji?case=webp-replay&stillUrl=${stillUrl}&animUrl=${animUrl}`);

      const target = page.getByTestId("replay-webp");
      await expect(target).toHaveAttribute("data-animated", "true", { timeout: 30_000 });
      await expect(target).toHaveAttribute("data-still", "true", { timeout: 5000 });
      await expect
        .poll(async () => colorName(await sampleCenterRgb(target)), {
          intervals: [50],
          timeout: 2000,
        })
        .toBe("green");

      const readTotal503 = (): number => total503;
      const readClosed503 = (): number => closed503;
      for (let i = 1; i <= 3; i += 1) {
        await target.click();
        await expect.poll(readTotal503, { intervals: [40], timeout: 3000 }).toBe(i);
        await expect
          .poll(async () => colorName(await sampleCenterRgb(target)), {
            intervals: [40],
            timeout: 2000,
          })
          .toBe("red");
        await expect.poll(readClosed503, { intervals: [40], timeout: 3000 }).toBe(i);
        expect(open503).toBe(0);
        await expect(target).toHaveAttribute("data-still", "true", { timeout: 5000 });
        await expect
          .poll(async () => colorName(await sampleCenterRgb(target)), {
            intervals: [50],
            timeout: 2000,
          })
          .toBe("green");
      }

      await page.evaluate(() => {
        (globalThis as { __unmountEmojiHarness?: () => void }).__unmountEmojiHarness?.();
      });
      await expect(target).toHaveCount(0);
      await page.waitForTimeout(200);
      expect(total503).toBe(3);
      expect(closed503).toBe(3);
      expect(open503).toBe(0);
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    }
  });

  test("Emoji cold mid-play click issues a single replay fetch and does not retry on rejection", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const jsFetchHits: Record<string, number> = {};

    const server = createServer((req, res) => {
      res.setHeader("access-control-allow-origin", "*");
      res.setHeader("cache-control", "no-store");
      res.setHeader("content-type", "image/webp");
      if (req.url === "/still.webp") {
        res.end(STILL_GREEN);
        return;
      }
      if (req.url?.startsWith("/anim-midplay-")) {
        if (req.headers.origin !== undefined) {
          jsFetchHits[req.url] = (jsFetchHits[req.url] ?? 0) + 1;
        }
        res.end(ANIM_RED_BLUE);
        return;
      }
      res.statusCode = 404;
      res.end();
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        resolve();
      });
    });

    try {
      const { port } = server.address() as AddressInfo;
      const base = `http://127.0.0.1:${port}`;
      const stillUrl = encodeURIComponent(`${base}/still.webp`);

      await page.addInitScript(() => {
        if (!globalThis.location.search.includes("anim-midplay-2")) {
          return;
        }
        const origFetch = globalThis.fetch.bind(globalThis);
        let calls = 0;
        const win = globalThis as { __midplayFetchCalls?: number };
        win.__midplayFetchCalls = 0;
        globalThis.fetch = Object.assign(
          async (input: RequestInfo | URL, init?: RequestInit) => {
            calls += 1;
            win.__midplayFetchCalls = calls;
            if (calls === 1) {
              throw new TypeError("Simulated cold mid-play fetch error");
            }
            return origFetch(input, init);
          },
          { preconnect: globalThis.fetch.preconnect },
        );
      });

      await page.setViewportSize({ width: 320, height: 320 });
      await page.emulateMedia({ reducedMotion: "no-preference" });

      // 1) Cold mid-play click succeeds with exactly one JS GET (zero aborted duplicates).
      const anim1 = encodeURIComponent(`${base}/anim-midplay-1.webp`);
      await page.goto(`/__test/emoji?case=webp-replay&stillUrl=${stillUrl}&animUrl=${anim1}`);
      const target1 = page.getByTestId("replay-webp");
      await expect(target1).toBeVisible({ timeout: 30_000 });
      await expect
        .poll(async () => colorName(await sampleCenterRgb(target1)), {
          intervals: [40],
          timeout: 3000,
        })
        .toBe("blue");
      expect(jsFetchHits["/anim-midplay-1.webp"] ?? 0).toBe(0);

      await target1.click();
      await expect
        .poll(async () => colorName(await sampleCenterRgb(target1)), {
          intervals: [40],
          timeout: 1500,
        })
        .toBe("red");
      await expect(target1).toHaveAttribute("data-still", "true", { timeout: 5000 });
      await expect
        .poll(async () => colorName(await sampleCenterRgb(target1)), {
          intervals: [50],
          timeout: 2000,
        })
        .toBe("green");
      expect(jsFetchHits["/anim-midplay-1.webp"]).toBe(1);

      // 2) Cold mid-play rejection falls back without issuing a second fetch during the same click.
      const anim2 = encodeURIComponent(`${base}/anim-midplay-2.webp`);
      await page.goto(`/__test/emoji?case=webp-replay&stillUrl=${stillUrl}&animUrl=${anim2}`);
      const target2 = page.getByTestId("replay-webp");
      await expect(target2).toBeVisible({ timeout: 30_000 });
      await expect
        .poll(async () => colorName(await sampleCenterRgb(target2)), {
          intervals: [40],
          timeout: 3000,
        })
        .toBe("blue");
      expect(
        await page.evaluate(
          () => (globalThis as { __midplayFetchCalls?: number }).__midplayFetchCalls ?? 0,
        ),
      ).toBe(0);

      await target2.click();
      await expect
        .poll(
          async () =>
            page.evaluate(
              () => (globalThis as { __midplayFetchCalls?: number }).__midplayFetchCalls ?? 0,
            ),
          { intervals: [40], timeout: 2000 },
        )
        .toBe(1);
      await expect(target2).toHaveAttribute("data-still", "true", { timeout: 5000 });
      await expect
        .poll(async () => colorName(await sampleCenterRgb(target2)), {
          intervals: [50],
          timeout: 2000,
        })
        .toBe("green");
      expect(
        await page.evaluate(
          () => (globalThis as { __midplayFetchCalls?: number }).__midplayFetchCalls ?? 0,
        ),
      ).toBe(1);
      expect(jsFetchHits["/anim-midplay-2.webp"] ?? 0).toBe(0);

      // Following explicit replay recovers cleanly.
      await target2.click();
      await expect
        .poll(
          async () =>
            page.evaluate(
              () => (globalThis as { __midplayFetchCalls?: number }).__midplayFetchCalls ?? 0,
            ),
          { intervals: [40], timeout: 2000 },
        )
        .toBe(2);
      await expect
        .poll(async () => colorName(await sampleCenterRgb(target2)), {
          intervals: [40],
          timeout: 1500,
        })
        .toBe("red");
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      });
    }
  });
});

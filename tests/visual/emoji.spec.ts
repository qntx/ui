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
});

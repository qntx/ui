import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { PNG } from "pngjs";

import { findLogErrors } from "../log-scan.ts";
import { isErrorScreen } from "../redbox.ts";
import { galleryPlatform, GOLDENS, selectedCases, validateGoldenInventory } from "./cases.ts";
import type { NativeGalleryCase, NativeGalleryPlatform } from "./cases.ts";
import { compareCapture, projectHierarchy } from "./compare.ts";
import { withDevice } from "./device.ts";
import type { Device } from "./device.ts";

const root = join(import.meta.dirname, "../../..");
const output = join(root, ".logs/native-gallery");

function waitForHierarchy(
  id: string,
  marker: string,
  deadline: number,
  platform: NativeGalleryPlatform,
) {
  for (;;) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      throw new Error(`timed out waiting for ${marker}`);
    }
    const args = ["--device", id, "hierarchy"];
    if (platform === "ios") {
      args.push("--no-reinstall-driver");
    }
    const json = execFileSync("maestro", args, {
      timeout: remaining,
      maxBuffer: 16 * 1024 * 1024,
      encoding: "utf8",
    });
    const tree = projectHierarchy(JSON.parse(json), marker, platform);
    if (tree) {
      return tree;
    }
  }
}

function capture(
  device: Device,
  entry: NativeGalleryCase,
  platform: NativeGalleryPlatform,
  theme: "light" | "dark",
): string[] {
  const identity = `${entry.group}/${entry.component}/${entry.state}`;
  const actual = join(output, theme === "light" ? "goldens" : "dark", entry.base);
  const log = join(output, "logs", `${entry.base}-${theme}`);
  mkdirSync(dirname(log), { recursive: true });
  mkdirSync(dirname(actual), { recursive: true });
  const started = Date.now();
  const url = entry.link.replace("theme=light", `theme=${theme}`);
  writeFileSync(`${log}.log`, `${url}\n`);
  try {
    device.launch(url);
    let tree, raw, logs;
    try {
      tree = waitForHierarchy(
        device.id,
        `specimen-ready ${identity} ${theme}`,
        started + 60_000,
        platform,
      );
    } finally {
      // A timeout or malformed hierarchy still needs a screenshot and device log for diagnosis.
      raw = device.screenshot();
      writeFileSync(`${log}.png`, raw);
      logs = device.logs(started);
      appendFileSync(`${log}.log`, `${logs}\n`);
    }
    const { nodes, masks } = tree;
    const png = PNG.sync.read(raw);
    if (isErrorScreen(png)) {
      throw new Error("React Native error screen");
    }
    // iPhone 17 reports points at 3x. Android reports physical pixels.
    const scale = platform === "ios" ? 3 : 1;
    for (const { left, top, right, bottom } of masks) {
      if (left < 0 || top < 0 || right * scale > png.width || bottom * scale > png.height) {
        throw new Error("motion mask outside screenshot");
      }
      for (let row = top * scale; row < bottom * scale; row++) {
        png.data.fill(
          0,
          4 * (row * png.width + left * scale),
          4 * (row * png.width + right * scale),
        );
      }
    }
    writeFileSync(`${actual}.png`, PNG.sync.write(png));
    writeFileSync(`${actual}.json`, `${JSON.stringify(nodes, null, 2)}\n`);
    const result =
      theme === "light"
        ? compareCapture(join(root, GOLDENS, entry.base), `${log}-diff`, png, nodes)
        : [];
    result.push(...findLogErrors(logs));
    appendFileSync(
      `${log}.log`,
      `${JSON.stringify({ ms: Date.now() - started, masks, result })}\n`,
    );
    return result;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    appendFileSync(`${log}.log`, `${reason}\n`);
    return [reason];
  }
}

async function main(): Promise<void> {
  const platform = galleryPlatform();
  const inventory = validateGoldenInventory(root);
  const cases = platform ? selectedCases(root, platform) : [];
  console.log(`native gallery: ${inventory.length} inventory errors, ${cases.length} selected`);
  for (const problem of inventory) {
    console.error(problem);
  }
  for (const args of [
    ["run", "build"],
    ["run", "--cwd", "apps/gallery-native", "typecheck"],
  ]) {
    execFileSync("bun", args, { cwd: root, stdio: "inherit", timeout: 10 * 60_000 });
  }
  let failures = 0;
  if (platform && cases.length > 0) {
    const started = Date.now();
    await withDevice(platform, (device) => {
      for (const entry of cases) {
        const themes =
          entry.component === "Sheet" && entry.state === "Scoped"
            ? (["light", "dark"] as const)
            : (["light"] as const);
        for (const theme of themes) {
          const errors = capture(device, entry, platform, theme);
          console.log(
            `matches specimen pixels and accessibility tree: ${entry.base} ${theme} ${errors.length > 0 ? errors.join(", ") : "ok"}`,
          );
          if (errors.length > 0) {
            failures++;
          }
        }
      }
    });
    console.log(
      `${platform}: ${cases.length} selected in ${Math.round((Date.now() - started) / 1000)}s, ${failures} failures`,
    );
  }
  if (failures || inventory.length > 0) {
    process.exitCode = 1;
  }
}

await main();

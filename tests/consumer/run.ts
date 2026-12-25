/**
 * `bun tests/consumer/run.ts` — packed-tarball consumer fixtures. Builds and packs the packages
 * into a fresh temporary directory, copies the selected fixture into its own temporary directory,
 * installs exact dependency pins with the tarballs as file dependencies, then runs real install,
 * build, bundle, browser, type, or Jest assertions. Temporary directories are deleted on success
 * and failure. `bun tests/consumer/run.ts <name>` runs one fixture.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { gzipSync } from "node:zlib";

import { chromium, expect } from "@playwright/test";
import { spawn } from "bun";

import { packedEntries, slug } from "../../tools/component-registry.ts";
import { CONSUMER_PREVIEW_PORT, CONSUMER_RUN_SERVER_PORT } from "../../tools/ports.ts";
import { busyPort, spawnTracked, stopChildren, waitForPort } from "../visual/dev-env.ts";
import {
  buildAndPack,
  execute,
  installFixture,
  requireSuccess,
  tail,
  walkFiles,
} from "./prepare.ts";

const FIXTURES = ["vite", "next", "astro", "expo"] as const;
type FixtureName = (typeof FIXTURES)[number];

const PREVIEW_PORT = CONSUMER_PREVIEW_PORT;
const RUN_SERVER_PORT = CONSUMER_RUN_SERVER_PORT;
const PLAYWRIGHT_VERSION = "1.65.1";
const PLAYWRIGHT_IMAGE = `mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble`;

const readTextFiles = (files: string[]): Array<{ path: string; text: string }> =>
  files.flatMap((path) => {
    try {
      return [{ path, text: readFileSync(path, "utf8") }];
    } catch {
      return [];
    }
  });

class FixtureReporter {
  private readonly name: string;

  constructor(name: string) {
    this.name = name;
  }

  assert(condition: boolean, message: string, details?: string): void {
    if (!condition) {
      throw new Error(`${message}${details === undefined ? "" : `\n${details}`}`);
    }
    console.log(`ok ${this.name}: ${message}`);
  }
}

const assertExactPins = (directory: string, report: FixtureReporter): void => {
  const manifest = JSON.parse(readFileSync(join(directory, "package.json"), "utf8")) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  const entries = [
    ...Object.entries(manifest.dependencies ?? {}),
    ...Object.entries(manifest.devDependencies ?? {}),
  ];
  const invalid = entries.filter(
    ([name, version]) => !name.startsWith("@qntx/") && !/^\d+\.\d+\.\d+$/.test(version),
  );
  report.assert(
    invalid.length === 0,
    "dependency manifest uses exact version pins",
    invalid.map(([name, version]) => `${name}@${version}`).join("\n"),
  );
};

const forbiddenPackageName = (name: string): boolean =>
  name.startsWith("react-native") ||
  name === "expo" ||
  name.startsWith("expo-") ||
  name.startsWith("@expo/") ||
  name.startsWith("@react-native") ||
  name.startsWith("@lodev09/") ||
  name === "uniwind";

const scanForbiddenPackages = (directory: string): string[] => {
  const root = join(directory, "node_modules");
  const matches: string[] = [];

  const scanModules = (modulesDirectory: string): void => {
    if (!existsSync(modulesDirectory)) {
      return;
    }
    for (const entry of readdirSync(modulesDirectory, { withFileTypes: true })) {
      if (entry.name === ".bin" || entry.name === ".cache" || entry.name === ".bun") {
        continue;
      }
      const path = join(modulesDirectory, entry.name);
      if (entry.name.startsWith("@") && entry.isDirectory()) {
        for (const scoped of readdirSync(path, { withFileTypes: true })) {
          const name = `${entry.name}/${scoped.name}`;
          if (forbiddenPackageName(name)) {
            matches.push(relative(directory, join(path, scoped.name)));
          }
          const nested = join(path, scoped.name, "node_modules");
          if (scoped.isDirectory()) {
            scanModules(nested);
          }
        }
      } else {
        if (forbiddenPackageName(entry.name)) {
          matches.push(relative(directory, path));
        }
        if (entry.isDirectory()) {
          scanModules(join(path, "node_modules"));
        }
      }
    }
  };

  scanModules(root);
  const bunStore = join(root, ".bun");
  if (existsSync(bunStore)) {
    for (const entry of readdirSync(bunStore, { withFileTypes: true })) {
      const versionSeparator = entry.name.lastIndexOf("@");
      const encoded = versionSeparator > 0 ? entry.name.slice(0, versionSeparator) : entry.name;
      const name = encoded.replace("+", "/");
      if (forbiddenPackageName(name)) {
        matches.push(relative(directory, join(bunStore, entry.name)));
      }
      if (entry.isDirectory()) {
        scanModules(join(bunStore, entry.name, "node_modules"));
      }
    }
  }
  return [...new Set(matches)].toSorted();
};

const dockerRunning = (): boolean =>
  spawnSync("docker", ["info"], { stdio: "ignore" }).status === 0;

const waitForRunServer = async (containerId: string, timeoutMs = 300_000): Promise<void> => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const logs = spawnSync("docker", ["logs", containerId], { encoding: "utf8" });
    if (`${logs.stdout}${logs.stderr}`.includes("Listening on")) {
      return;
    }
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 500);
    });
  }
  throw new Error(`playwright run-server in ${PLAYWRIGHT_IMAGE} did not report "Listening on"`);
};

const rgb = (hex: string): string => {
  const value = hex.trim().replace(/^#/, "");
  const channels = [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16));
  return `rgb(${channels.join(", ")})`;
};

const testVite = async (directory: string): Promise<void> => {
  const report = new FixtureReporter("vite");
  assertExactPins(directory, report);

  const generate = execute(["bun", "run", "gen:theme"], directory);
  requireSuccess(generate, "consumer theme generation");
  report.assert(true, "packed build API generates the consumer theme");
  const broken = execute(["bun", "../theme/generate.mjs", ".", "--broken"], directory);
  report.assert(
    broken.code !== 0 && broken.output.includes("missing light role bg.canvas"),
    "broken consumer theme fails before generation",
    tail(broken.output),
  );

  const forbidden = scanForbiddenPackages(directory);
  report.assert(
    forbidden.length === 0,
    "installed tree has no react-native, Expo, uniwind, or native peer packages",
    forbidden.join("\n"),
  );

  const build = execute(["bun", "run", "build"], directory);
  requireSuccess(build, "vite build");
  report.assert(true, "vite build exits 0");

  for (const [name, bundle] of packedEntries) {
    const entry = slug(name);
    requireSuccess(
      execute(["bun", "run", "build", "--mode", `entry-${entry}`], directory),
      `${name} subpath isolation`,
    );
    const isolated = join(directory, "dist", entry);
    const modules = readFileSync(join(isolated, "modules.txt"), "utf8").split("\n");
    const target = modules.find(
      (id) => id === `web/components/${entry}.mjs` || id === `web/components/${entry}.web.mjs`,
    );
    const allowed = new Set([target, ...bundle.dependencies]);
    const unrelated = modules.filter((id) => !allowed.has(id));
    report.assert(
      target !== undefined && unrelated.length === 0,
      `${name} subpath isolation in dist/${entry}/modules.txt`,
      unrelated.join("\n"),
    );
    const bytes = walkFiles(isolated)
      .filter((file) => file.endsWith(".js"))
      .reduce((sum, file) => sum + gzipSync(readFileSync(file)).length, 0);
    report.assert(
      bytes > 0 && bytes <= bundle.gzip * 1.05,
      `${name} dist/${entry}: ${bytes} gzip bytes (baseline ${bundle.gzip})`,
      "Document growth over 5% in the pull request before updating the baseline.",
    );
  }
  const cssFiles = walkFiles(join(directory, "dist", "assets")).filter((file) =>
    file.endsWith(".css"),
  );
  const css = cssFiles.map((file) => readFileSync(file, "utf8")).join("\n");
  report.assert(
    css.includes(".popup-motion"),
    "built CSS contains the @qntx/ui-only popup-motion utility",
    `css files: ${cssFiles.map((file) => relative(directory, file)).join(", ")}`,
  );

  const busy = await busyPort([PREVIEW_PORT, RUN_SERVER_PORT]);
  if (busy !== undefined) {
    throw new Error(`port ${busy} is already in use`);
  }
  if (!dockerRunning()) {
    throw new Error(
      "Docker engine is not running; `docker info` must succeed for the browser check",
    );
  }

  spawnTracked(["bun", "run", "preview"], undefined, { cwd: directory, detached: true });
  await waitForPort(PREVIEW_PORT, "vite preview");

  const docker = spawn(
    [
      "docker",
      "run",
      "--rm",
      "--init",
      "--platform",
      "linux/amd64",
      "-d",
      "-p",
      `${RUN_SERVER_PORT}:${RUN_SERVER_PORT}`,
      PLAYWRIGHT_IMAGE,
      "npx",
      "-y",
      `playwright@${PLAYWRIGHT_VERSION}`,
      "run-server",
      "--port",
      String(RUN_SERVER_PORT),
      "--host",
      "0.0.0.0",
    ],
    { stdout: "pipe", stderr: "pipe" },
  );
  const dockerIdOutput = await new Response(docker.stdout).text();
  const containerId = dockerIdOutput.trim().slice(0, 12);
  if (containerId === "") {
    throw new Error(`docker did not start ${PLAYWRIGHT_IMAGE}`);
  }

  try {
    await waitForRunServer(containerId);
    // oxlint-disable-next-line typescript/no-deprecated -- playwright run-server requires the browser websocket connect API
    const browser = await chromium.connect({
      wsEndpoint: `ws://127.0.0.1:${RUN_SERVER_PORT}/`,
      exposeNetwork: "<loopback>",
    });
    try {
      const page = await browser.newPage();
      for (const name of packedEntries.keys()) {
        const entry = slug(name);
        await page.goto(`http://127.0.0.1:${PREVIEW_PORT}/${entry}/${entry}.html`);
        if (name === "Button") {
          await expect(page.getByRole("button", { name: "Isolated Button" })).toBeVisible();
          report.assert(true, "Button subpath isolation");
        } else {
          await expect(page.locator(`[data-slot="${entry}-root"]`)).toBeVisible();
          report.assert(true, `${name} subpath isolation`);
        }
      }
      await page.setViewportSize({ width: 375, height: 844 });
      await page.goto(`http://127.0.0.1:${PREVIEW_PORT}/`, { waitUntil: "networkidle" });
      await expect(page.getByTestId("consumer-button")).toBeVisible();
      await expect(page.getByTestId("consumer-field")).toBeVisible();
      report.assert(true, "Docker browser finds the rendered Button and TextField");

      const readColors = async (): Promise<{
        base: string;
        surface: string;
        button: string;
        radius: string;
        font: string;
        productFill: string;
        productInk: string;
        productRadius: string;
        accent: string | undefined;
        meta: string | undefined;
      }> =>
        page.evaluate(() => {
          const button = document.querySelector('[data-testid="consumer-button"]');
          const product = document.querySelector('[data-testid="consumer-product-surface"]');
          const productText = document.querySelector('[data-testid="consumer-product-text"]');
          if (
            !(button instanceof HTMLElement) ||
            !(product instanceof HTMLElement) ||
            !(productText instanceof HTMLElement)
          ) {
            throw new TypeError("missing consumer theme probe");
          }
          const root = getComputedStyle(document.documentElement);
          const productStyle = getComputedStyle(product);
          return {
            base: root.getPropertyValue("--qntx-base").trim(),
            surface: root.getPropertyValue("--qntx-surface").trim(),
            button: getComputedStyle(button).backgroundColor,
            radius: root.getPropertyValue("--qntx-radius-card").trim(),
            font: getComputedStyle(document.body).fontFamily,
            productFill: productStyle.backgroundColor,
            productInk: getComputedStyle(productText).color,
            productRadius: productStyle.borderRadius,
            accent: document.documentElement.dataset["accent"],
            meta:
              document.querySelector('meta[name="theme-color"]')?.getAttribute("content") ??
              undefined,
          };
        });

      const light = await readColors();
      await page.getByTestId("consumer-portal-trigger").hover();
      await expect(page.getByTestId("consumer-portal-product")).toBeVisible();
      const portal = await page.getByTestId("consumer-portal-product").evaluate((element) => ({
        outsideRoot: element.closest("#root") === null,
        fill: getComputedStyle(element).backgroundColor,
        ink: getComputedStyle(element).color,
        radius: getComputedStyle(element).borderRadius,
      }));
      report.assert(
        light.base.toLowerCase() === "#f7f4ee" &&
          light.surface.toLowerCase() === "#f2f2f2" &&
          light.button === rgb(light.surface) &&
          light.radius === "18px" &&
          light.font.includes("system-ui") &&
          light.productFill === rgb("#F0EAFF") &&
          light.productInk === rgb("#5936B8") &&
          light.productRadius === "18px" &&
          light.accent === "copper" &&
          light.meta === "#F7F4EE" &&
          portal.outsideRoot &&
          portal.fill === rgb("#F0EAFF") &&
          portal.ink === rgb("#5936B8") &&
          portal.radius === "18px",
        "consumer theme reaches every surface",
        `light: ${JSON.stringify(light)}
portal: ${JSON.stringify(portal)}`,
      );

      await page.evaluate(() => {
        document.documentElement.dataset["theme"] = "dark";
      });
      const dark = await readColors();
      report.assert(
        dark.base.toLowerCase() === "#101614" &&
          dark.surface.toLowerCase() === "#262626" &&
          dark.button === rgb(dark.surface) &&
          dark.productFill === rgb("#241647") &&
          dark.productInk === rgb("#C7B8FF"),
        "dark consumer theme reaches the root and product surface",
        JSON.stringify(dark),
      );
    } finally {
      await browser.close();
    }
  } finally {
    spawnSync("docker", ["stop", containerId], { stdio: "ignore" });
    await docker.exited.catch(() => 0);
    await stopChildren();
  }
};

const testNext = (directory: string): void => {
  const report = new FixtureReporter("next");
  assertExactPins(directory, report);

  const build = execute(["bun", "run", "build"], directory);
  requireSuccess(build, "next build");
  report.assert(true, "next build exits 0");
  const indexHtmlPath = join(directory, ".next", "server", "app", "index.html");
  report.assert(existsSync(indexHtmlPath), "prerendered .next/server/app/index.html exists");
  const html = readFileSync(indexHtmlPath, "utf8");
  const nextFiles = walkFiles(join(directory, ".next"));
  report.assert(
    html.includes("Next consumer button"),
    "prerendered HTML contains the Button label",
  );
  report.assert(
    html.includes("Next server component text"),
    "prerendered HTML contains direct Text component markup",
  );
  report.assert(
    html.includes("Formatted count:") && html.includes("123.5K"),
    "prerendered HTML contains the server-rendered formatCount result",
  );

  const cssFiles = readTextFiles(nextFiles.filter((file) => file.endsWith(".css")));
  const css = cssFiles.map((file) => file.text).join("\n");
  report.assert(css.includes("--qntx-surface"), "emitted CSS defines --qntx-surface");
  report.assert(
    css.includes(".popup-motion"),
    "emitted CSS contains the @qntx/ui-only popup-motion utility",
  );
};

const testAstro = (directory: string): void => {
  const report = new FixtureReporter("astro");
  assertExactPins(directory, report);

  const build = execute(["bun", "run", "build"], directory);
  requireSuccess(build, "astro build");
  report.assert(true, "astro build exits 0");

  const nodeModules = join(directory, "node_modules");
  report.assert(!existsSync(join(nodeModules, "@qntx", "ui")), "@qntx/ui is not installed");
  report.assert(!existsSync(join(nodeModules, "react")), "react is not installed");

  const cssFiles = walkFiles(join(directory, "dist")).filter((file) => file.endsWith(".css"));
  const css = cssFiles.map((file) => readFileSync(file, "utf8")).join("\n");
  report.assert(css.includes("--qntx-surface"), "built CSS defines --qntx-surface");
  report.assert(
    /\.bg-surface\{[^}]*var\(--qntx-surface\)/.test(css),
    "built CSS resolves the color-surface theme token in .bg-surface to var(--qntx-surface)",
    `css files: ${cssFiles.map((file) => relative(directory, file)).join(", ")}`,
  );

  const html = walkFiles(join(directory, "dist"))
    .filter((file) => file.endsWith(".html"))
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  const probe = /thumbs up:1f44d:2:([0-9a-f]{64}):(\d+)/u.exec(html);
  report.assert(
    probe !== null,
    "prerendered HTML resolves the emoji catalog, search, emoji-only text and art metadata",
  );
  const emojiPackage = join(nodeModules, "@qntx", "ui-emoji");
  const assetDirectory = join(emojiPackage, "dist", "assets", "160");
  const assets = existsSync(assetDirectory)
    ? readdirSync(assetDirectory).filter((file) => file.endsWith(".webp"))
    : [];
  report.assert(assets.length === 1574, "packed emoji tarball ships every bundled 160px still");
  const resolvedAssetHash = probe?.[1];
  if (resolvedAssetHash !== undefined) {
    report.assert(
      assets.includes(`${resolvedAssetHash}.webp`),
      "the resolved bundled still is present in the packed emoji tarball",
    );
    const assetExport = `@qntx/ui-emoji/assets/160/${resolvedAssetHash}.webp`;
    let resolvesAssetExport = true;
    try {
      createRequire(join(directory, "package.json")).resolve(assetExport);
    } catch {
      resolvesAssetExport = false;
    }
    report.assert(resolvesAssetExport, "the bundled still asset subpath resolves through exports");
  }
  const emojiManifest = JSON.parse(readFileSync(join(emojiPackage, "package.json"), "utf8")) as {
    dependencies?: Record<string, string>;
    optionalDependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
  };
  report.assert(
    Object.keys(emojiManifest.dependencies ?? {}).length === 0 &&
      Object.keys(emojiManifest.optionalDependencies ?? {}).length === 0 &&
      Object.keys(emojiManifest.peerDependencies ?? {}).length === 0,
    "packed emoji tarball has zero runtime and peer dependencies",
  );
};

const bundleText = (directory: string): string =>
  readTextFiles(walkFiles(directory))
    .map((file) => file.text)
    .join("\n");

const bundleJavaScript = (exportDirectory: string): string =>
  readTextFiles(
    walkFiles(exportDirectory).filter((file) => file.endsWith(".js") && !file.endsWith(".map")),
  )
    .map((file) => file.text)
    .join("\n");

const objectLiteralAfter = (text: string, key: string): string | undefined => {
  const match = new RegExp(`${key}\\s*:\\s*\\{`).exec(text);
  if (match === null) {
    return undefined;
  }
  const start = match.index + match[0].length - 1;
  let depth = 0;
  let quote: string | undefined;
  let escaped = false;
  for (let index = start; index < text.length; index++) {
    const ch = text[index]!;
    if (quote !== undefined) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === quote) {
        quote = undefined;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return text.slice(start, index + 1);
      }
    }
  }
  return undefined;
};

const uniwindStylesheet = (javaScript: string): string | undefined =>
  objectLiteralAfter(javaScript, "stylesheet");

const uniwindUtilityEntry =
  /["']bg-danger-fill["']\s*:\s*\[\s*\{\s*entries\s*:\s*\[\s*\[\s*["']backgroundColor["']\s*,\s*function\(/;

type ExpoCheck = (condition: boolean, message: string, details?: string) => void;

const runExpoPart = (name: string, body: (check: ExpoCheck) => void): string[] => {
  const failures: string[] = [];
  const check: ExpoCheck = (condition, message, details) => {
    if (!condition) {
      failures.push(`${message}${details === undefined ? "" : `\n${details}`}`);
    }
  };
  try {
    body(check);
  } catch (error) {
    failures.push(error instanceof Error ? error.message : String(error));
  }
  if (failures.length === 0) {
    console.log(`0 expo ${name}: passed`);
  } else {
    for (const failure of failures) {
      console.error(`1 expo ${name}: ${failure}`);
    }
  }
  return failures;
};

const testExpo = (directory: string): void => {
  const report = new FixtureReporter("expo");
  assertExactPins(directory, report);
  const generate = execute(["bun", "run", "gen:theme"], directory);
  requireSuccess(generate, "consumer theme generation");
  report.assert(true, "packed build API generates the consumer theme");
  const failures: string[] = runExpoPart("typecheck", (check) => {
    const typesPath = join(
      directory,
      "node_modules",
      "@qntx",
      "ui",
      "dist",
      "native",
      "index.d.ts",
    );
    check(existsSync(typesPath), `native types resolve at ${relative(directory, typesPath)}`);
    const typecheck = execute(["bun", "run", "typecheck"], directory);
    check(
      typecheck.code === 0,
      `tsc --noEmit exits 0 against native declarations (exit ${typecheck.code})`,
      tail(typecheck.output),
    );
    const listFiles = execute(["bunx", "tsc", "--listFilesOnly"], directory);
    check(
      listFiles.code === 0,
      `tsc --listFilesOnly exits 0 (exit ${listFiles.code})`,
      tail(listFiles.output),
    );
    const lines = listFiles.output.split("\n").map((line) => line.trim());
    const nativeLines = lines.filter((line) =>
      line.endsWith("node_modules/@qntx/ui/dist/native/index.d.ts"),
    );
    for (const line of nativeLines) {
      console.log(`expo typecheck native declaration: ${line}`);
    }
    check(
      nativeLines.length > 0,
      "tsc --listFilesOnly loads node_modules/@qntx/ui/dist/native/index.d.ts",
      `matching lines: ${nativeLines.length}`,
    );
    check(
      lines.some((line) =>
        line.endsWith("node_modules/@qntx/ui/dist/native/components/button.d.ts"),
      ),
      "Button subpath resolves its native declaration at dist/native/components/button.d.ts",
    );
    const webLines = lines.filter((line) => line.includes("node_modules/@qntx/ui/dist/web/"));
    check(
      webLines.length === 0,
      "tsc --listFilesOnly never loads @qntx/ui dist/web declarations",
      webLines.join("\n"),
    );
  });

  const platformPart = (platform: "iOS" | "Android"): string[] =>
    runExpoPart(`${platform} export`, (check) => {
      const script = platform === "iOS" ? "export:ios" : "export:android";
      const dist = join(directory, platform === "iOS" ? "dist-ios" : "dist-android");
      const exported = execute(["bun", "run", script], directory);
      check(
        exported.code === 0,
        `expo export --platform ${platform.toLowerCase()} exits 0 (exit ${exported.code})`,
        tail(exported.output),
      );
      const javaScriptFiles = walkFiles(dist).filter(
        (file) => file.endsWith(".js") && !file.endsWith(".map"),
      );
      check(
        javaScriptFiles.length > 0,
        `${platform} export produced a JavaScript bundle`,
        `files: ${javaScriptFiles.map((file) => relative(directory, file)).join(", ")}`,
      );
      if (javaScriptFiles.length === 0) {
        return;
      }
      const text = bundleText(dist);
      const contextFile = platform === "iOS" ? "context-menu.ios.js" : "context-menu.android.js";
      check(
        text.includes(`@qntx/ui/dist/native/primitives/${contextFile}`),
        `${platform} bundle or source map references ${contextFile}`,
      );
      check(!text.includes("@qntx/ui/dist/web"), `${platform} output never references dist/web`);
      const javaScript = bundleJavaScript(dist);
      const stylesheet = uniwindStylesheet(javaScript);
      check(
        stylesheet !== undefined && uniwindUtilityEntry.test(stylesheet),
        `${platform} Uniwind stylesheet object contains the @qntx/ui-only bg-danger-fill utility entry`,
      );
    });

  failures.push(
    ...platformPart("iOS"),
    ...platformPart("Android"),
    ...runExpoPart("consumer theme reaches every surface", (check) => {
      for (const platform of ["iOS", "Android"] as const) {
        const dist = join(directory, platform === "iOS" ? "dist-ios" : "dist-android");
        const javaScript = bundleJavaScript(dist);
        const facts = {
          lightCanvas: javaScript.includes("#F5F1EA"),
          darkCanvas: javaScript.includes("#0D120F"),
          lightProduct: javaScript.includes("#5936B8"),
          darkProduct: javaScript.includes("#C7B8FF"),
          cardRadius: /--qntx-radius-card[\s\S]{0,50}\b18\b/.test(javaScript),
          noLegacyLight: !javaScript.includes("__uniwind-theme-qntx-light"),
          noLegacyDark: !javaScript.includes("__uniwind-theme-qntx-dark"),
        };
        check(
          Object.values(facts).every(Boolean),
          `${platform} bundle carries the replacement canvas, product key and radius with light/dark names only`,
          JSON.stringify(facts),
        );
      }
    }),
    ...runExpoPart("jest", (check) => {
      const test = execute(["bun", "run", "test", "--", "--runInBand"], directory);
      check(
        test.code === 0,
        `jest-expo renders a packed @qntx/ui component with published testing mocks (exit ${test.code})`,
        tail(test.output),
      );
    }),
  );

  if (failures.length > 0) {
    throw new Error(`expo: ${failures.length} assertion(s) failed`);
  }
};

const FIXTURE_TESTS: Record<FixtureName, (directory: string) => void | Promise<void>> = {
  vite: testVite,
  next: testNext,
  astro: testAstro,
  expo: testExpo,
};

const main = async (): Promise<number> => {
  const selected = process.argv[2] as FixtureName | undefined;
  if (selected !== undefined && !FIXTURES.includes(selected)) {
    console.error(`usage: bun tests/consumer/run.ts [${FIXTURES.join("|")}]`);
    return 1;
  }
  const fixtures = selected === undefined ? FIXTURES : [selected];
  const temporaryRoot = mkdtempSync(join(tmpdir(), "qntx-consumer-"));
  const packDirectory = join(temporaryRoot, "packs");
  const results: Array<{ fixture: FixtureName; code: number }> = [];

  try {
    const packs = buildAndPack(packDirectory);
    for (const fixture of fixtures) {
      const directory = installFixture(fixture, packs, temporaryRoot);
      const install = execute(["bun", "install"], directory);
      if (install.code !== 0) {
        console.error(`1 ${fixture}: bun install exited ${install.code}\n${tail(install.output)}`);
        results.push({ fixture, code: install.code });
        continue;
      }
      try {
        await FIXTURE_TESTS[fixture](directory);
        console.log(`0 ${fixture}: all assertions passed`);
        results.push({ fixture, code: 0 });
      } catch (error) {
        console.error(`1 ${fixture}: ${error instanceof Error ? error.message : String(error)}`);
        results.push({ fixture, code: 1 });
      }
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  } finally {
    rmSync(temporaryRoot, { recursive: true, force: true });
  }

  const failed = results.filter((result) => result.code !== 0);
  console.log(
    failed.length === 0
      ? `consumer: ok (${results.length} fixture${results.length === 1 ? "" : "s"})`
      : `consumer: ${failed.length} fixture(s) failed`,
  );
  return failed.length === 0 ? 0 : 1;
};

if (import.meta.main) {
  process.exit(await main());
}

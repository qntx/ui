/**
 * `bun tests/consumer/run.ts` — packed-tarball consumer fixtures. Builds and packs the packages
 * into a fresh temporary directory, copies the selected fixture into its own temporary directory,
 * installs exact dependency pins with the tarballs as file dependencies, then runs real install,
 * build, bundle, browser, type, or Jest assertions. Temporary directories are deleted on success
 * and failure. `bun tests/consumer/run.ts <name>` runs one fixture.
 */

import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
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
const PLAYWRIGHT_VERSION = "1.66.1";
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

const canonicalHex = (color: string): string => {
  const value = color.trim().toLowerCase();
  return value.replace(/^#([\da-f])([\da-f])([\da-f])$/, "#$1$1$2$2$3$3");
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
  report.assert(
    !existsSync(join(directory, "node_modules", "@qntx", "ui-emoji")),
    "optional peer @qntx/ui-emoji is not installed for root @qntx/ui consumers",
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
    if (name === "Button") {
      const emojiModules = modules.filter((id) => id.includes("emoji"));
      const jsText = walkFiles(isolated)
        .filter((file) => file.endsWith(".js"))
        .map((file) => readFileSync(file, "utf8"))
        .join("\n");
      report.assert(
        emojiModules.length === 0 && !jsText.includes("@qntx/ui-emoji"),
        "Button bundle pulls zero @qntx/ui-emoji modules or references",
        emojiModules.join("\n"),
      );
    }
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
        accentFill: string;
        accentSolidFill: string;
        accentFgColor: string;
        accentContrastColor: string;
        meta: string | undefined;
        bodySize: string;
        bodyLine: string;
        readingSize: string;
        readingLine: string;
        labelSmSize: string;
        labelSmLine: string;
        codeSize: string;
        codeLine: string;
        controlHeight: string;
        controlPadding: string;
        js: Record<string, string> | undefined;
      }> =>
        page.evaluate(() => {
          const button = document.querySelector('[data-testid="consumer-button"]');
          const product = document.querySelector('[data-testid="consumer-product-surface"]');
          const productText = document.querySelector('[data-testid="consumer-product-text"]');
          const accentProbe = document.querySelector('[data-testid="consumer-accent-probe"]');
          const accentSolidProbe = document.querySelector(
            '[data-testid="consumer-accent-solid-probe"]',
          );
          const accentFgProbe = document.querySelector('[data-testid="consumer-accent-fg-probe"]');
          const accentContrastProbe = document.querySelector(
            '[data-testid="consumer-accent-contrast-probe"]',
          );
          const controlProbe = document.querySelector('[data-testid="consumer-control-probe"]');
          const bodyProbe = document.querySelector('[data-testid="consumer-body-probe"]');
          const readingProbe = document.querySelector('[data-testid="consumer-reading-probe"]');
          const labelSmProbe = document.querySelector('[data-testid="consumer-label-sm-probe"]');
          const codeProbe = document.querySelector('[data-testid="consumer-code-probe"]');
          if (
            !(button instanceof HTMLElement) ||
            !(product instanceof HTMLElement) ||
            !(productText instanceof HTMLElement) ||
            !(accentProbe instanceof HTMLElement) ||
            !(accentSolidProbe instanceof HTMLElement) ||
            !(accentFgProbe instanceof HTMLElement) ||
            !(accentContrastProbe instanceof HTMLElement) ||
            !(controlProbe instanceof HTMLElement) ||
            !(bodyProbe instanceof HTMLElement) ||
            !(readingProbe instanceof HTMLElement) ||
            !(labelSmProbe instanceof HTMLElement) ||
            !(codeProbe instanceof HTMLElement)
          ) {
            throw new TypeError("missing consumer theme probe");
          }
          const root = getComputedStyle(document.documentElement);
          const productStyle = getComputedStyle(product);
          const bodyStyle = getComputedStyle(bodyProbe);
          const readingStyle = getComputedStyle(readingProbe);
          const labelSmStyle = getComputedStyle(labelSmProbe);
          const codeStyle = getComputedStyle(codeProbe);
          const controlStyle = getComputedStyle(controlProbe);
          const proof = Reflect.get(globalThis, "consumerThemeProof") as
            | Record<string, string>
            | undefined;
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
            accentFill: getComputedStyle(accentProbe).backgroundColor,
            accentSolidFill: getComputedStyle(accentSolidProbe).backgroundColor,
            accentFgColor: getComputedStyle(accentFgProbe).color,
            accentContrastColor: getComputedStyle(accentContrastProbe).color,
            meta:
              document.querySelector('meta[name="theme-color"]')?.getAttribute("content") ??
              undefined,
            bodySize: bodyStyle.fontSize,
            bodyLine: bodyStyle.lineHeight,
            readingSize: readingStyle.fontSize,
            readingLine: readingStyle.lineHeight,
            labelSmSize: labelSmStyle.fontSize,
            labelSmLine: labelSmStyle.lineHeight,
            codeSize: codeStyle.fontSize,
            codeLine: codeStyle.lineHeight,
            controlHeight: controlStyle.minHeight,
            controlPadding: controlStyle.paddingLeft,
            js: proof,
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
          light.accentFill === rgb("#8A4B16") &&
          light.meta === "#F7F4EE" &&
          portal.outsideRoot &&
          portal.fill === rgb("#F0EAFF") &&
          portal.ink === rgb("#5936B8") &&
          portal.radius === "18px",
        "consumer theme reaches every surface",
        `light: ${JSON.stringify(light)}
portal: ${JSON.stringify(portal)}`,
      );

      const expected = {
        light: {
          canvas: { narrow: "#F7F4EE", wide: "#FFFFFF" },
          surface: "#F2F2F2",
          productFill: { narrow: "#F0EAFF", wide: "#FFFFFF" },
          productInk: "#5936B8",
          primary: { narrow: "#5936B8", wide: "#262626" },
          accent: "#8A4B16",
        },
        dark: {
          canvas: { narrow: "#101614", wide: "#171717" },
          surface: "#262626",
          productFill: { narrow: "#241647", wide: "#171717" },
          productInk: "#C7B8FF",
          primary: { narrow: "#C7B8FF", wide: "#E5E5E5" },
          accent: "#F2A35E",
        },
      } as const;
      for (const theme of ["light", "dark"] as const) {
        for (const width of [375, 1440] as const) {
          const wide = width === 1440;
          const scale = wide ? "wide" : "narrow";
          const themeValues = expected[theme];
          const metrics = wide
            ? {
                body: ["14px", "20px"],
                reading: ["15px", "24px"],
                labelSm: ["13px", "18px"],
                code: ["13px", "20px"],
                control: ["32px", "12px"],
              }
            : {
                body: ["16px", "24px"],
                reading: ["16px", "24px"],
                labelSm: ["15px", "20px"],
                code: ["14px", "20px"],
                control: ["36px", "16px"],
              };
          await page.setViewportSize({ width, height: 844 });
          await page.goto(`http://127.0.0.1:${PREVIEW_PORT}/?theme=${theme}`, {
            waitUntil: "networkidle",
          });
          const state = await readColors();
          const jsPrefix = `${scale}${theme === "light" ? "Light" : "Dark"}`;
          report.assert(
            canonicalHex(state.base) === canonicalHex(themeValues.canvas[scale]) &&
              canonicalHex(state.surface) === canonicalHex(themeValues.surface) &&
              state.button === rgb(state.surface) &&
              state.radius === "18px" &&
              state.font.includes("system-ui") &&
              state.bodySize === metrics.body[0] &&
              state.bodyLine === metrics.body[1] &&
              state.readingSize === metrics.reading[0] &&
              state.readingLine === metrics.reading[1] &&
              state.labelSmSize === metrics.labelSm[0] &&
              state.labelSmLine === metrics.labelSm[1] &&
              state.codeSize === metrics.code[0] &&
              state.codeLine === metrics.code[1] &&
              state.controlHeight === metrics.control[0] &&
              state.controlPadding === metrics.control[1] &&
              state.productFill === rgb(themeValues.productFill[scale]) &&
              state.productInk === rgb(themeValues.productInk) &&
              state.productRadius === "18px" &&
              state.accent === "copper" &&
              state.accentFill === rgb(themeValues.accent) &&
              state.meta?.toLowerCase() === themeValues.canvas[scale].toLowerCase() &&
              state.js?.[`${jsPrefix}Canvas`] === themeValues.canvas[scale] &&
              state.js?.[`${jsPrefix}ProductFill`] === themeValues.productFill[scale] &&
              state.js?.[`${jsPrefix}Primary`] === themeValues.primary[scale],
            `${theme} consumer theme and RFC 0006 scales at ${width}px reach computed CSS, direct JS and meta`,
            JSON.stringify(state),
          );

          const jsAccent = page.getByTestId("js-accent");
          await expect(jsAccent).toHaveText(themeValues.accent);
          await page.getByTestId("consumer-clear-accent").click();
          await page.waitForFunction(
            () => document.documentElement.dataset["accent"] === undefined,
          );
          const cleared = await readColors();
          report.assert(
            cleared.accentFill === rgb(themeValues.primary[scale]),
            `${theme} consumer accent at ${width}px falls back to the primary after clearing a known choice`,
            JSON.stringify(cleared),
          );
          await expect(jsAccent).toHaveText(themeValues.primary[scale]);
          for (const [accent, expectedAccent] of [
            ["missing", themeValues.primary[scale]],
            ["default", theme === "light" ? "#125729" : "#9EE6AE"],
          ] as const) {
            await page.goto(`http://127.0.0.1:${PREVIEW_PORT}/?theme=${theme}&accent=${accent}`);
            await expect(jsAccent).toHaveText(expectedAccent);
            const selected = await readColors();
            report.assert(
              selected.accentFill === rgb(expectedAccent),
              `resolves the same accent across outputs (${theme}, ${width}px, ${accent})`,
              JSON.stringify(selected),
            );
          }
          await page.goto(`http://127.0.0.1:${PREVIEW_PORT}/?theme=${theme}&accent=cobalt`);
          const expectedCobalt =
            theme === "light"
              ? { solid: "#1F62F0", fg: "#1F62F0", contrast: "#FFFFFF" }
              : { solid: "#2C67EC", fg: "#3B78FE", contrast: "#FFFFFF" };
          await expect(jsAccent).toHaveText(expectedCobalt.solid);
          const cobalt = await readColors();
          report.assert(
            cobalt.accentFill === rgb(expectedCobalt.solid) &&
              cobalt.accentSolidFill === rgb(expectedCobalt.solid) &&
              cobalt.accentFgColor === rgb(expectedCobalt.fg) &&
              cobalt.accentContrastColor === rgb(expectedCobalt.contrast),
            `resolves split cobalt solid/fg/contrast on web (${theme}, ${width}px)`,
            JSON.stringify({ expectedCobalt, cobalt }),
          );
        }
      }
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
  report.assert(
    html.includes("document.documentElement.dataset.theme") &&
      html.includes("prefers-color-scheme"),
    "prerendered HTML contains the ThemeSync first-paint script",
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
  let manifestPath: string | undefined;
  try {
    manifestPath = createRequire(join(directory, "package.json")).resolve(
      "@qntx/ui-emoji/manifest.json",
    );
  } catch {
    manifestPath = undefined;
  }
  report.assert(manifestPath !== undefined, "the emoji manifest subpath resolves through exports");
  if (manifestPath !== undefined) {
    const manifestJson = JSON.parse(readFileSync(manifestPath, "utf8")) as {
      version?: number;
      emoji?: Record<string, { b160?: { sha256?: string } }>;
    };
    const b160Files = new Set<string>();
    for (const entry of Object.values(manifestJson.emoji ?? {})) {
      if (typeof entry.b160?.sha256 === "string") {
        b160Files.add(`${entry.b160.sha256}.webp`);
      }
    }
    const assetSet = new Set(assets);
    const matchesAssets =
      b160Files.size === assetSet.size && [...b160Files].every((file) => assetSet.has(file));
    report.assert(
      manifestJson.version === 1 && matchesAssets,
      "manifest.json version is 1 and unique b160 keys equal all 1,574 bundled assets",
      `version=${String(manifestJson.version)} b160=${b160Files.size} assets=${assetSet.size}`,
    );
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

/** The first argument Metro passes to `Uniwind.__reinit`: the exact packed stylesheet factory. */
const uniwindReinitFactory = (javaScript: string): string | undefined => {
  const marker = javaScript.indexOf("__reinit(");
  if (marker === -1) {
    return undefined;
  }
  const start = marker + "__reinit(".length;
  let depth = 1;
  let quote: string | undefined;
  let escaped = false;
  for (let index = start; index < javaScript.length; index++) {
    const ch = javaScript[index]!;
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
    } else if (ch === "(" || ch === "[" || ch === "{") {
      depth++;
    } else if (ch === ")" || ch === "]" || ch === "}") {
      depth--;
      if (depth === 0) {
        return undefined;
      }
    } else if (ch === "," && depth === 1) {
      return javaScript.slice(start, index).trim();
    }
  }
  return undefined;
};

const writePackedUniwindFactories = (
  directory: string,
  factories: Readonly<Record<"iOS" | "Android", string>>,
): void => {
  writeFileSync(
    join(directory, "runtime", "packed-uniwind.ts"),
    `export const packedUniwindFactories = ${JSON.stringify(factories, null, 2)} as const;\n`,
  );
};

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
    ...runExpoPart("packed Uniwind runtime fixture", (check) => {
      const factories = {} as Record<"iOS" | "Android", string>;
      for (const platform of ["iOS", "Android"] as const) {
        const dist = join(directory, platform === "iOS" ? "dist-ios" : "dist-android");
        const factory = uniwindReinitFactory(bundleJavaScript(dist));
        check(
          factory !== undefined,
          `${platform} bundle exposes the exact Uniwind stylesheet factory passed to __reinit`,
        );
        if (factory !== undefined) {
          factories[platform] = factory;
        }
      }
      if (factories.iOS !== undefined && factories.Android !== undefined) {
        writePackedUniwindFactories(directory, factories);
      }
    }),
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
    ...runExpoPart("uses platform type on native hosts", (check) => {
      const test = execute(["bun", "run", "test:uniwind", "--", "--runInBand"], directory);
      check(
        test.code === 0,
        `the packed Uniwind stylesheet resolves through the real native runtime on both platforms and appearances (exit ${test.code})`,
        tail(test.output),
      );
    }),
  );

  if (failures.length > 0) {
    throw new Error(`expo: ${failures.length} assertion(s) failed`);
  }
};

const testEmojiSubpaths = (
  packPaths: { readonly ui: string; readonly tokens: string; readonly emoji: string },
  temporaryRoot: string,
): void => {
  const report = new FixtureReporter("emoji");
  const directory = mkdtempSync(join(temporaryRoot, "emoji-"));
  const manifest = {
    name: "qntx-consumer-emoji",
    version: "0.0.0",
    private: true,
    type: "module",
    scripts: {
      build: "vite build",
      typecheck: "tsc --noEmit",
    },
    dependencies: {
      "@qntx/ui": `file:${packPaths.ui}`,
      "@qntx/ui-emoji": `file:${packPaths.emoji}`,
      "@qntx/ui-tokens": `file:${packPaths.tokens}`,
      react: "19.3.1",
      "react-dom": "19.3.1",
    },
    devDependencies: {
      "@types/react": "19.3.4",
      "@types/react-dom": "19.3.0",
      "@vitejs/plugin-react": "6.4.0",
      typescript: "7.1.2",
      vite: "8.3.8",
    },
    overrides: {
      "@qntx/ui": `file:${packPaths.ui}`,
      "@qntx/ui-emoji": `file:${packPaths.emoji}`,
      "@qntx/ui-tokens": `file:${packPaths.tokens}`,
    },
  };
  writeFileSync(join(directory, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(
    join(directory, "tsconfig.json"),
    `${JSON.stringify(
      {
        compilerOptions: {
          target: "ES2023",
          lib: ["ES2023", "DOM"],
          module: "ESNext",
          moduleResolution: "bundler",
          jsx: "react-jsx",
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        include: ["src"],
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(
    join(directory, "vite.config.ts"),
    'import react from "@vitejs/plugin-react";\nimport { defineConfig } from "vite";\nexport default defineConfig({ plugins: [react()] });\n',
  );
  writeFileSync(
    join(directory, "index.html"),
    '<!doctype html><html lang="en"><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>\n',
  );
  mkdirSync(join(directory, "src"), { recursive: true });
  writeFileSync(
    join(directory, "src", "main.tsx"),
    [
      'import { createRoot } from "react-dom/client";',
      'import { Emoji, EmojiAlt, EmojiAssetsProvider, EmojiImage, EmojiText } from "@qntx/ui/emoji";',
      'import { createUnicodeEmojiSource, EmojiPicker } from "@qntx/ui/emoji-picker";',
      'import type { EmojiPickerStrings } from "@qntx/ui/emoji-picker";',
      "const strings: EmojiPickerStrings = {",
      '  searchLabel: "Search", searchPlaceholder: "Search", clearSearch: "Clear", recent: "Recent",',
      '  categoriesLabel: "Categories", sourceTabsLabel: "Sources", skinToneLabel: "Skin tone",',
      '  resultsLabel: "Results", emptyTitle: "None",',
      '  categories: { smileys: "S", people: "P", animals: "A", food: "F", travel: "T", activities: "Ac", objects: "O", symbols: "Sy", flags: "Fl" },',
      '  skinTones: { default: "D", "1f3fb": "1", "1f3fc": "2", "1f3fd": "3", "1f3fe": "4", "1f3ff": "5" },',
      "};",
      'const unicode = createUnicodeEmojiSource({ locale: "en", strings });',
      'const root = document.querySelector("#root");',
      "if (root !== null) {",
      "  createRoot(root).render(",
      "    <EmojiAssetsProvider value={{ still: () => undefined, animated: () => undefined }}>",
      '      <Emoji glyph="😀" alt="smile" />',
      '      <EmojiImage src={undefined} alt=":missing:" />',
      '      <EmojiAlt alt=":alt:" />',
      '      <EmojiText parts={[{ type: "text", text: "ok" }]} />',
      "      <EmojiPicker.Root sources={[unicode]} strings={strings} onSelect={() => undefined}>",
      "        <EmojiPicker.Header><EmojiPicker.Search /><EmojiPicker.SkinTone /></EmojiPicker.Header>",
      "        <EmojiPicker.Tabs /><EmojiPicker.Grid />",
      "      </EmojiPicker.Root>",
      "    </EmojiAssetsProvider>,",
      "  );",
      "}",
    ].join("\n"),
  );
  requireSuccess(execute(["bun", "install"], directory), "emoji consumer install");
  requireSuccess(execute(["bun", "run", "typecheck"], directory), "emoji consumer typecheck");
  report.assert(
    true,
    "@qntx/ui/emoji and @qntx/ui/emoji-picker typecheck with @qntx/ui-emoji installed",
  );
  requireSuccess(execute(["bun", "run", "build"], directory), "emoji consumer build");
  report.assert(true, "@qntx/ui/emoji and @qntx/ui/emoji-picker build with Vite");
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
    if (selected === undefined || selected === "vite") {
      try {
        testEmojiSubpaths(packs, temporaryRoot);
        console.log("0 emoji: all assertions passed");
      } catch (error) {
        console.error(`1 emoji: ${error instanceof Error ? error.message : String(error)}`);
        results.push({ fixture: "vite", code: 1 });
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

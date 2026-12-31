import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const fixture = resolve(process.argv[2] ?? process.cwd());
const broken = process.argv.includes("--broken");
const require = createRequire(join(fixture, "package.json"));
const buildPath = pathToFileURL(require.resolve("@qntx/ui-tokens/build")).href;
const { core, emitModule, emitTailwindCss, emitUniwindCss, extendTokens } = await import(buildPath);

// The fictional consumer theme copied into docs/tokens.mdx: it starts from the complete default
// table, then replaces one role, the card radius and both font stacks. Additive product keys stay
// outside the theme and are collision-checked against it.
const theme = {
  ...core.theme,
  colors: {
    ...core.theme.colors,
    primary: { light: "#5936B8", dark: "#C7B8FF" },
    "bg.canvas": {
      light: { web: "#F7F4EE", native: "#F5F1EA" },
      dark: { web: "#101614", native: "#0D120F" },
    },
  },
  wide: {
    light: { "bg.canvas": "#FFFFFF", primary: "#262626" },
    dark: { "bg.canvas": "#171717", primary: "#E5E5E5" },
  },
  accents: {
    copper: { light: "#8A4B16", dark: "#F2A35E" },
    default: { light: "#125729", dark: "#9EE6AE" },
    cobalt: {
      light: { solid: "#1F62F0", contrast: "#FFFFFF" },
      dark: { solid: "#2C67EC", contrast: "#FFFFFF" },
    },
  },
  radii: { ...core.theme.radii, card: 18 },
  fontFamily: {
    sans: { stack: "system-ui, sans-serif", fallback: null },
    mono: { stack: "ui-monospace, monospace", fallback: null },
  },
  nativeFontFamily: {
    sans: { ios: "Helvetica Neue", android: "sans-serif-medium" },
    mono: { ios: "Courier", android: "monospace" },
  },
};
if (broken) {
  delete theme.colors["bg.canvas"];
}

const tokens = extendTokens(core, {
  theme,
  colors: {
    product: { light: "#5936B8", dark: "#C7B8FF" },
    productFill: { light: "#F0EAFF", dark: "#241647" },
  },
  wide: { light: { productFill: "#FFFFFF" }, dark: { productFill: "#171717" } },
  contrast: [["product", "productFill", 4.5]],
});

const moduleSource = emitModule(tokens, "extension");
const webSource = emitTailwindCss(tokens, "extension");
const nativeSource = emitUniwindCss(tokens, "extension");
const output = join(fixture, "src", "generated");
mkdirSync(output, { recursive: true });
writeFileSync(join(output, "theme.ts"), moduleSource);
writeFileSync(join(output, "theme.css"), webSource);
writeFileSync(join(output, "native.css"), nativeSource);

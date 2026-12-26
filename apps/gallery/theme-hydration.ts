import { createElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";

import { ThemeSync } from "@qntx/ui";
import { accents, breakpoints, colors } from "@qntx/ui-tokens";
import { core, emitTailwindCss, extendTokens } from "@qntx/ui-tokens/build";

const theme = {
  ...core.theme,
  colors: { ...core.theme.colors, "bg.canvas": { light: "#F7F4EE", dark: "#101614" } },
  accents: { ...accents, copper: { light: "#8A4B16", dark: "#F2A35E" } },
  wide: {
    light: { "bg.canvas": "#FFFFFF", primary: "#262626" },
    dark: { "bg.canvas": "#171717", primary: "#E5E5E5" },
  },
};

const tokens = {
  colors: {
    ...colors,
    web: {
      light: { ...colors.web.light, "bg.canvas": theme.colors["bg.canvas"].light },
      dark: { ...colors.web.dark, "bg.canvas": theme.colors["bg.canvas"].dark },
    },
  },
  wide: theme.wide,
  accents: theme.accents,
  breakpoints,
};

function root(accent: string | undefined) {
  return createElement(ThemeSync, {
    theme: "system",
    accent,
    textSize: "larger",
    tokens,
    onApplied: () => {
      document.body.id = "hydrated";
    },
  });
}

export function serverTheme(accent: string | undefined): string {
  const css = emitTailwindCss(extendTokens(core, { theme }), "extension");
  return `<style>${css}</style><div id="theme-root">${renderToString(root(accent))}</div>`;
}

if (globalThis.document !== undefined) {
  const container = document.querySelector("#theme-root");
  if (container === null) {
    throw new Error("Missing server theme");
  }
  const { choice } = document.body.dataset;
  hydrateRoot(container, root(choice));
}

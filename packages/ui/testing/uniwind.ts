// Shared jest stand-in for uniwind: the real module resolves classes through a native theme
// runtime jest never initializes, so colour utilities would come back as empty styles. Resolve
// bg-*/text-*/border-* (with optional /alpha) against the generated light-scheme tokens instead;
// anything else yields no style keys, matching uniwind's answer for a class it cannot resolve.
import { colors } from "@qntx/ui-tokens";

import { colorRoles } from "../src/generated/tokens.gen";
import { withAlpha } from "../src/primitives/alpha";

const COLOR_PROPS: Record<string, string> = {
  bg: "backgroundColor",
  border: "borderColor",
  text: "color",
};

/** Light-theme extension colours, keyed like the module `emitModule` writes (`productFill`). */
export type UniwindMockThemeColors = Readonly<Record<string, string>>;

export type UniwindMock = {
  readonly useResolveClassNames: (className: string) => Record<string, unknown>;
  readonly useUniwind: () => { theme: "light" };
  readonly withUniwind: <T>(component: T) => T;
  readonly Uniwind: {
    readonly setTheme: (theme: string) => void;
    readonly updateCSSVariables: (theme: string, variables: Record<string, string>) => void;
  };
  readonly ScopedTheme: (props: { theme: string; children?: unknown }) => unknown;
};

/**
 * The jest `uniwind` module with a product's extension colours layered over the core light theme.
 * Map `uniwind` to a small consumer shim when a product has its own tokens:
 *
 * ```ts
 * import { createUniwindMock } from "@qntx/ui/testing/uniwind";
 * import { colors } from "../generated/theme.gen";
 *
 * export const { useResolveClassNames, useUniwind, withUniwind, Uniwind, ScopedTheme } =
 *   createUniwindMock(colors.native.light);
 * ```
 */
export function createUniwindMock(extensionLightColors: UniwindMockThemeColors = {}): UniwindMock {
  const hasExplicitAccentFg = Object.hasOwn(extensionLightColors, "accent.fg");
  const lightColors: UniwindMockThemeColors = Object.fromEntries([
    ...Object.entries(colorRoles).map(([stem, role]) => [stem, colors.native.light[role]] as const),
    ...Object.entries(extensionLightColors).flatMap(([role, value]) => {
      const stem = role
        .replaceAll(".", "-")
        .replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      if (role === "accent.solid") {
        return hasExplicitAccentFg
          ? ([
              ["accent", value],
              [stem, value],
            ] as const)
          : ([
              ["accent", value],
              [stem, value],
              ["accent-fg", value],
            ] as const);
      }
      return [[stem, value]] as const;
    }),
  ]);

  return {
    useResolveClassNames: (className: string): Record<string, unknown> => {
      const style: Record<string, unknown> = {};
      for (const cls of className.split(/\s+/u)) {
        const match = /^(bg|border|text)-([\w-]+?)(?:\/(\d+))?$/u.exec(cls);
        if (match === null) {
          continue;
        }
        const stem = match[2] ?? "";
        const prop = COLOR_PROPS[match[1] ?? ""];
        if (prop === undefined) {
          continue;
        }
        const color =
          match[1] === "text" && stem === "accent"
            ? (lightColors["accent-fg"] ?? lightColors["accent"])
            : lightColors[stem];
        if (color === undefined) {
          continue;
        }
        style[prop] = match[3] === undefined ? color : withAlpha(color, Number(match[3]) / 100);
      }
      return style;
    },

    useUniwind: (): { theme: "light" } => ({ theme: "light" }),

    withUniwind: <T>(component: T): T => component,

    Uniwind: {
      setTheme: (_theme: string): void => undefined,
      updateCSSVariables: (_theme: string, _variables: Record<string, string>): void => undefined,
    },

    /** Scoped themes only swap tokens at runtime; the jest stand-in renders the subtree as is. */
    ScopedTheme: ({ children }: { theme: string; children?: unknown }): unknown => children,
  };
}

const coreMock = createUniwindMock();

export function useResolveClassNames(className: string): Record<string, unknown> {
  return coreMock.useResolveClassNames(className);
}

export function useUniwind(): { theme: "light" } {
  return coreMock.useUniwind();
}

export function withUniwind<T>(component: T): T {
  return coreMock.withUniwind(component);
}

// oxlint-disable-next-line eslint/prefer-destructuring -- API Extractor cannot follow a destructured export
export const Uniwind = coreMock.Uniwind;

export function ScopedTheme(input: { theme: string; children?: unknown }): unknown {
  return coreMock.ScopedTheme(input);
}

// Shared jest stand-in for uniwind: the real module resolves classes through a native theme
// runtime jest never initializes, so colour utilities would come back as empty styles. Resolve
// bg-*/text-*/border-* (with optional /alpha) against the generated light-scheme tokens instead;
// anything else yields no style keys, matching uniwind's answer for a class it cannot resolve.
import { createElement } from "react";
import type { ComponentType, ReactElement } from "react";

import { colors } from "@qntx/ui-tokens";

import { withAlpha } from "../src/primitives/alpha";

const COLOR_PROPS: Record<string, string> = {
  bg: "backgroundColor",
  border: "borderColor",
  text: "color",
};

const token = (name: string): string | undefined => {
  const camel = name.replaceAll(/-([a-z])/g, (_match, char: string) => char.toUpperCase());
  return (colors.light as Record<string, string>)[camel];
};

const resolveClassNames = (className: string): Record<string, unknown> => {
  const style: Record<string, unknown> = {};
  for (const cls of className.split(/\s+/u)) {
    const match = /^(bg|border|text)-([\w-]+?)(?:\/(\d+))?$/u.exec(cls);
    if (match === null) {
      continue;
    }
    const color = token(match[2] ?? "");
    if (color === undefined) {
      continue;
    }
    const prop = COLOR_PROPS[match[1] ?? ""];
    if (prop === undefined) {
      continue;
    }
    style[prop] = match[3] === undefined ? color : withAlpha(color, Number(match[3]) / 100);
  }
  return style;
};

export function useResolveClassNames(className: string): Record<string, unknown> {
  return resolveClassNames(className);
}

export function useUniwind(): { theme: "light" } {
  return { theme: "light" };
}

type WithUniwindOptions = Record<
  string,
  {
    fromClassName: string;
    styleProperty?: string;
  }
>;

const classToStyle = (prop: string): string =>
  prop === "className" ? "style" : prop.replace("ClassName", "Style");

const isClassProperty = (prop: string): boolean =>
  prop === "className" || prop.endsWith("ClassName");

const isStyleProperty = (prop: string): boolean => prop === "style" || prop.endsWith("Style");

const isProps = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export function withUniwind(
  component: ComponentType<unknown>,
  options?: WithUniwindOptions,
): ComponentType<unknown> {
  const Wrapped = (input: unknown): ReactElement => {
    const props = isProps(input) ? input : {};
    const generatedProps: Record<string, unknown> = {};
    if (options === undefined) {
      for (const [propName, propValue] of Object.entries(props)) {
        if (isClassProperty(propName) && typeof propValue === "string") {
          const styleProp = classToStyle(propName);
          const generatedValue = generatedProps[styleProp];
          const generated = Array.isArray(generatedValue) ? generatedValue : [];
          generated[0] = resolveClassNames(propValue);
          generatedProps[styleProp] = generated;
        }
        if (isStyleProperty(propName) && propValue !== undefined) {
          const generatedValue = generatedProps[propName];
          const generated = Array.isArray(generatedValue) ? generatedValue : [];
          generated[1] = propValue;
          generatedProps[propName] = generated;
        }
      }
    } else {
      for (const [propName, option] of Object.entries(options)) {
        const className = props[option.fromClassName];
        if (typeof className !== "string" || props[propName] !== undefined) {
          continue;
        }
        const styles = resolveClassNames(className);
        generatedProps[propName] =
          option.styleProperty === undefined ? styles : styles[option.styleProperty];
      }
    }
    return createElement(component, { ...props, ...generatedProps });
  };
  return Wrapped;
}

export const Uniwind = {
  setTheme: (_theme: string): void => undefined,
  updateCSSVariables: (_theme: string, _variables: Record<string, string>): void => undefined,
};

/** Scoped themes only swap tokens at runtime; the jest stand-in renders the subtree as is. */
export function ScopedTheme({ children }: { theme: string; children?: unknown }): unknown {
  return children;
}

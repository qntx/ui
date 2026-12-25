import { renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Platform } from "react-native";
import { ScopedTheme, Uniwind, useResolveClassNames } from "uniwind";

import { packedUniwindFactories } from "./packed-uniwind";

type PlatformName = keyof typeof packedUniwindFactories;
type RuntimeFactory = (runtime: unknown) => unknown;
type Reinit = (factory: RuntimeFactory, themes: string[]) => void;

const initializePackedRuntime = (platform: PlatformName): void => {
  // oxlint-disable-next-line eslint/no-new-func, typescript/no-implied-eval -- executes the exact Metro artifact instead of a copied stylesheet
  const factory = new Function(`return (${packedUniwindFactories[platform]});`)() as RuntimeFactory;
  const reinit = Reflect.get(Uniwind, "__reinit") as Reinit;
  const originalOS = Platform.OS;
  Platform.OS = platform === "iOS" ? "ios" : "android";
  try {
    reinit(factory, ["light", "dark"]);
  } finally {
    Platform.OS = originalOS;
  }
};

const resolveClasses = async (
  className: string,
  theme: "light" | "dark",
  wrapper?: (input: { children: ReactNode }) => ReactNode,
): Promise<Record<string, unknown>> => {
  Uniwind.setTheme(theme);
  const hook = await renderHook(
    () => useResolveClassNames(className),
    wrapper === undefined ? undefined : { wrapper },
  );
  const styles = { ...hook.result.current };
  await hook.unmount();
  return styles;
};

const nestedLightInDark = ({ children }: { children: ReactNode }): ReactNode => (
  <ScopedTheme theme="dark">
    <ScopedTheme theme="light">{children}</ScopedTheme>
  </ScopedTheme>
);

test.each(["iOS", "Android"] as const)(
  "resolves the packed %s stylesheet through the real Uniwind runtime",
  async (platform) => {
    initializePackedRuntime(platform);
    const fontFamily = platform === "iOS" ? "Helvetica Neue" : "sans-serif-medium";

    expect(await resolveClasses("bg-base rounded-card font-sans", "light")).toStrictEqual({
      backgroundColor: "#f5f1ea",
      borderRadius: 18,
      fontFamily,
    });
    expect(await resolveClasses("bg-card", "light")).toStrictEqual({
      backgroundColor: "#ffffff",
    });
    expect(await resolveClasses("bg-product-fill text-product", "light")).toStrictEqual({
      backgroundColor: "#f0eaff",
      color: "#5936b8",
    });

    expect(await resolveClasses("bg-base rounded-card font-sans", "dark")).toStrictEqual({
      backgroundColor: "#0d120f",
      borderRadius: 18,
      fontFamily,
    });
    expect(await resolveClasses("bg-card", "dark")).toStrictEqual({
      backgroundColor: "#171717",
    });
    expect(await resolveClasses("bg-product-fill text-product", "dark")).toStrictEqual({
      backgroundColor: "#241647",
      color: "#c7b8ff",
    });

    expect(await resolveClasses("bg-base text-product", "dark", nestedLightInDark)).toStrictEqual({
      backgroundColor: "#f5f1ea",
      color: "#5936b8",
    });

    Uniwind.updateCSSVariables("light", { "--color-accent": "#8a4b16" });
    expect(await resolveClasses("bg-accent", "light")).toStrictEqual({
      backgroundColor: "#8a4b16",
    });
  },
);

import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vite-plus/test";

import { NavigationContext, useNavigation } from "./navigation";
import type { Navigation } from "./navigation";

function Probe(): ReactElement {
  const navigation = useNavigation();
  return <span data-testid="probe">{String(navigation.canGoBack())}</span>;
}

describe("useNavigation (web)", () => {
  it("returns the provided navigation implementation", () => {
    const navigation: Navigation = {
      push: () => undefined,
      replace: () => undefined,
      setSearch: () => undefined,
      back: () => undefined,
      canGoBack: () => true,
      preload: () => undefined,
      home: () => undefined,
      pushOverlay: () => () => undefined,
    };
    render(
      <NavigationContext value={navigation}>
        <Probe />
      </NavigationContext>,
    );
    expect(screen.getByTestId("probe").textContent).toBe("true");
  });

  it("throws a clear error outside a provider", () => {
    expect(() => render(<Probe />)).toThrow(
      "useNavigation() must be used inside a <NavigationContext> provider",
    );
  });
});

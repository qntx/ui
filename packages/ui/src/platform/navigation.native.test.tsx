import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { NavigationContext, useNavigation } from "./navigation";
import type { Navigation } from "./navigation";

function Probe(): ReactElement {
  const navigation = useNavigation();
  return <Text testID="probe">{String(navigation.canGoBack())}</Text>;
}

describe("useNavigation (native)", () => {
  it("returns the provided navigation implementation", async () => {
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
    await render(
      <NavigationContext value={navigation}>
        <Probe />
      </NavigationContext>,
    );
    expect(screen.getByTestId("probe")).toHaveTextContent("true");
  });

  it("throws a clear error outside a provider", async () => {
    await expect(async () => render(<Probe />)).rejects.toThrow(
      "useNavigation() must be used inside a <NavigationContext> provider",
    );
  });
});

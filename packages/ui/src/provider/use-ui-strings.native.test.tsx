import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { cleanup, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Text } from "react-native";

import { testStrings } from "../../test-support/strings";
import { Spinner } from "../primitives/spinner";
import { useUiStrings } from "./ui-hooks";
import { UiProvider } from "./ui-provider";

afterEach(async () => {
  await cleanup();
});

function StringsProbe(): ReactElement {
  const strings = useUiStrings();
  return <Text>{strings.close}</Text>;
}

describe("useUiStrings (native)", () => {
  it("throws when called outside UiProvider", async () => {
    const errorSpy = jest.spyOn(console, "error").mockReturnValue(undefined);
    try {
      await expect(render(<StringsProbe />)).rejects.toThrow(/UiProvider/);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("throws when Spinner renders outside UiProvider", async () => {
    const errorSpy = jest.spyOn(console, "error").mockReturnValue(undefined);
    try {
      await expect(render(<Spinner />)).rejects.toThrow(/UiProvider/);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("returns the supplied strings inside UiProvider", async () => {
    await render(
      <UiProvider strings={testStrings}>
        <StringsProbe />
      </UiProvider>,
    );
    expect(screen.getByText(testStrings.close)).toBeOnTheScreen();
  });
});

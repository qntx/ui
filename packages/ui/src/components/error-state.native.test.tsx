import { afterEach, describe, expect, it } from "@jest/globals";
import { cleanup, render, screen, within } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { ErrorState } from "./error-state";

afterEach(async () => {
  await cleanup();
});

async function renderUI(ui: ReactElement): Promise<void> {
  await render(<UiProvider strings={testStrings}>{ui}</UiProvider>);
}

describe("ErrorState accessibility (native)", () => {
  it("announces the title and message without swallowing the actions", async () => {
    await renderUI(
      <ErrorState
        title="Could not load"
        message="The relay is offline."
        retryLabel="Reload"
        onRetry={() => undefined}
        onCopyDetails={() => undefined}
      />,
    );
    const alert = screen.getByRole("alert");
    expect(within(alert).getByText("Could not load")).toBeOnTheScreen();
    expect(within(alert).getByText("The relay is offline.")).toBeOnTheScreen();
    expect(within(alert).queryByRole("button")).toBeNull();
    expect(screen.getByRole("button", { name: "Reload" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Copy details" })).toBeOnTheScreen();
  });

  it("announces the default title when there is no message", async () => {
    await renderUI(<ErrorState />);
    expect(within(screen.getByRole("alert")).getByText("Something went wrong")).toBeOnTheScreen();
  });
});

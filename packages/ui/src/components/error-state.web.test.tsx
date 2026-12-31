import { render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { ErrorState } from "./error-state";

function renderUI(ui: ReactElement): ReturnType<typeof render> {
  return render(<UiProvider strings={testStrings}>{ui}</UiProvider>);
}

describe("ErrorState accessibility (web)", () => {
  it("announces the title and message without swallowing the actions", () => {
    renderUI(
      <ErrorState
        title="Could not load"
        message="The relay is offline."
        onRetry={vi.fn()}
        onCopyDetails={vi.fn()}
      />,
    );
    const alert = screen.getByRole("alert");
    expect(within(alert).getByText("Could not load")).toBeDefined();
    expect(within(alert).getByText("The relay is offline.")).toBeDefined();
    expect(within(alert).queryByRole("button")).toBeNull();
    expect(alert.contains(screen.getByRole("button", { name: "Retry" }))).toBe(false);
    expect(alert.contains(screen.getByRole("button", { name: "Copy details" }))).toBe(false);
  });

  it("announces the default title when there is no message", () => {
    renderUI(<ErrorState />);
    const alert = screen.getByRole("alert");
    expect(within(alert).getByText("Something went wrong")).toBeDefined();
  });
});

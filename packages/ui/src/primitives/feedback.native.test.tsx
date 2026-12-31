import { afterEach, describe, expect, it } from "@jest/globals";
import { cleanup, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { Glass } from "./glass";
import { Skeleton } from "./skeleton";
import { Spinner } from "./spinner";
import { Text } from "./text";

afterEach(async () => {
  await cleanup();
});

async function renderUI(ui: ReactElement): Promise<void> {
  await render(<UiProvider strings={testStrings}>{ui}</UiProvider>);
}

describe("Spinner (native)", () => {
  it("exposes progressbar semantics with a default label", async () => {
    await renderUI(<Spinner />);
    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
  });

  it("accepts a custom label and color", async () => {
    await renderUI(<Spinner accessibilityLabel="Posting" colorClassName="text-white" />);
    expect(screen.getByLabelText("Posting")).toBeOnTheScreen();
  });
});

describe("Glass (native)", () => {
  it("renders its children inside the blur surface", async () => {
    await renderUI(
      <Glass>
        <Text>glassy</Text>
      </Glass>,
    );
    expect(screen.getByText("glassy")).toBeOnTheScreen();
  });
});

describe("Skeleton (native)", () => {
  it("renders without crashing", async () => {
    await renderUI(<Skeleton className="h-4 w-12" />);
    expect(screen.toJSON()).not.toBeNull();
  });
});

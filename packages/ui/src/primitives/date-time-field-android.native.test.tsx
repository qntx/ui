import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { DateTimeField } from "./date-time-field.android";

jest.mock("uniwind", () => jest.requireActual("../../testing/uniwind"));

// jest-expo resolves `./date-time-field` to the iOS branch, so the Android field row is imported
// by its explicit platform file.
describe("DateTimeField (android)", () => {
  it("floors the field row with min-h so a wrapped value can grow it", async () => {
    await render(
      <UiProvider strings={testStrings}>
        <DateTimeField
          value={new Date(2030, 5, 15, 12, 30, 0, 0)}
          onChange={() => undefined}
          accessibilityLabel="End time"
          testID="field"
        />
      </UiProvider>,
    );
    const className = screen.getByTestId("field").props["className"] as string;
    expect(className).not.toMatch(/(^|\s)h-(\d|\[)/);
    expect(className).toContain("min-h-12");
  });
});

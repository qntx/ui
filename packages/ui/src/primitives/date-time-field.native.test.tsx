import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { DateTimeField } from "./date-time-field";

// jest-expo renders the iOS branch; the stub advances the selection one hour per press.
const AT = new Date(2030, 5, 15, 12, 30, 0, 0);
const MIN = new Date(2030, 5, 15, 8, 0, 0, 0);

describe("DateTimeField (native)", () => {
  it("maps to the SwiftUI DatePicker with date+hourAndMinute and the minimum as range.start", async () => {
    await render(
      <DateTimeField
        value={AT}
        onChange={() => undefined}
        minimumDate={MIN}
        accessibilityLabel="End time"
        testID="field"
      />,
    );
    const picker = screen.getByTestId("field");
    expect(picker).toHaveProp("accessibilityLabel", "End time");
    expect(picker).toHaveProp("accessibilityValue", {
      text: `components:date+hourAndMinute min:${MIN.toISOString()}`,
    });
  });

  it("reports picker changes as Dates", async () => {
    const onChange = jest.fn();
    await render(
      <DateTimeField value={AT} onChange={onChange} accessibilityLabel="End time" testID="field" />,
    );
    await fireEvent.press(screen.getByTestId("field"));
    expect(onChange).toHaveBeenCalledWith(new Date(AT.getTime() + 3_600_000));
  });
});

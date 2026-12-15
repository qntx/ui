import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { DateTimeField } from "./date-time-field";

// Local noon — timezone-proof assertions on the input's wall-time format.
const AT = new Date(2030, 5, 15, 12, 30, 0, 0);

describe("DateTimeField (web)", () => {
  it("renders a datetime-local input with the value and minimum", () => {
    render(
      <DateTimeField
        value={AT}
        onChange={() => undefined}
        minimumDate={new Date(2030, 5, 15, 8, 0)}
        accessibilityLabel="End time"
        testID="field"
      />,
    );
    const input = screen.getByTestId<HTMLInputElement>("field");
    expect(input.type).toBe("datetime-local");
    expect(input.value).toBe("2030-06-15T12:30");
    expect(input.min).toBe("2030-06-15T08:00");
    expect(input.getAttribute("aria-label")).toBe("End time");
  });

  it("reports picked wall times as Dates in the local zone", () => {
    const onChange = vi.fn();
    render(<DateTimeField value={AT} onChange={onChange} accessibilityLabel="End time" />);
    fireEvent.change(screen.getByLabelText("End time"), {
      target: { value: "2030-06-20T09:15" },
    });
    const picked = onChange.mock.calls[0]?.[0] as Date;
    expect(picked.getFullYear()).toBe(2030);
    expect(picked.getMonth()).toBe(5);
    expect(picked.getDate()).toBe(20);
    expect(picked.getHours()).toBe(9);
    expect(picked.getMinutes()).toBe(15);
  });

  it("keeps the value when the field is cleared mid-edit", () => {
    const onChange = vi.fn();
    render(<DateTimeField value={AT} onChange={onChange} accessibilityLabel="End time" />);
    fireEvent.change(screen.getByLabelText("End time"), { target: { value: "" } });
    expect(onChange).not.toHaveBeenCalled();
  });
});

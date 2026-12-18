import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { TextField } from "./text-field";

describe("TextField multiline (web)", () => {
  it("renders a single input row by default and a textarea when multiline", () => {
    const { container, rerender } = render(
      <TextField value="" onChangeText={() => undefined} label="Name" />,
    );
    expect(container.querySelector("input")).not.toBeNull();
    expect(container.querySelector("textarea")).toBeNull();

    rerender(<TextField value="" onChangeText={() => undefined} label="Bio" multiline />);
    expect(container.querySelector("textarea")).not.toBeNull();
    expect(container.querySelector("input")).toBeNull();
  });

  it("renders trailing content inside a single-line field and reserves its width", () => {
    const { container } = render(
      <TextField
        value=""
        onChangeText={() => undefined}
        label="Recipient"
        trailing={<button type="button">Paste</button>}
      />,
    );
    expect(screen.getByRole("button", { name: "Paste" })).toBeDefined();
    expect(container.querySelector("input")?.className).toContain("pe-12");
    const label = screen.getByText("Recipient");
    expect(label.className).toContain("inset-e-12");
    expect(label.className).toContain("truncate");
  });
});

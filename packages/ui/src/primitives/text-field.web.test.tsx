import { render } from "@testing-library/react";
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
});

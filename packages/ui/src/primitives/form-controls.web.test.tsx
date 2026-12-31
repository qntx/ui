import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { Checkbox } from "./checkbox";
import { Slider } from "./slider";
import { Switch } from "./switch";

describe("Switch (web)", () => {
  it("toggles and reports the new value", () => {
    const onValueChange = vi.fn();
    render(<Switch value={false} onValueChange={onValueChange} label="Notifications" />);
    const control = screen.getByRole("switch", { name: "Notifications" });
    expect(control.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(control);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it("respects disabled", () => {
    const onValueChange = vi.fn();
    render(<Switch value={false} onValueChange={onValueChange} label="N" disabled />);
    fireEvent.click(screen.getByRole("switch"));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("shows a visible off-state track and contrasting thumb", () => {
    render(<Switch value={false} onValueChange={vi.fn()} label="N" />);
    const control = screen.getByRole("switch");
    // The off track must contrast with the page (a transparent track once failed this).
    expect(control.className).toContain("bg-line-strong");
    expect(control.className).not.toContain("bg-transparent");
    const thumb = control.querySelector("[class*='rounded-full']");
    expect(thumb?.className).toContain("bg-accent-contrast");
  });
});

describe("Checkbox (web)", () => {
  it("toggles and reports the new value", () => {
    const onValueChange = vi.fn();
    render(<Checkbox value={false} onValueChange={onValueChange} label="Remember me" />);
    const control = screen.getByRole("checkbox", { name: "Remember me" });
    expect(control.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(control);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});

describe("Slider (web)", () => {
  it("exposes slider semantics and value", () => {
    render(<Slider value={50} onValueChange={() => undefined} min={0} max={100} label="Volume" />);
    const slider = screen.getByRole("slider", { name: "Volume" });
    expect(slider.getAttribute("aria-valuenow")).toBe("50");
    expect(slider.getAttribute("min")).toBe("0");
    expect(slider.getAttribute("max")).toBe("100");
  });

  it("changes value with arrow keys", () => {
    const onValueChange = vi.fn();
    render(<Slider value={50} onValueChange={onValueChange} min={0} max={100} label="V" />);
    const slider = screen.getByRole("slider");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(onValueChange).toHaveBeenCalled();
  });
});

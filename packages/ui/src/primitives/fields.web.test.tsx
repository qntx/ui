import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";

import { TextArea } from "./text-area";
import { TextField } from "./text-field";

describe("TextField (web)", () => {
  it("wires the label, value, and change events", () => {
    const onChangeText = vi.fn();
    render(<TextField value="hi" onChangeText={onChangeText} label="Name" />);
    const input = screen.getByLabelText("Name");
    expect((input as HTMLInputElement).value).toBe("hi");
    fireEvent.change(input, { target: { value: "hello" } });
    expect(onChangeText).toHaveBeenCalledWith("hello");
  });

  it("shows the error and marks the control invalid", () => {
    render(<TextField value="" onChangeText={() => undefined} label="Bio" error="Required" />);
    const input = screen.getByLabelText("Bio");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Required")).not.toBeNull();
    const describedBy = input.getAttribute("aria-describedby");
    expect(describedBy).not.toBeNull();
    expect(document.querySelector(`[id="${describedBy}"]`)?.textContent).toContain("Required");
  });

  it("renders the character counter when maxLength is set", () => {
    render(<TextField value="abc" onChangeText={() => undefined} label="Bio" maxLength={10} />);
    expect(screen.getByText("3/10")).not.toBeNull();
  });

  it("shows the hint under the field until there is an error", () => {
    const view = render(
      <TextField
        value=""
        onChangeText={() => undefined}
        label="Bio"
        hint="Shown on your profile"
      />,
    );
    expect(screen.getByText("Shown on your profile")).not.toBeNull();
    view.rerender(
      <TextField
        value=""
        onChangeText={() => undefined}
        label="Bio"
        hint="Shown on your profile"
        error="Required"
      />,
    );
    expect(screen.queryByText("Shown on your profile")).toBeNull();
    expect(screen.getByText("Required")).not.toBeNull();
  });

  it("counts only a limited field that has text", () => {
    const view = render(
      <TextField value="" onChangeText={() => undefined} label="Bio" maxLength={10} />,
    );
    expect(screen.queryByTestId("field-counter")).toBeNull();
    view.rerender(<TextField value="a" onChangeText={() => undefined} label="Bio" />);
    expect(screen.queryByTestId("field-counter")).toBeNull();
  });

  it("shows the counter only once the value reaches counterFrom", () => {
    const view = render(
      <TextField
        value="abc"
        onChangeText={() => undefined}
        label="Bio"
        maxLength={10}
        counterFrom={8}
      />,
    );
    expect(screen.queryByTestId("field-counter")).toBeNull();
    view.rerender(
      <TextField
        value="abcdefgh"
        onChangeText={() => undefined}
        label="Bio"
        maxLength={10}
        counterFrom={8}
      />,
    );
    expect(screen.getByText("8/10")).not.toBeNull();
  });

  it("keeps spellcheck and autocorrect off only when sensitive", () => {
    render(
      <>
        <TextField value="" onChangeText={() => undefined} label="Word" sensitive />
        <TextField value="" onChangeText={() => undefined} label="Name" />
      </>,
    );
    const sensitive = screen.getByLabelText("Word");
    expect(sensitive.getAttribute("spellcheck")).toBe("false");
    expect(sensitive.getAttribute("autocorrect")).toBe("off");
    expect(sensitive.getAttribute("autocapitalize")).toBe("none");
    expect(screen.getByLabelText("Name").hasAttribute("spellcheck")).toBe(false);
  });

  it("submits on Enter but not while an IME composition is open", () => {
    const onSubmit = vi.fn();
    render(<TextField value="" onChangeText={() => undefined} label="Word" onSubmit={onSubmit} />);
    const input = screen.getByLabelText("Word");
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("TextArea (web)", () => {
  it("renders a labelled textarea with rows", () => {
    render(<TextArea value="x" onChangeText={() => undefined} label="Note" minRows={3} />);
    const input = screen.getByLabelText("Note");
    expect(input.tagName).toBe("TEXTAREA");
  });

  it("passes autoComplete and the sensitive attributes through", () => {
    render(
      <TextArea
        value=""
        onChangeText={() => undefined}
        label="Phrase"
        autoComplete="off"
        sensitive
      />,
    );
    const input = screen.getByLabelText("Phrase");
    expect(input.getAttribute("autocomplete")).toBe("off");
    expect(input.getAttribute("spellcheck")).toBe("false");
    expect(input.getAttribute("autocapitalize")).toBe("none");
  });

  it("calls onChangeText", () => {
    const onChangeText = vi.fn();
    render(<TextArea value="" onChangeText={onChangeText} label="Note" />);
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "text" } });
    expect(onChangeText).toHaveBeenCalledWith("text");
  });

  it("clamps height between minRows and maxRows", () => {
    const { container } = render(
      <TextArea value="" onChangeText={() => undefined} label="Note" minRows={2} maxRows={5} />,
    );
    const textarea = container.querySelector("textarea");
    expect(textarea).not.toBeNull();
    // jsdom/happy-dom reports scrollHeight 0; the style should still be applied.
    expect(textarea?.style.minHeight).not.toBe("");
    expect(textarea?.style.maxHeight).not.toBe("");
  });

  it("grows to fit a long initial value without an edit", () => {
    const scrollHeight = vi
      .spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockReturnValue(500);
    try {
      const { container } = render(
        <TextArea
          value={"lorem ipsum\n".repeat(50)}
          onChangeText={() => undefined}
          label="Note"
          minRows={2}
          maxRows={5}
        />,
      );
      const textarea = container.querySelector("textarea");
      // Clamped to maxRows: 5 * 20 + 28 = 128, above the 68px minimum.
      expect(textarea?.style.height).toBe("128px");
    } finally {
      scrollHeight.mockRestore();
    }
  });
});

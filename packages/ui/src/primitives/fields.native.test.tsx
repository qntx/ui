import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Platform } from "react-native";

import { TextArea } from "./text-area";
import { TextField } from "./text-field";

const originalOS = Platform.OS;

afterEach(() => {
  Platform.OS = originalOS;
});

describe("TextField (native)", () => {
  it("exposes the label and reports text changes", async () => {
    const onChangeText = jest.fn();
    await render(<TextField value="hi" onChangeText={onChangeText} label="Name" />);
    const input = screen.getByLabelText("Name");
    expect(input).toHaveProp("value", "hi");
    await fireEvent.changeText(input, "hello");
    expect(onChangeText).toHaveBeenCalledWith("hello");
  });

  it("announces the error via accessibilityHint", async () => {
    await render(
      <TextField value="" onChangeText={() => undefined} label="Bio" error="Required" />,
    );
    const input = screen.getByLabelText("Bio");
    expect(input).toHaveProp("accessibilityHint", "Required");
    expect(screen.getByText("Required")).toBeOnTheScreen();
  });

  it("renders the counter when maxLength is set", async () => {
    await render(
      <TextField value="abc" onChangeText={() => undefined} label="Bio" maxLength={10} />,
    );
    expect(screen.getByText("3/10")).toBeOnTheScreen();
  });

  it("turns spellcheck, autocorrect and autocapitalization off when sensitive", async () => {
    await render(<TextField value="" onChangeText={() => undefined} label="Word" sensitive />);
    const input = screen.getByLabelText("Word");
    expect(input).toHaveProp("spellCheck", false);
    expect(input).toHaveProp("autoCorrect", false);
    expect(input).toHaveProp("autoCapitalize", "none");
  });

  it("opts a sensitive Android field out of keyboard learning and autofill", async () => {
    Platform.OS = "android";
    await render(<TextField value="" onChangeText={() => undefined} label="Word" sensitive />);
    const input = screen.getByLabelText("Word");
    expect(input).toHaveProp("keyboardType", "visible-password");
    expect(input).toHaveProp("importantForAutofill", "no");
  });

  it("lets a secure entry keep its own keyboard behaviour when sensitive", async () => {
    Platform.OS = "android";
    await render(
      <TextField value="" onChangeText={() => undefined} label="Word" sensitive secure />,
    );
    const input = screen.getByLabelText("Word");
    expect(input).toHaveProp("secureTextEntry", true);
    expect(input.props["keyboardType"]).toBeUndefined();
  });

  it("sets no Android-only props on iOS", async () => {
    Platform.OS = "ios";
    await render(<TextField value="" onChangeText={() => undefined} label="Word" sensitive />);
    const input = screen.getByLabelText("Word");
    expect(input.props["keyboardType"]).toBeUndefined();
    expect(input.props["importantForAutofill"]).toBeUndefined();
  });
});

describe("field helper row (native)", () => {
  it("shows the hint, then the counter once text and a limit exist", async () => {
    const { rerender } = await render(
      <TextField
        value=""
        onChangeText={() => undefined}
        label="Bio"
        hint="Shown on your profile"
        maxLength={10}
      />,
    );
    expect(screen.getByText("Shown on your profile")).toBeOnTheScreen();
    expect(screen.queryByTestId("field-counter")).toBeNull();
    await rerender(
      <TextField
        value="abc"
        onChangeText={() => undefined}
        label="Bio"
        hint="Shown on your profile"
        maxLength={10}
      />,
    );
    expect(screen.getByTestId("field-counter")).toHaveTextContent("3/10");
  });

  it("shows the counter only once the value reaches counterFrom", async () => {
    const { rerender } = await render(
      <TextField
        value="abc"
        onChangeText={() => undefined}
        label="Bio"
        maxLength={10}
        counterFrom={8}
      />,
    );
    expect(screen.queryByTestId("field-counter")).toBeNull();
    await rerender(
      <TextField
        value="abcdefgh"
        onChangeText={() => undefined}
        label="Bio"
        maxLength={10}
        counterFrom={8}
      />,
    );
    expect(screen.getByTestId("field-counter")).toHaveTextContent("8/10");
  });

  it("replaces the hint with the error", async () => {
    await render(
      <TextArea
        value="x"
        onChangeText={() => undefined}
        label="Bio"
        hint="Hint"
        error="Required"
      />,
    );
    expect(screen.queryByText("Hint")).toBeNull();
    expect(screen.getByText("Required")).toBeOnTheScreen();
  });
});

describe("TextArea (native)", () => {
  it("renders a multiline input with the label", async () => {
    const onChangeText = jest.fn();
    await render(<TextArea value="x" onChangeText={onChangeText} label="Note" />);
    const input = screen.getByLabelText("Note");
    expect(input).toHaveProp("multiline", true);
    await fireEvent.changeText(input, "longer");
    expect(onChangeText).toHaveBeenCalledWith("longer");
  });

  it("turns autocorrect off when sensitive", async () => {
    await render(<TextArea value="" onChangeText={() => undefined} label="Phrase" sensitive />);
    expect(screen.getByLabelText("Phrase")).toHaveProp("autoCorrect", false);
  });

  it("opts a sensitive Android field out of keyboard learning and autofill", async () => {
    Platform.OS = "android";
    await render(<TextArea value="" onChangeText={() => undefined} label="Phrase" sensitive />);
    const input = screen.getByLabelText("Phrase");
    expect(input).toHaveProp("keyboardType", "visible-password");
    expect(input).toHaveProp("importantForAutofill", "no");
  });

  it("sets no Android-only props on iOS", async () => {
    Platform.OS = "ios";
    await render(<TextArea value="" onChangeText={() => undefined} label="Phrase" sensitive />);
    const input = screen.getByLabelText("Phrase");
    expect(input.props["keyboardType"]).toBeUndefined();
    expect(input.props["importantForAutofill"]).toBeUndefined();
  });
});

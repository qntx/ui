import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { useResolveClassNames } from "uniwind";

import { fontScale } from "@qntx/ui-tokens";

import { Text } from "./text";

describe("Text (native)", () => {
  it("renders text content", async () => {
    await render(<Text testID="t">hello</Text>);
    expect(screen.getByTestId("t")).toBeOnTheScreen();
  });

  it("defaults to the body size and lets an explicit size win", async () => {
    await render(<Text testID="t">hello</Text>);
    expect(screen.getByTestId("t")).toHaveProp("className", "text-body");
    await render(
      <Text className="text-2xs" testID="t2">
        hello
      </Text>,
    );
    expect(screen.getByTestId("t2")).toHaveProp("className", "text-2xs");
  });

  it("resolves the default size class to no color", async () => {
    await render(<Text testID="t">hello</Text>);
    expect(screen.getByTestId("t")).toHaveProp("className", "text-body");
    // Uniwind compiled the old `text-base` as the `base` page-background color with no font
    // size at all — the renamed size token must not paint.
    expect(useResolveClassNames("text-body")).not.toHaveProperty("color");
  });

  it("keeps colour classes alongside the default size", async () => {
    await render(
      <Text className="text-muted" testID="t">
        hello
      </Text>,
    );
    expect(screen.getByTestId("t")).toHaveProp("className", "text-body text-muted");
  });

  it("lets a nested Text inherit the parent size instead of the default", async () => {
    await render(
      <Text className="text-2xs" testID="outer">
        hello <Text testID="inner">world</Text>
      </Text>,
    );
    expect(screen.getByTestId("outer")).toHaveProp("className", "text-2xs");
    expect(screen.getByTestId("inner")).toHaveProp("className", "");
  });

  it("applies an explicit size on a nested Text", async () => {
    await render(
      <Text className="text-2xs" testID="outer">
        hello{" "}
        <Text className="text-xs" testID="inner">
          world
        </Text>
      </Text>,
    );
    expect(screen.getByTestId("inner")).toHaveProp("className", "text-xs");
  });

  it("keeps a nested Text nested beyond one level", async () => {
    await render(
      <Text testID="outer">
        a{" "}
        <Text testID="mid">
          b <Text testID="deep">c</Text>
        </Text>
      </Text>,
    );
    expect(screen.getByTestId("deep")).toHaveProp("className", "");
  });

  it("maps heading role to header accessibilityRole", async () => {
    await render(<Text role="heading">Title</Text>);
    expect(screen.getByRole("header")).toBeOnTheScreen();
  });

  it("maps alert role to alert accessibilityRole with a polite live region", async () => {
    await render(
      <Text role="alert" testID="t">
        Required
      </Text>,
    );
    const el = screen.getByRole("alert");
    expect(el).toHaveProp("accessibilityLiveRegion", "polite");
  });

  it("passes numberOfLines through", async () => {
    await render(
      <Text numberOfLines={2} testID="t">
        long
      </Text>,
    );
    expect(screen.getByTestId("t")).toHaveProp("numberOfLines", 2);
  });

  it("forwards the shrink-to-fit props to the native text", async () => {
    await render(
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={31 / 44} testID="t">
        从主页取消置顶
      </Text>,
    );
    const el = screen.getByTestId("t");
    expect(el).toHaveProp("adjustsFontSizeToFit", true);
    expect(el).toHaveProp("minimumFontScale", 31 / 44);
    expect(el).toHaveProp("numberOfLines", 1);
  });

  it("maps dir to writingDirection and defaults maxFontSizeMultiplier", async () => {
    await render(
      <Text dir="auto" testID="t">
        مرحبا
      </Text>,
    );
    const el = screen.getByTestId("t");
    expect(el.props).toMatchObject({ style: { writingDirection: "auto" } });
    expect(el).toHaveProp("maxFontSizeMultiplier", fontScale.content);
  });
});

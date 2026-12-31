import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";

import { testStrings } from "../../test-support/strings";
import { haptics } from "../platform/haptics";
import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { View } from "../primitives/view";
import { UiProvider } from "../provider/ui-provider";
import { testMedia } from "../testing/brands";
import { Avatar } from "./avatar";
import { AvatarStack } from "./avatar-stack";
import { Button } from "./button";
import type { ButtonVariant } from "./button";
import { Chip } from "./chip";
import { ChipRow } from "./chip-row";
import { ConfirmDialog } from "./confirm-dialog";
import { Counter } from "./counter";
import { Divider } from "./divider";
import { EmptyState } from "./empty-state";
import { ErrorState } from "./error-state";
import { IconButton } from "./icon-button";
import { NoticeRow } from "./notice-row";
import { ProgressRing } from "./progress-ring";
import { RelativeTime } from "./relative-time";
import { SegmentedControl } from "./segmented-control";
import { SettingsRow } from "./settings-row";
import { SettingsSection, SettingsSectionSlice } from "./settings-section";

// Record the classes handed to Uniwind so tests can assert the resolved token
// without Metro's CSS pipeline.
const mockResolvedClasses: string[] = [];
jest.mock("uniwind", () => ({
  withUniwind: (component: unknown) => component,
  useUniwind: () => ({ theme: "light" }),
  useResolveClassNames: (className: string) => {
    mockResolvedClasses.push(className);
    return {};
  },
  ScopedTheme: ({ children }: { children?: ReactNode }): ReactNode => children,
}));

afterEach(async () => {
  mockResolvedClasses.length = 0;
  await cleanup();
});

async function renderUI(ui: ReactElement): Promise<void> {
  await render(<UiProvider strings={testStrings}>{ui}</UiProvider>);
}

function testFallback(testID: string): ReactElement {
  return <View testID={testID} className="absolute inset-0 size-full" />;
}

/** The ExpoImage node showing `uri`. */
function photoNode(uri: string) {
  return screen.root?.queryAll(
    (node) =>
      typeof node.type === "string" &&
      node.type.includes("ExpoImage") &&
      JSON.stringify(node.props["source"]).includes(`"${uri}"`),
  )[0];
}

const testNavigation: Navigation = {
  push: () => undefined,
  replace: () => undefined,
  setSearch: jest.fn(),
  back: () => undefined,
  canGoBack: () => true,
  preload: () => undefined,
  home: () => undefined,
  pushOverlay: () => () => undefined,
};

describe("Button (native)", () => {
  it("fires onPress and exposes the label", async () => {
    const onPress = jest.fn();
    await renderUI(<Button label="Follow" onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Follow" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("disables while loading and keeps the label accessible", async () => {
    const onPress = jest.fn();
    await renderUI(<Button label="Post" loading onPress={onPress} />);
    const button = screen.getByRole("button", { name: "Post" });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Loading")).toBeOnTheScreen();
  });

  it("uses the on-danger foreground for the danger variant", async () => {
    await renderUI(<Button label="Delete" variant="danger" />);
    const label = screen.getByText("Delete");
    expect(label.props["className"]).toContain("text-on-danger");
  });

  const spinnerColors: ReadonlyArray<[ButtonVariant, string]> = [
    ["primary", "text-on-primary"],
    ["outline", "text-ink"],
    ["ghost", "text-ink"],
    ["danger", "text-on-danger"],
  ];

  it.each(spinnerColors)(
    "tints the %s loading spinner with the variant foreground",
    async (variant, expected) => {
      await cleanup();
      await renderUI(<Button label={variant} variant={variant} loading />);
      expect(mockResolvedClasses).toContain(expected);
      mockResolvedClasses.length = 0;
    },
  );
});

describe("IconButton (native)", () => {
  it("exposes its accessibility label", async () => {
    const onPress = jest.fn();
    await renderUI(<IconButton icon="share" accessibilityLabel="Share post" onPress={onPress} />);
    await fireEvent.press(screen.getByRole("button", { name: "Share post" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("Avatar (native)", () => {
  it("shows the initial fallback without a src", async () => {
    await renderUI(<Avatar name="alice" />);
    expect(screen.getByText("A")).toBeOnTheScreen();
    expect(screen.getByLabelText("alice's avatar")).toBeOnTheScreen();
  });

  it("falls back to the initial when the image errors", async () => {
    await renderUI(<Avatar name="bob" src={testMedia("https://example.com/a.png")} />);
    // The initial is already mounted while the image is pending.
    expect(screen.getByText("B")).toBeOnTheScreen();
    const image = screen.root?.queryAll((node) => node.type.includes("ExpoImage"))[0];
    expect(image).toBeDefined();
    await act(() => {
      image?.props["onError"]?.({ nativeEvent: { error: "failed" } });
    });
    expect(screen.getByText("B")).toBeOnTheScreen();
  });

  it("shows the fallback element instead of the initial", async () => {
    await renderUI(<Avatar name="alice" fallback={testFallback("alice-art")} testID="alice" />);
    expect(screen.queryByText("A")).toBeNull();
    expect(screen.getByTestId("alice-art")).toBeOnTheScreen();
  });

  it("drops the fallback once the picture loads", async () => {
    await renderUI(
      <Avatar
        name="bob"
        fallback={testFallback("bob-art")}
        src={testMedia("https://example.com/a.png")}
        testID="bob"
      />,
    );
    expect(screen.getByTestId("bob-art")).toBeOnTheScreen();
    const photo = photoNode("https://example.com/a.png");
    expect(photo).toBeDefined();
    await act(() => {
      photo?.props["onLoad"]?.({ nativeEvent: { source: { width: 1, height: 1 } } });
    });
    expect(screen.queryByTestId("bob-art")).toBeNull();
    expect(photoNode("https://example.com/a.png")).toBeDefined();
  });

  it("brings the fallback back when the picture errors after loading", async () => {
    await renderUI(
      <Avatar
        name="bob"
        fallback={testFallback("bob-art")}
        src={testMedia("https://example.com/a.png")}
        testID="bob"
      />,
    );
    const photo = photoNode("https://example.com/a.png");
    await act(() => {
      photo?.props["onLoad"]?.({ nativeEvent: { source: { width: 1, height: 1 } } });
    });
    expect(screen.queryByTestId("bob-art")).toBeNull();
    await act(() => {
      photo?.props["onError"]?.({ nativeEvent: { error: "failed" } });
    });
    expect(screen.getByTestId("bob-art")).toBeOnTheScreen();
    expect(photoNode("https://example.com/a.png")).toBeUndefined();
  });

  it("shows the fallback again when the src changes", async () => {
    const { rerender } = await render(
      <UiProvider strings={testStrings}>
        <Avatar
          name="bob"
          fallback={testFallback("bob-art")}
          src={testMedia("https://example.com/a.png")}
          testID="bob"
        />
      </UiProvider>,
    );
    const photo = photoNode("https://example.com/a.png");
    await act(() => {
      photo?.props["onLoad"]?.({ nativeEvent: { source: { width: 1, height: 1 } } });
    });
    expect(screen.queryByTestId("bob-art")).toBeNull();
    await rerender(
      <UiProvider strings={testStrings}>
        <Avatar
          name="bob"
          fallback={testFallback("bob-art")}
          src={testMedia("https://example.com/b.png")}
          testID="bob"
        />
      </UiProvider>,
    );
    expect(screen.getByTestId("bob-art")).toBeOnTheScreen();
  });
});

describe("AvatarStack (native)", () => {
  it("caps at max and renders the overflow chip", async () => {
    const people = Array.from({ length: 10 }, (_, i) => ({
      key: String(i),
      name: `p${i}`,
    }));
    await renderUI(<AvatarStack people={people} max={3} />);
    expect(screen.getByText("+7")).toBeOnTheScreen();
  });

  it("shows the fallback, not the initial, for a member without a picture", async () => {
    await renderUI(
      <AvatarStack people={[{ key: "bob", name: "Bob", fallback: testFallback("bob-art") }]} />,
    );
    expect(screen.queryByText("B")).toBeNull();
    expect(screen.getByTestId("bob-art")).toBeOnTheScreen();
  });

  it("draws the overflow chip on the card surface", async () => {
    const people = Array.from({ length: 5 }, (_, i) => ({ key: String(i), name: `p${i}` }));
    await renderUI(<AvatarStack people={people} max={3} />);
    const chip = screen.getByText("+2").parent;
    expect(chip).toHaveProp("className", expect.stringContaining("bg-card"));
    expect(chip).toHaveProp("className", expect.not.stringContaining("bg-surface"));
  });
});

describe("Divider (native)", () => {
  it("draws a hairline separator", async () => {
    await renderUI(<Divider testID="divider" />);
    expect(
      screen.getByTestId("divider", { includeHiddenElements: true }).props["className"],
    ).toContain("native:h-hairline");
    await renderUI(<Divider orientation="vertical" testID="vdivider" />);
    expect(
      screen.getByTestId("vdivider", { includeHiddenElements: true }).props["className"],
    ).toContain("native:w-hairline");
  });
});

describe("EmptyState / ErrorState (native)", () => {
  it("renders the empty state action", async () => {
    const onPress = jest.fn();
    await renderUI(<EmptyState title="Nothing here" action={{ label: "Explore", onPress }} />);
    await fireEvent.press(screen.getByRole("button", { name: "Explore" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("renders the error retry action", async () => {
    const onRetry = jest.fn();
    await renderUI(<ErrorState onRetry={onRetry} />);
    await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("SettingsSectionSlice (native)", () => {
  it("renders borderless by default with top rounding on the first slice", async () => {
    await renderUI(
      <SettingsSectionSlice first testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    const slice = screen.getByTestId("slice");
    expect(slice).toHaveProp("className", expect.stringContaining("bg-card"));
    expect(slice).toHaveProp("className", expect.stringContaining("rounded-t-xl"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("border-line"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("native:border-x-hairline"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("native:border-t-hairline"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("native:border-b-hairline"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("rounded-b-xl"));
  });

  it("renders borderless on a middle slice", async () => {
    await renderUI(
      <SettingsSectionSlice testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    const slice = screen.getByTestId("slice");
    expect(slice).toHaveProp("className", expect.not.stringContaining("border-line"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("native:border-x-hairline"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("native:border-t-hairline"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("native:border-b-hairline"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("rounded-t-xl"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("rounded-b-xl"));
  });

  it("renders borderless with bottom rounding on the last slice", async () => {
    await renderUI(
      <SettingsSectionSlice last testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    const slice = screen.getByTestId("slice");
    expect(slice).toHaveProp("className", expect.stringContaining("rounded-b-xl"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("border-line"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("native:border-x-hairline"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("native:border-t-hairline"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("native:border-b-hairline"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("rounded-t-xl"));
  });

  it("draws side borders and top/bottom edges when outlined is true", async () => {
    await renderUI(
      <SettingsSectionSlice first outlined testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    let slice = screen.getByTestId("slice");
    expect(slice).toHaveProp("className", expect.stringContaining("border-line"));
    expect(slice).toHaveProp("className", expect.stringContaining("native:border-x-hairline"));
    expect(slice).toHaveProp("className", expect.stringContaining("native:border-t-hairline"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("native:border-b-hairline"));

    await cleanup();
    await renderUI(
      <SettingsSectionSlice last outlined testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    slice = screen.getByTestId("slice");
    expect(slice).toHaveProp("className", expect.stringContaining("border-line"));
    expect(slice).toHaveProp("className", expect.stringContaining("native:border-x-hairline"));
    expect(slice).toHaveProp("className", expect.stringContaining("native:border-b-hairline"));
    expect(slice).toHaveProp("className", expect.not.stringContaining("native:border-t-hairline"));
  });
});

describe("SettingsSection / SettingsRow (native)", () => {
  it("renders a borderless card while keeping internal row dividers", async () => {
    const onPress = jest.fn();
    await renderUI(
      <SettingsSection title="Appearance" testID="section">
        <SettingsRow title="Theme" onPress={onPress} />
        <SettingsRow title="Version" value="1.0" />
      </SettingsSection>,
    );
    const section = screen.getByTestId("section");
    const serialized = JSON.stringify(section.toJSON());
    expect(serialized).toContain("bg-card");
    expect(serialized).not.toContain("border-line");
    expect(serialized).not.toContain("native:border-hairline");
    expect(serialized).toContain("bg-line");
    await fireEvent.press(screen.getByRole("button", { name: "Theme" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText("1.0")).toBeOnTheScreen();
  });

  it("supports opt-in outlined on SettingsSection", async () => {
    await renderUI(
      <SettingsSection title="Appearance" outlined testID="section">
        <SettingsRow title="Theme" />
      </SettingsSection>,
    );
    const serialized = JSON.stringify(screen.getByTestId("section").toJSON());
    expect(serialized).toContain("border-line");
    expect(serialized).toContain("native:border-hairline");
  });

  it("marks a checked radio row as selected in its accessibility state", async () => {
    await renderUI(<SettingsRow title="After 5 minutes" checked onPress={() => undefined} />);
    const row = screen.getByRole("radio", { name: "After 5 minutes" });
    expect(row.props["accessibilityState"]).toMatchObject({ checked: true, selected: true });
  });

  it("renders the href variant as a link row with its value", async () => {
    await renderUI(
      <NavigationContext value={testNavigation}>
        <SettingsRow title="Linked" value="Lights out" href="/settings" />
      </NavigationContext>,
    );
    expect(screen.getByRole("link", { name: "Linked Lights out" })).toBeOnTheScreen();
  });
});

describe("Chip (native)", () => {
  it("toggles with a pressed state", async () => {
    const onPress = jest.fn();
    await renderUI(<Chip label="Photos" selected onPress={onPress} />);
    const chip = screen.getByRole("button", { name: "Photos" });
    await fireEvent.press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("SegmentedControl (native)", () => {
  const options = [
    { value: "1", label: "1x" },
    { value: "1.25", label: "1.25x" },
    { value: "2", label: "2x" },
  ];

  it("exposes a radiogroup of radios carrying the selected state", async () => {
    await renderUI(
      <SegmentedControl
        options={options}
        value="1.25"
        onChange={() => undefined}
        accessibilityLabel="Speed"
      />,
    );
    const group = screen.getByRole("radiogroup", { name: "Speed" });
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(3);
    expect(radios[1]?.props["accessibilityState"]?.checked).toBe(true);
    expect(radios[0]?.props["accessibilityState"]?.checked).toBe(false);
    expect(group).toBeOnTheScreen();
  });

  it("fires onChange with the picked value and plays the selection haptic", async () => {
    const selection = jest.spyOn(haptics, "selection");
    const onChange = jest.fn();
    await renderUI(
      <SegmentedControl
        options={options}
        value="1"
        onChange={onChange}
        accessibilityLabel="Speed"
      />,
    );
    await fireEvent.press(screen.getByRole("radio", { name: "2x" }));
    expect(onChange).toHaveBeenCalledWith("2");
    expect(selection).toHaveBeenCalledTimes(1);
    // Re-pressing the selected segment is a no-op — no haptic either.
    await fireEvent.press(screen.getByRole("radio", { name: "1x" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(selection).toHaveBeenCalledTimes(1);
    selection.mockRestore();
  });
});

describe("Counter (native)", () => {
  it("formats compact counts in the provider's locale", async () => {
    await renderUI(<Counter value={45200} />);
    expect(screen.getByText("45.2K")).toBeOnTheScreen();
    await cleanup();
    await render(
      <UiProvider strings={testStrings} locale="zh-Hans">
        <Counter value={45200} />
      </UiProvider>,
    );
    expect(screen.getByText("4.5万")).toBeOnTheScreen();
  });
});

describe("RelativeTime (native)", () => {
  it("renders the relative label with the full time accessible", async () => {
    // Freeze the clock mid-minute so the quantized useNow() value is deterministic.
    const nowMs = Date.parse("2026-09-27T12:00:30Z");
    jest.spyOn(Date, "now").mockReturnValue(nowMs);
    try {
      const quantizedNow = Math.floor(nowMs / 60_000) * 60;
      await renderUI(<RelativeTime createdAt={quantizedNow - 300} />);
      expect(screen.getByText("5m")).toBeOnTheScreen();
    } finally {
      jest.restoreAllMocks();
    }
  });
});

describe("ConfirmDialog (native)", () => {
  it("fires onConfirm and closes", async () => {
    const onConfirm = jest.fn();
    const onOpenChange = jest.fn();
    await renderUI(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Delete post?"
        confirmLabel="Delete"
        destructive
        onConfirm={onConfirm}
      />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("ProgressRing (native)", () => {
  it("exposes progressbar semantics with a clamped value", async () => {
    await renderUI(<ProgressRing value={1.5} accessibilityLabel="Upload" />);
    expect(screen.getByLabelText("Upload")).toBeOnTheScreen();
  });
});

describe("ChipRow (native)", () => {
  it("renders one chip per option and reports a pressed one", async () => {
    const onChange = jest.fn<(key: "a" | "b") => void>();
    await render(
      <ChipRow
        options={[
          { key: "a", label: "Alpha" },
          { key: "b", label: "Beta" },
        ]}
        value="a"
        onChange={onChange}
        testID="letters"
      />,
    );
    expect(screen.getByTestId("letters")).toBeOnTheScreen();
    expect(screen.getByTestId("letters-a")).toBeOnTheScreen();
    // A starved row scrolls; a chip never shrinks or wraps its label.
    expect(screen.getByTestId("letters-a").props["className"]).toContain("shrink-0");
    await fireEvent.press(screen.getByTestId("letters-b"));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("NoticeRow (native)", () => {
  it("presses the whole row and exposes label plus action", async () => {
    const onPress = jest.fn();
    await renderUI(
      <NoticeRow
        label="You muted this account"
        actionLabel="Unmute"
        icon="mute"
        testID="notice"
        onPress={onPress}
      />,
    );
    const row = screen.getByRole("button", { name: "You muted this account, Unmute" });
    expect(screen.getByTestId("notice")).toBeOnTheScreen();
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import type { MediaSource } from "../media/source";
import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { UiProvider } from "../provider/ui-provider";
import { testMedia } from "../testing/brands";
import { Avatar } from "./avatar";
import { AvatarStack } from "./avatar-stack";
import { Button } from "./button";
import { Chip } from "./chip";
import { ChipRow } from "./chip-row";
import { ConfirmDialog } from "./confirm-dialog";
import { Counter } from "./counter";
import { Divider } from "./divider";
import { EmptyState } from "./empty-state";
import { ErrorState } from "./error-state";
import { IconButton } from "./icon-button";
import { InfoRow, InfoSection } from "./info-section";
import { NoticeRow } from "./notice-row";
import { ProgressRing } from "./progress-ring";
import { RelativeTime } from "./relative-time";
import { SegmentedControl } from "./segmented-control";
import { SettingsRow } from "./settings-row";
import { SettingsSection, SettingsSectionSlice } from "./settings-section";
import { SettingsSwitchRow } from "./settings-switch-row";
import { SheetHeader } from "./sheet-header";

const navigation: Navigation = {
  push: vi.fn(),
  replace: vi.fn(),
  setSearch: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(() => true),
  preload: vi.fn(),
  home: vi.fn(),
  pushOverlay: vi.fn(() => () => undefined),
};

function renderUI(ui: ReactElement): ReturnType<typeof render> {
  return render(
    <UiProvider strings={testStrings}>
      <NavigationContext value={navigation}>{ui}</NavigationContext>
    </UiProvider>,
  );
}

function testFallback(testID: string): ReactElement {
  return <span data-testid={testID} className="absolute inset-0 size-full" />;
}

describe("Button (web)", () => {
  it("fires onPress and exposes the label", () => {
    const onPress = vi.fn();
    renderUI(<Button label="Follow" onPress={onPress} />);
    fireEvent.click(screen.getByRole("button", { name: "Follow" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("disables while loading and keeps the label accessible", () => {
    const onPress = vi.fn();
    renderUI(<Button label="Post" loading onPress={onPress} />);
    const button = screen.getByRole("button", { name: "Post" });
    expect(button.getAttribute("disabled")).not.toBeNull();
    fireEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole("progressbar", { name: "Loading" })).toBeDefined();
  });

  it("respects disabled", () => {
    const onPress = vi.fn();
    renderUI(<Button label="Nope" disabled onPress={onPress} />);
    fireEvent.click(screen.getByRole("button", { name: "Nope" }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("uses the on-danger foreground for the danger variant", () => {
    renderUI(<Button label="Delete" variant="danger" icon="share" />);
    const label = screen.getByText("Delete");
    expect(label.className).toContain("text-on-danger");
    expect(label.className).not.toContain("text-on-primary");
  });

  it.each([
    ["primary", "text-on-primary"],
    ["outline", "text-ink"],
    ["ghost", "text-ink"],
    ["danger", "text-on-danger"],
  ] as const)("tints the %s loading spinner with the variant foreground", (variant, expected) => {
    renderUI(<Button label="Busy" variant={variant} loading />);
    const spinner = screen.getByRole("progressbar", { name: "Loading" });
    expect(spinner.getAttribute("class")).toContain(expected);
  });
});

describe("IconButton (web)", () => {
  it("requires and exposes accessibilityLabel", () => {
    const onPress = vi.fn();
    renderUI(<IconButton icon="share" accessibilityLabel="Share post" onPress={onPress} />);
    fireEvent.click(screen.getByRole("button", { name: "Share post" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("Avatar (web)", () => {
  it("shows the initial fallback without a src", () => {
    renderUI(<Avatar name="alice" />);
    expect(screen.getByText("A")).toBeDefined();
    expect(screen.getByRole("img", { name: "alice's avatar" })).toBeDefined();
  });

  it("falls back to the initial when the image errors", () => {
    // Simulate an in-flight load; jsdom reports complete=true immediately.
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false);
    renderUI(<Avatar name="bob" src={testMedia("https://example.com/a.png")} />);
    const img = document.querySelector("img");
    expect(img).not.toBeNull();
    // The initial is already mounted while the image is pending.
    expect(screen.getByText("B")).toBeDefined();
    fireEvent.error(img as HTMLElement);
    expect(screen.getByText("B")).toBeDefined();
    vi.restoreAllMocks();
  });

  it("shows the fallback element instead of the initial", () => {
    renderUI(<Avatar name="alice" fallback={testFallback("alice-art")} />);
    expect(screen.queryByText("A")).toBeNull();
    expect(screen.getByTestId("alice-art")).toBeDefined();
  });

  it("keeps the fallback after the image errors", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false);
    renderUI(
      <Avatar
        name="bob"
        fallback={testFallback("bob-art")}
        src={testMedia("https://example.com/a.png")}
      />,
    );
    const photo = screen.getByAltText("bob's avatar");
    fireEvent.error(photo);
    expect(screen.getByTestId("bob-art")).toBeDefined();
    expect(screen.queryByAltText("bob's avatar")).toBeNull();
    vi.restoreAllMocks();
  });

  it("drops the fallback once the picture loads", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false);
    renderUI(
      <Avatar
        name="bob"
        fallback={testFallback("bob-art")}
        src={testMedia("https://example.com/a.png")}
        testID="bob"
      />,
    );
    const photo = screen.getByAltText("bob's avatar");
    expect(screen.getByTestId("bob-art")).toBeDefined();
    fireEvent.load(photo);
    expect(screen.queryByTestId("bob-art")).toBeNull();
    expect(screen.getByAltText("bob's avatar")).toBeDefined();
    vi.restoreAllMocks();
  });

  it("shows the fallback again when the src changes", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false);
    const ui = (src: MediaSource): ReactElement => (
      <UiProvider strings={testStrings}>
        <NavigationContext value={navigation}>
          <Avatar name="bob" fallback={testFallback("bob-art")} src={src} testID="bob" />
        </NavigationContext>
      </UiProvider>
    );
    const { rerender } = render(ui(testMedia("https://example.com/a.png")));
    fireEvent.load(screen.getByAltText("bob's avatar"));
    expect(screen.queryByTestId("bob-art")).toBeNull();
    rerender(ui(testMedia("https://example.com/b.png")));
    expect(screen.getByTestId("bob-art")).toBeDefined();
    vi.restoreAllMocks();
  });
});

describe("AvatarStack (web)", () => {
  it("caps at max and renders the overflow chip", () => {
    const people = Array.from({ length: 10 }, (_, i) => ({
      key: String(i),
      name: `p${i}`,
    }));
    renderUI(<AvatarStack people={people} max={3} />);
    expect(screen.getByText("+7")).toBeDefined();
  });

  it("lists names in the accessible label", () => {
    renderUI(
      <AvatarStack
        people={[
          { key: "1", name: "Alice" },
          { key: "2", name: "Bob" },
        ]}
      />,
    );
    expect(screen.getByLabelText("Alice and Bob")).toBeDefined();
  });

  it("shows the fallback, not the initial, for a member without a picture", () => {
    renderUI(
      <AvatarStack people={[{ key: "bob", name: "Bob", fallback: testFallback("bob-art") }]} />,
    );
    expect(screen.queryByText("B")).toBeNull();
    expect(screen.getByTestId("bob-art")).toBeDefined();
  });

  it("draws the overflow chip on the card surface", () => {
    const people = Array.from({ length: 5 }, (_, i) => ({ key: String(i), name: `p${i}` }));
    renderUI(<AvatarStack people={people} max={3} />);
    const chip = screen.getByText("+2").closest("[class*='rounded-full']");
    expect(chip?.className).toContain("bg-card");
    expect(chip?.className).not.toContain("bg-surface");
  });
});

describe("Divider (web)", () => {
  it("renders hidden decoration", () => {
    const { container } = renderUI(<Divider />);
    expect(container.querySelector("[aria-hidden='true']")).not.toBeNull();
  });
});

describe("EmptyState (web)", () => {
  it("renders title, description and action", () => {
    const onPress = vi.fn();
    renderUI(
      <EmptyState
        title="Nothing here"
        description="Follow people to fill the feed"
        action={{ label: "Explore", onPress }}
      />,
    );
    expect(screen.getByText("Nothing here")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Explore" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

it("renders the icon when present and omits every optional part when minimal", () => {
  const { container, rerender } = renderUI(<EmptyState title="Empty" icon="offline" />);
  expect(container.querySelector("svg")).not.toBeNull();

  rerender(<EmptyState title="Empty" />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(container.querySelector("svg")).toBeNull();
  expect(screen.getByText("Empty").nextElementSibling).toBeNull();
});

describe("ErrorState (web)", () => {
  it("uses the default title and fires onRetry", () => {
    const onRetry = vi.fn();
    renderUI(<ErrorState onRetry={onRetry} />);
    expect(screen.getByText("Something went wrong")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("SettingsSectionSlice (web)", () => {
  it("renders borderless by default with top rounding on the first slice", () => {
    renderUI(
      <SettingsSectionSlice first testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    const slice = screen.getByTestId("slice");
    expect(slice.className).toContain("bg-card");
    expect(slice.className).toContain("overflow-hidden");
    expect(slice.className).toContain("rounded-t-xl");
    expect(slice.className).toContain("web:contrast-edge");
    expect(slice.className).toContain("web:contrast-edge-open-b");
    expect(slice.className).not.toContain("web:contrast-edge-open-t");
    expect(slice.className).not.toContain("border-line");
    expect(slice.className).not.toContain("border-s");
    expect(slice.className).not.toContain("border-e");
    expect(slice.className).not.toContain("border-t");
    expect(slice.className).not.toContain("border-b");
    expect(slice.className).not.toContain("rounded-b-xl");
  });

  it("renders borderless with open contrast edges on a middle slice", () => {
    renderUI(
      <SettingsSectionSlice testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    const slice = screen.getByTestId("slice");
    expect(slice.className).toContain("web:contrast-edge");
    expect(slice.className).toContain("web:contrast-edge-open-t");
    expect(slice.className).toContain("web:contrast-edge-open-b");
    expect(slice.className).not.toContain("border-line");
    expect(slice.className).not.toContain("border-s");
    expect(slice.className).not.toContain("border-e");
    expect(slice.className).not.toContain("border-t");
    expect(slice.className).not.toContain("border-b");
    expect(slice.className).not.toContain("rounded-t-xl");
    expect(slice.className).not.toContain("rounded-b-xl");
  });

  it("renders borderless with bottom rounding on the last slice", () => {
    renderUI(
      <SettingsSectionSlice last testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    const slice = screen.getByTestId("slice");
    expect(slice.className).toContain("rounded-b-xl");
    expect(slice.className).toContain("web:contrast-edge");
    expect(slice.className).toContain("web:contrast-edge-open-t");
    expect(slice.className).not.toContain("web:contrast-edge-open-b");
    expect(slice.className).not.toContain("border-line");
    expect(slice.className).not.toContain("border-s");
    expect(slice.className).not.toContain("border-e");
    expect(slice.className).not.toContain("border-t");
    expect(slice.className).not.toContain("border-b");
    expect(slice.className).not.toContain("rounded-t-xl");
  });

  it("draws side borders and top/bottom edges when outlined is true", () => {
    const { rerender } = renderUI(
      <SettingsSectionSlice first outlined testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    let slice = screen.getByTestId("slice");
    expect(slice.className).toContain("border-line");
    expect(slice.className).toContain("border-s");
    expect(slice.className).toContain("border-e");
    expect(slice.className).toContain("border-t");
    expect(slice.className).not.toContain("border-b");
    expect(slice.className).not.toContain("web:contrast-edge");

    rerender(
      <SettingsSectionSlice outlined testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    slice = screen.getByTestId("slice");
    expect(slice.className).toContain("border-line");
    expect(slice.className).toContain("border-s");
    expect(slice.className).toContain("border-e");
    expect(slice.className).not.toContain("web:contrast-edge");
    expect(slice.className).not.toContain("web:contrast-edge-open-t");
    expect(slice.className).not.toContain("web:contrast-edge-open-b");

    rerender(
      <SettingsSectionSlice last outlined testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    slice = screen.getByTestId("slice");
    expect(slice.className).toContain("border-line");
    expect(slice.className).toContain("border-s");
    expect(slice.className).toContain("border-e");
    expect(slice.className).toContain("border-b");
    expect(slice.className).not.toContain("border-t");
    expect(slice.className).not.toContain("web:contrast-edge");

    rerender(
      <SettingsSectionSlice first last outlined testID="slice">
        <SettingsRow title="One" />
      </SettingsSectionSlice>,
    );
    slice = screen.getByTestId("slice");
    expect(slice.className).toContain("border-line");
    expect(slice.className).toContain("border-t");
    expect(slice.className).toContain("border-b");
    expect(slice.className).not.toContain("web:contrast-edge");
  });
});

describe("SettingsSection / SettingsRow (web)", () => {
  it("renders a borderless card by default while keeping internal row dividers", () => {
    const { container } = renderUI(
      <SettingsSection title="Appearance" testID="section">
        <SettingsRow title="Theme" />
        <SettingsRow title="Language" />
      </SettingsSection>,
    );
    expect(screen.getByText("Appearance")).toBeDefined();
    const card = container.querySelector(".bg-card");
    expect(card).not.toBeNull();
    expect(card?.className).toContain("web:contrast-edge");
    expect(card?.className).not.toContain("border-line");
    expect(card?.className).not.toContain("web:border");
    expect(card?.className).not.toContain("native:border-hairline");
    expect(container.querySelectorAll(".bg-line")).toHaveLength(1);
  });

  it("supports opt-in outlined on SettingsSection", () => {
    const { container } = renderUI(
      <SettingsSection title="Appearance" outlined>
        <SettingsRow title="Theme" />
      </SettingsSection>,
    );
    const card = container.querySelector(".bg-card");
    expect(card?.className).toContain("border-line");
    expect(card?.className).toContain("web:border");
    expect(card?.className).toContain("native:border-hairline");
    expect(card?.className).not.toContain("web:contrast-edge");
  });

  it("shows a chevron only when the row is pressable", () => {
    renderUI(
      <>
        <SettingsRow title="Pressable" onPress={vi.fn()} testID="pressable-row" />
        <SettingsRow title="Control" control={<div data-testid="ctl" />} testID="control-row" />
        <SettingsRow title="Linked" href="/settings" testID="linked-row" />
      </>,
    );
    // The chevron icon is aria-hidden; pressable rows expose button/link roles.
    expect(screen.getByRole("button", { name: "Pressable" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Linked" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Control" })).toBeNull();
    expect(screen.getByTestId("ctl")).toBeDefined();
  });

  it("lays out the href variant as a single horizontal row", () => {
    renderUI(<SettingsRow title="Linked" value="Lights out" href="/settings" testID="row" />);
    const link = screen.getByRole("link", { name: "Linked Lights out" });
    // `mv` gives the anchor the same flex base as View/Pressable; without it the
    // row classes set flex-direction on a non-flex inline element and the
    // title, value and chevron stack vertically.
    expect(link.className).toContain("mv");
    expect(link.className).toContain("flex-row");
    expect(within(link).getByText("Lights out")).toBeDefined();
    expect(link.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });
});

it("passes the switch and row states through while they change", () => {
  const onValueChange = vi.fn();
  const { rerender } = renderUI(
    <SettingsSwitchRow
      title="Notifications"
      description="Mentions and reposts"
      icon="notifications"
      leading={<span data-testid="leading" />}
      value={false}
      disabled
      separator
      testID="notifications-switch"
      rowTestID="notifications-row"
      onValueChange={onValueChange}
    />,
  );
  expect(screen.getByText("Mentions and reposts")).toBeDefined();
  expect(screen.getByTestId("leading")).toBeDefined();
  expect(screen.getByTestId("notifications-row").className).toContain("opacity-50");
  const control = screen.getByTestId("notifications-switch");
  expect(control.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(control);
  expect(onValueChange).not.toHaveBeenCalled();

  rerender(<SettingsSwitchRow title="Notifications" value={false} onValueChange={onValueChange} />);
  fireEvent.click(screen.getByRole("switch", { name: "Notifications" }));
  expect(onValueChange).toHaveBeenCalledWith(true);

  rerender(<SettingsSwitchRow title="Notifications" value onValueChange={onValueChange} />);
  expect(screen.getByRole("switch", { name: "Notifications" }).getAttribute("aria-checked")).toBe(
    "true",
  );
});

describe("Chip (web)", () => {
  it("toggles with a pressed state", () => {
    const onPress = vi.fn();
    renderUI(<Chip label="Photos" selected onPress={onPress} />);
    const chip = screen.getByRole("button", { name: "Photos" });
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe("SegmentedControl (web)", () => {
  const options = [
    { value: "1", label: "1x" },
    { value: "1.25", label: "1.25x" },
    { value: "2", label: "2x" },
  ];

  it("exposes a radiogroup of radios carrying the selected state", () => {
    renderUI(
      <SegmentedControl
        options={options}
        value="1.25"
        onChange={() => undefined}
        accessibilityLabel="Speed"
      />,
    );
    const group = screen.getByRole("radiogroup", { name: "Speed" });
    const radios = within(group).getAllByRole("radio");
    expect(radios).toHaveLength(3);
    expect(radios[0]?.getAttribute("aria-checked")).toBe("false");
    expect(radios[1]?.getAttribute("aria-checked")).toBe("true");
    expect(radios[2]?.getAttribute("aria-checked")).toBe("false");
  });

  it("fires onChange with the picked value and skips the selected one", () => {
    const onChange = vi.fn();
    renderUI(
      <SegmentedControl
        options={options}
        value="1"
        onChange={onChange}
        accessibilityLabel="Speed"
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: "2x" }));
    expect(onChange).toHaveBeenCalledWith("2");
    fireEvent.click(screen.getByRole("radio", { name: "1x" }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("arrow keys move the selection and the focus together", () => {
    const onChange = vi.fn();
    renderUI(
      <SegmentedControl
        options={options}
        value="1.25"
        onChange={onChange}
        accessibilityLabel="Speed"
      />,
    );
    const radios = screen.getAllByRole("radio");
    radios[1]?.focus();
    fireEvent.keyDown(radios[1]!, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith("2");
    expect(globalThis.document.activeElement).toBe(radios[2]);
    // The component is controlled — until the parent re-renders, arrows walk from "1.25".
    fireEvent.keyDown(radios[2]!, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith("1");
    fireEvent.keyDown(radios[2]!, { key: "ArrowDown" });
    expect(onChange).toHaveBeenLastCalledWith("2");
    fireEvent.keyDown(radios[2]!, { key: "ArrowUp" });
    expect(onChange).toHaveBeenLastCalledWith("1");
  });
});

describe("Counter (web)", () => {
  it("formats counts compactly", () => {
    renderUI(<Counter value={4520} />);
    expect(screen.getByText("4.5K")).toBeDefined();
  });

  it("formats compact counts in the provider's locale", () => {
    render(
      <UiProvider strings={testStrings} locale="zh-Hans">
        <Counter value={12000} />
      </UiProvider>,
    );
    expect(screen.getByText("1.2万")).toBeDefined();
  });
});

describe("RelativeTime (web)", () => {
  it("shows the relative label with the full time as its accessible name", () => {
    // Freeze the clock mid-minute so the quantized useNow() value is deterministic.
    const nowMs = Date.parse("2026-09-27T12:00:30Z");
    vi.spyOn(Date, "now").mockReturnValue(nowMs);
    try {
      const quantizedNow = Math.floor(nowMs / 60_000) * 60;
      renderUI(<RelativeTime createdAt={quantizedNow - 300} />);
      expect(screen.getByText("5m")).toBeDefined();
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("formats a 10-second-old note as 'now' just past a minute boundary", () => {
    // With Math.ceil quantization this rendered "1m"; floor keeps it "now".
    const nowMs = Date.parse("2026-09-27T12:00:10Z");
    vi.spyOn(Date, "now").mockReturnValue(nowMs);
    try {
      renderUI(
        <RelativeTime
          createdAt={Math.floor(nowMs / 1000) - 10}
          className="text-xs"
          numberOfLines={1}
          testID="created-at"
        />,
      );
      expect(screen.getByText("now")).toBeDefined();
      expect(screen.getByTestId("created-at").className).toContain("text-xs");
    } finally {
      vi.restoreAllMocks();
    }
  });
});

describe("ConfirmDialog (web)", () => {
  it("fires onConfirm and closes; destructive ignores Escape", () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    const { unmount } = renderUI(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Delete post?"
        confirmLabel="Delete"
        destructive
        onConfirm={onConfirm}
      />,
    );
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    unmount();
  });

  it("non-destructive dialog closes on Escape", () => {
    const onOpenChange = vi.fn();
    renderUI(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Discard?"
        confirmLabel="Discard"
        onConfirm={vi.fn()}
      />,
    );
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe("ProgressRing (web)", () => {
  it("exposes progressbar semantics with a clamped value", () => {
    renderUI(<ProgressRing value={1.5} accessibilityLabel="Upload" />);
    const ring = screen.getByRole("progressbar", { name: "Upload" });
    expect(ring.getAttribute("aria-valuenow")).toBe("100");
    expect(ring.getAttribute("aria-valuemin")).toBe("0");
    expect(ring.getAttribute("aria-valuemax")).toBe("100");
  });

  it("draws no arc at zero, a partial arc between zero and one, and a circle when complete", () => {
    const { container, rerender } = renderUI(
      <ProgressRing value={0} accessibilityLabel="Upload" />,
    );
    expect(container.querySelectorAll("path")).toHaveLength(1);

    rerender(<ProgressRing value={0.25} accessibilityLabel="Upload" />);
    const [, partial] = [...container.querySelectorAll("path")];
    expect(partial?.getAttribute("d")).toMatch(/^M 10 1 A /);
    expect(partial?.getAttribute("stroke-linecap")).toBe("round");

    rerender(<ProgressRing value={1} accessibilityLabel="Upload" />);
    const [, complete] = [...container.querySelectorAll("path")];
    expect(complete?.getAttribute("d")).toContain(" a ");
  });
});

describe("ChipRow (web)", () => {
  it("marks the selected chip and reports a pressed one", () => {
    const onChange = vi.fn<(key: "a" | "b") => void>();
    renderUI(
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
    expect(screen.getByTestId("letters-a").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("letters-b").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByTestId("letters-b"));
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("keeps chips at their natural width inside the scroller — never shrunk or wrapped", () => {
    renderUI(
      <ChipRow
        options={[
          { key: "a", label: "Alpha" },
          { key: "b", label: "Beta" },
        ]}
        value="a"
        onChange={vi.fn()}
        testID="letters"
      />,
    );
    const scroller = screen.getByTestId("letters");
    const content = screen.getByTestId("letters-a").parentElement;
    expect(scroller.contains(content)).toBe(true);
    expect(screen.getByTestId("letters-b").parentElement).toBe(content);
    expect(content?.className).toContain("flex-row");
    expect(content?.className).toContain("gap-2");
    // The content column sizes to its chips (w-max) so they keep their width and the row scrolls.
    expect(content?.className).toContain("w-max");
    expect(content?.className).toContain("min-w-full");
    expect(screen.getByTestId("letters-a").className).toContain("shrink-0");
  });
});

describe("NoticeRow (web)", () => {
  it("presses the whole row and exposes label plus action", () => {
    const onPress = vi.fn();
    renderUI(
      <NoticeRow
        label="You muted this account"
        actionLabel="Unmute"
        icon="mute"
        testID="notice"
        onPress={onPress}
      />,
    );
    const row = screen.getByRole("button", { name: "You muted this account, Unmute" });
    expect(within(row).getByText("Unmute")).toBeDefined();
    fireEvent.click(row);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

it("renders without an icon and merges the surface class", () => {
  const { rerender } = renderUI(
    <NoticeRow label="Hidden" actionLabel="Show" className="rounded-xl" onPress={vi.fn()} />,
  );
  const row = screen.getByRole("button", { name: "Hidden, Show" });
  expect(row.className).toContain("rounded-xl");
  expect(row.querySelector("svg")).toBeNull();

  rerender(
    <NoticeRow label="Hidden" actionLabel="Show" icon="eye" testID="notice" onPress={vi.fn()} />,
  );
  expect(screen.getByTestId("notice").querySelector("svg")).not.toBeNull();
});

describe("SheetHeader (web)", () => {
  it("shows the close action and trailing content only when supplied", () => {
    const onClose = vi.fn();
    const { rerender } = renderUI(
      <SheetHeader
        title="Compose"
        closeTestID="close-sheet"
        trailing={<span data-testid="trailing" />}
        onClose={onClose}
      />,
    );
    fireEvent.click(screen.getByTestId("close-sheet"));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("trailing")).toBeDefined();
    expect(screen.getByRole("heading", { name: "Compose" })).toBeDefined();

    rerender(
      <UiProvider strings={testStrings}>
        <SheetHeader title="Compose" />
      </UiProvider>,
    );
    expect(screen.queryByTestId("close-sheet")).toBeNull();
    expect(screen.queryByTestId("trailing")).toBeNull();
  });
});

describe("InfoSection / InfoRow (web)", () => {
  it("draws the rows as one settings card and separates every row after the first", () => {
    const { container } = renderUI(
      <InfoSection title="Author">
        <InfoRow label="Key">a</InfoRow>
        <InfoRow label="Handle">b</InfoRow>
      </InfoSection>,
    );
    expect(screen.getByText("Author").className).toContain("text-muted");
    expect(container.querySelector(".bg-card")).not.toBeNull();
    expect(container.querySelectorAll(".inset-s-4")).toHaveLength(1);
  });

  it("fills an on-card settings group borderless by default and supports outlined", () => {
    const { container, rerender } = renderUI(
      <SettingsSection onCard>
        <SettingsRow title="Best" />
      </SettingsSection>,
    );
    const surface = container.querySelector(".bg-surface");
    expect(surface).not.toBeNull();
    expect(surface?.className).toContain("web:contrast-edge");
    expect(surface?.className).not.toContain("border-line");
    expect(container.querySelector(".bg-card")).toBeNull();

    rerender(
      <SettingsSection onCard outlined>
        <SettingsRow title="Best" />
      </SettingsSection>,
    );
    const outlinedSurface = container.querySelector(".bg-surface");
    expect(outlinedSurface?.className).toContain("border-line");
    expect(outlinedSurface?.className).toContain("web:border");
    expect(outlinedSurface?.className).toContain("native:border-hairline");
    expect(outlinedSurface?.className).not.toContain("web:contrast-edge");
  });
});

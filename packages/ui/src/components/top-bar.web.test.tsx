import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { Text } from "../primitives/text";
import { UiProvider } from "../provider/ui-provider";
import { TopBarScreen } from "./top-bar";

const reducedTransparency = vi.hoisted(() => ({ value: false }));

vi.mock("../hooks/use-reduced-transparency", () => ({
  useReducedTransparency: () => reducedTransparency.value,
}));

function renderBar(ui: ReactElement): void {
  render(<UiProvider strings={testStrings}>{ui}</UiProvider>);
}

afterEach(() => {
  reducedTransparency.value = false;
});

describe("TopBarScreen (web)", () => {
  it("renders a bare string title centred in the row", () => {
    renderBar(
      <TopBarScreen title="Settings">
        <Text>body</Text>
      </TopBarScreen>,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Settings");
    expect(screen.getByText("body")).not.toBeNull();
  });

  it("renders the back button, slots and subtitle when given", () => {
    const back = vi.fn();
    renderBar(
      <TopBarScreen
        title="Following"
        subtitle="Alice"
        trailing={<Text>trailing</Text>}
        onBack={back}
      >
        <Text>body</Text>
      </TopBarScreen>,
    );
    expect(screen.getByText("Alice")).not.toBeNull();
    expect(screen.getByText("trailing")).not.toBeNull();
    screen.getByTestId("header-back").click();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("renders a custom title element without the heading text wrapper", () => {
    renderBar(
      <TopBarScreen title={<Text>custom title</Text>}>
        <Text>body</Text>
      </TopBarScreen>,
    );
    expect(screen.getByText("custom title")).not.toBeNull();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("paints the glass layers when transparency is allowed", () => {
    renderBar(
      <TopBarScreen title="Settings">
        <Text>body</Text>
      </TopBarScreen>,
    );
    const material = document.querySelector("[aria-hidden]");
    expect(material?.querySelectorAll("div").length).toBeGreaterThanOrEqual(2);
  });

  it("falls back to the opaque base fill under prefers-reduced-transparency", () => {
    reducedTransparency.value = true;
    renderBar(
      <TopBarScreen title="Settings">
        <Text>body</Text>
      </TopBarScreen>,
    );
    const material = document.querySelector("[aria-hidden]");
    expect(material?.firstElementChild?.className).toContain("bg-base");
  });

  it("renders the subtitle under a custom title element", () => {
    renderBar(
      <TopBarScreen title={<Text>custom</Text>} subtitle="subtitle line" onBack={() => undefined}>
        <Text>body</Text>
      </TopBarScreen>,
    );
    expect(screen.getByText("subtitle line")).not.toBeNull();
  });

  it("fades the material in once the page scrolls", async () => {
    renderBar(
      <TopBarScreen title="Settings">
        <Text>body</Text>
      </TopBarScreen>,
    );
    const material = document.querySelector<HTMLElement>("[aria-hidden]");
    expect(material?.style.opacity).toBe("0");
    // happy-dom leaves scrollY writable only through scrolling; flip it directly then scroll.
    Object.defineProperty(globalThis, "scrollY", { value: 40, configurable: true });
    globalThis.dispatchEvent(new Event("scroll"));
    await vi.waitFor(() => {
      expect(document.querySelector<HTMLElement>("[aria-hidden]")?.style.opacity).toBe("1");
    });
  });

  it("seats the accessory under the row", () => {
    renderBar(
      <TopBarScreen title="Settings" accessory={<Text>accessory row</Text>}>
        <Text>body</Text>
      </TopBarScreen>,
    );
    expect(screen.getByText("accessory row")).not.toBeNull();
  });
});

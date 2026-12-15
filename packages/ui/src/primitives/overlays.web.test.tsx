import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { HoverCard } from "./hover-card";
import { Link } from "./link";
import { Pressable } from "./pressable";
import { toast } from "./toast";
import { ToastHost } from "./toast-host";
import { Tooltip } from "./tooltip";

function fakeNavigation(): Navigation {
  return {
    push: vi.fn(),
    replace: vi.fn(),
    setSearch: vi.fn(),
    back: vi.fn(),
    canGoBack: vi.fn(() => true),
    preload: vi.fn(),
    home: vi.fn(),
    pushOverlay: vi.fn(() => () => undefined),
  };
}

describe("HoverCard (web)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps the trigger element focusable and opens on hover", async () => {
    render(
      <HoverCard
        trigger={
          <a href="/u/alice" data-testid="profile-link">
            @alice
          </a>
        }
        content={<p>Alice preview</p>}
        openDelay={0}
      />,
    );
    const link = screen.getByTestId("profile-link");
    // Base UI listens for mouseenter on its trigger wrapper; real browsers
    // dispatch it to every crossed ancestor, fireEvent does not.
    fireEvent.mouseEnter(link.parentElement!);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    await expect(screen.findByText("Alice preview")).resolves.not.toBeNull();
  });

  it("opens on hover of a Link trigger that does not forward refs", async () => {
    render(
      <NavigationContext value={fakeNavigation()}>
        <HoverCard
          trigger={
            <Link feedback="row" href="/u/alice">
              @alice
            </Link>
          }
          content={<p>Alice preview</p>}
          openDelay={0}
        />
      </NavigationContext>,
    );
    const link = screen.getByRole("link");
    fireEvent.mouseEnter(link.parentElement!);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    await expect(screen.findByText("Alice preview")).resolves.not.toBeNull();
  });
});

describe("Tooltip (web)", () => {
  it("shows the label on focus of the child element", async () => {
    render(
      <Tooltip label="Compose a post">
        <button type="button">Compose</button>
      </Tooltip>,
    );
    const button = screen.getByRole("button", { name: "Compose" });
    fireEvent.focus(button);
    await expect(screen.findByText("Compose a post")).resolves.not.toBeNull();
  });

  it("shows on focus of a Pressable child that does not forward refs", async () => {
    render(
      <Tooltip label="Compose a post">
        <Pressable feedback="none" accessibilityLabel="Compose">
          +
        </Pressable>
      </Tooltip>,
    );
    fireEvent.focus(screen.getByRole("button", { name: "Compose" }));
    await expect(screen.findByText("Compose a post")).resolves.not.toBeNull();
  });
});

describe("ToastHost (web)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows a toast with aria-live and auto-dismisses", async () => {
    render(<ToastHost />);
    act(() => {
      toast.show({ message: "Post published" });
    });
    const status = await screen.findByText("Post published");
    expect(status.closest("[aria-live]")?.getAttribute("aria-live")).not.toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4500);
    });
    expect(screen.queryByText("Post published")).toBeNull();
  });

  it("renders the action and fires its callback", async () => {
    const onPress = vi.fn();
    render(<ToastHost />);
    act(() => {
      toast.show({ message: "Failed", tone: "danger", action: { label: "Retry", onPress } });
    });
    const action = await screen.findByRole("button", { name: "Retry" });
    act(() => {
      fireEvent.click(action);
    });
    expect(onPress).toHaveBeenCalledTimes(1);
    // Pressing the action dismisses its toast.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.queryByText("Failed")).toBeNull();
  });

  it("dismiss removes the toast", async () => {
    render(<ToastHost />);
    let id = "";
    act(() => {
      id = toast.show({ message: "Dismissable" });
    });
    await screen.findByText("Dismissable");
    await act(async () => {
      toast.dismiss(id);
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.queryByText("Dismissable")).toBeNull();
  });
});

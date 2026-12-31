import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { UiProvider } from "../provider/ui-provider";
import { ScrollRegistrationContext } from "../scroll/scroll-context";
import { ScrollInset } from "../scroll/scroll-inset";
import { createScrollToTopController } from "../scroll/scroll-to-top";
import { testMedia } from "../testing/brands";
import { Dialog } from "./dialog";
import { HoverCard } from "./hover-card";
import { ImageViewer } from "./image-viewer";
import { Link } from "./link";
import { Pressable } from "./pressable";
import { ScrollView } from "./scroll-view";
import { Sheet } from "./sheet";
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

// happy-dom doesn't lay out boxes. Give each root an independently scrollable viewport.
function boundViewport(id: string): void {
  const host = screen.getByTestId(id);
  host.style.overflowY = "auto";
  Object.defineProperty(host, "scrollHeight", { value: 2000, configurable: true });
}

it("portals cannot drive the page", async () => {
  const owner = createScrollToTopController();
  const navigation = fakeNavigation();
  const content = (
    <ScrollView testID="inside">
      <button type="button">Inside</button>
    </ScrollView>
  );
  const page = (layer?: string) => (
    <UiProvider strings={testStrings}>
      <NavigationContext value={navigation}>
        <ScrollRegistrationContext value={owner.register}>
          <ScrollInset bottom={36}>
            <button type="button" data-testid="trigger">
              Open
            </button>
            <ScrollView testID="page">
              <ScrollView testID="nested" />
            </ScrollView>
            <ScrollView horizontal />
            <Sheet open={layer === "sheet"} title="Panel" onOpenChange={vi.fn()}>
              {content}
            </Sheet>
            <Dialog open={layer === "dialog"} title="Dialog" onOpenChange={vi.fn()}>
              {content}
            </Dialog>
            <ImageViewer
              open={layer === "viewer"}
              index={0}
              images={[{ src: testMedia("https://img.test/a.jpg"), alt: "photo" }]}
              onClose={vi.fn()}
              footer={content}
            />
          </ScrollInset>
        </ScrollRegistrationContext>
      </NavigationContext>
    </UiProvider>
  );
  const utils = render(page());
  const trigger = screen.getByTestId("trigger");
  boundViewport("page");
  const jump = vi.spyOn(HTMLElement.prototype, "scrollTo").mockReturnValue(undefined);
  for (const layer of ["sheet", "dialog", "viewer"]) {
    trigger.focus();
    utils.rerender(page(layer));
    const host = await screen.findByTestId("inside");
    expect(host.style.paddingBottom).toBe("");
    expect(host.querySelector("div")?.style.paddingBottom).toBe("");
    screen.getByText("Inside").focus();
    expect(host.contains(document.activeElement)).toBe(true);
    fireEvent.scroll(host, { target: { scrollTop: 50 } });
    jump.mockClear();
    owner.scrollToTop();
    expect(jump.mock.contexts).toStrictEqual([screen.getByTestId("page")]);
    utils.rerender(page());
    await waitFor(() => {
      expect(document.activeElement).toBe(trigger);
    });
  }
  utils.unmount();
  jump.mockClear();
  owner.scrollToTop();
  expect(jump).not.toHaveBeenCalled();
  jump.mockRestore();
});

const actions = ["replace", "open", "close", "unmount", "remount"] as const;
type Action = (typeof actions)[number];

function* histories(prefix: Action[] = []): Generator<Action[]> {
  if (prefix.length === 3) {
    yield prefix;
    return;
  }
  for (const action of actions) {
    yield* histories([...prefix, action]);
  }
}

function checkOwners(): void {
  const jump = vi.spyOn(HTMLElement.prototype, "scrollTo").mockReturnValue(undefined);
  const owners = [createScrollToTopController(), createScrollToTopController()] as const;
  const portal = createScrollToTopController();
  const page = render(<></>);
  const other = render(
    <ScrollRegistrationContext value={owners[1].register}>
      <ScrollView testID="other" />
    </ScrollRegistrationContext>,
  );
  boundViewport("other");
  function replay(sequence: Action[]): void {
    let [outer] = owners;
    let mounted = true;
    let open = false;
    function step(): void {
      const view = mounted ? <ScrollView testID="primary" /> : null;
      page.rerender(
        <ScrollRegistrationContext value={outer.register}>
          {open ? (
            <ScrollRegistrationContext value={portal.register}>{view}</ScrollRegistrationContext>
          ) : (
            view
          )}
        </ScrollRegistrationContext>,
      );
      if (mounted) {
        boundViewport("primary");
      }
      for (const owner of [...owners, portal]) {
        jump.mockClear();
        owner.scrollToTop();
        const expected = [];
        if (owner === owners[1]) {
          expected.push(screen.getByTestId("other"));
        }
        if (mounted && owner === (open ? portal : outer)) {
          expected.push(screen.getByTestId("primary"));
        }
        expect(jump.mock.contexts).toHaveLength(expected.length);
        for (const host of expected) {
          expect(jump.mock.contexts).toContain(host);
        }
      }
    }
    step();
    for (const action of sequence) {
      switch (action) {
        case "replace":
          outer = outer === owners[0] ? owners[1] : owners[0];
          break;
        case "open":
          open = true;
          break;
        case "close":
          open = false;
          break;
        case "unmount":
          mounted = false;
          break;
        case "remount":
          mounted = true;
          break;
      }
      step();
    }
  }
  for (const sequence of histories()) {
    replay(sequence);
  }
  for (const action of actions) {
    replay(actions.flatMap((next) => [action, next, "replace", "remount"]));
  }
  page.unmount();
  other.unmount();
  jump.mockClear();
  for (const owner of [...owners, portal]) {
    owner.scrollToTop();
  }
  expect(jump).not.toHaveBeenCalled();
  jump.mockRestore();
}

it("routes each jump to the nearest live owner across two roots", checkOwners);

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

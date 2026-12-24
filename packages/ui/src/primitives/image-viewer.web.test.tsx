import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { HTMLAttributes, ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { UiProvider } from "../provider/ui-provider";
import { testMedia } from "../testing/brands";
import { ImageViewer } from "./image-viewer";
import { ScopedTheme } from "./scoped-theme.web";
import { Sheet } from "./sheet.web";

// The lightbox and its plugins load lazily on first open; the stub renders the custom chrome the
// wrapper wires through `render` overrides (close, prev/next, controls) and exposes the props so
// the tests check the component's contract, not the library's.
const lightbox = vi.hoisted(() => ({
  props: undefined as Record<string, unknown> | undefined,
  zoom: { name: "zoom-stub" },
  controller: { prev: vi.fn(), next: vi.fn() },
  navState: { prevDisabled: false, nextDisabled: false },
}));

vi.mock("yet-another-react-lightbox", async () => {
  const React = await import("react");
  const { createPortal } = await import("react-dom");
  return {
    Lightbox: (props: Record<string, unknown>): ReactElement => {
      lightbox.props = props;
      const overrides = props["render"] as Record<string, () => ReactNode> | undefined;
      const portal = props["portal"] as
        | { container?: HTMLAttributes<HTMLDivElement> | undefined }
        | undefined;
      React.useEffect(() => {
        const onKeyDown = (event: KeyboardEvent): void => {
          if (event.key === "Escape") {
            (props["close"] as () => void)();
          }
        };
        document.addEventListener("keydown", onKeyDown);
        return () => {
          document.removeEventListener("keydown", onKeyDown);
        };
      });
      return createPortal(
        React.createElement(
          "div",
          { "data-testid": "lightbox", ...portal?.container },
          overrides?.["buttonClose"]?.(),
          overrides?.["buttonPrev"]?.(),
          overrides?.["buttonNext"]?.(),
          overrides?.["controls"]?.(),
        ),
        document.body,
      );
    },
    useController: () => ({
      close: () => {
        (lightbox.props?.["close"] as (() => void) | undefined)?.();
      },
      prev: lightbox.controller.prev,
      next: lightbox.controller.next,
    }),
    useNavigationState: () => lightbox.navState,
  };
});
vi.mock("yet-another-react-lightbox/plugins/zoom", () => ({ default: lightbox.zoom }));
vi.mock("yet-another-react-lightbox/styles.css", () => ({}));

const IMAGES = [
  { src: testMedia("https://img.test/a.jpg"), alt: "first" },
  { src: testMedia("https://img.test/b.jpg"), alt: "second" },
  { src: testMedia("https://img.test/c.jpg"), alt: "third" },
];

function stubBreakpoint(width: number): void {
  vi.stubGlobal("matchMedia", (query: string) => {
    const match = /\(min-width:\s*(\d+)px\)/.exec(query);
    const px = match === null ? 0 : Number(match[1]);
    return {
      matches: width >= px,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      onchange: null,
      dispatchEvent: () => false,
    };
  });
}

function makeNavigation(): Navigation {
  return {
    push: vi.fn(),
    replace: vi.fn(),
    setSearch: vi.fn(),
    back: vi.fn(),
    canGoBack: vi.fn(() => true),
    preload: vi.fn(),
    home: vi.fn(),
    pushOverlay: vi.fn((_onBack: () => void) => () => undefined),
  };
}

function renderViewer(ui: ReactElement): ReturnType<typeof render> {
  return render(
    <UiProvider>
      <NavigationContext value={makeNavigation()}>{ui}</NavigationContext>
    </UiProvider>,
  );
}

function containerRight(): number {
  const styles = lightbox.props?.["styles"] as { container: { right: number } } | undefined;
  if (styles === undefined) {
    throw new Error("lightbox styles missing");
  }
  return styles.container.right;
}

// The lazily imported lightbox module can exceed RTL's 1s default wait on a cold transform when
// the whole suite shares one worker.
async function findByTestId(testid: string): Promise<HTMLElement> {
  return screen.findByTestId(testid);
}

describe("ImageViewer (web)", () => {
  it("renders nothing while closed", async () => {
    const view = renderViewer(
      <ImageViewer images={IMAGES} index={0} open={false} onClose={vi.fn()} />,
    );
    expect(view.container.firstChild).toBeNull();
    await Promise.resolve();
    expect(lightbox.props).toBeUndefined();
  });

  it("opens the lazily loaded lightbox at the requested index", async () => {
    renderViewer(<ImageViewer images={IMAGES} index={1} open onClose={vi.fn()} />);
    await findByTestId("lightbox");
    expect(lightbox.props).toMatchObject({
      open: true,
      index: 1,
      slides: [
        { src: testMedia("https://img.test/a.jpg"), alt: "first" },
        { src: testMedia("https://img.test/b.jpg"), alt: "second" },
        { src: testMedia("https://img.test/c.jpg"), alt: "third" },
      ],
      controller: { closeOnBackdropClick: true },
      plugins: [lightbox.zoom],
    });
  });

  it("closes through the close button", async () => {
    const onClose = vi.fn();
    renderViewer(<ImageViewer images={IMAGES} index={0} open onClose={onClose} />);
    await findByTestId("image-viewer-close");
    act(() => {
      fireEvent.click(screen.getByTestId("image-viewer-close"));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("pages through the prev and next buttons, hiding them at the ends", async () => {
    const first = renderViewer(<ImageViewer images={IMAGES} index={1} open onClose={vi.fn()} />);
    await findByTestId("image-viewer-prev");
    act(() => {
      fireEvent.click(screen.getByTestId("image-viewer-prev"));
      fireEvent.click(screen.getByTestId("image-viewer-next"));
    });
    expect(lightbox.controller.prev).toHaveBeenCalledTimes(1);
    expect(lightbox.controller.next).toHaveBeenCalledTimes(1);
    lightbox.navState.prevDisabled = true;
    lightbox.navState.nextDisabled = true;
    first.unmount();
    renderViewer(<ImageViewer images={IMAGES} index={0} open onClose={vi.fn()} />);
    await findByTestId("lightbox");
    expect(screen.queryByTestId("image-viewer-prev")).toBeNull();
    expect(screen.queryByTestId("image-viewer-next")).toBeNull();
    lightbox.navState.prevDisabled = false;
    lightbox.navState.nextDisabled = false;
  });

  it("closes on Escape", async () => {
    const onClose = vi.fn();
    renderViewer(<ImageViewer images={IMAGES} index={0} open onClose={onClose} />);
    await findByTestId("lightbox");
    act(() => {
      fireEvent.keyDown(document, { key: "Escape" });
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps viewer menu actions at the root while ordinary viewer sheets keep the scope", async () => {
    stubBreakpoint(375);
    document.documentElement.dataset["brand"] = "qntx";
    document.documentElement.dataset["theme"] = "light";
    try {
      renderViewer(
        <ScopedTheme theme="dark" brand="meowl">
          <ImageViewer
            images={IMAGES}
            index={0}
            open
            onClose={vi.fn()}
            menuItems={() => [
              {
                key: "read",
                label: "Read",
                onSelect: () => undefined,
                testID: "viewer-menu-read",
              },
            ]}
            overlays={
              <Sheet open onOpenChange={() => undefined} title="Viewer sheet">
                <span data-testid="viewer-sheet-body">sheet</span>
              </Sheet>
            }
          />
        </ScopedTheme>,
      );
      const viewer = await findByTestId("lightbox");
      act(() => {
        fireEvent.click(screen.getByTestId("image-viewer-menu"));
      });
      const action = await screen.findByTestId("viewer-menu-read");
      await waitFor(() => {
        expect(viewer.contains(action)).toBe(true);
      });
      expect(action.closest("[data-theme]")).toBe(document.documentElement);

      for (const testid of ["viewer-sheet-body", "image-viewer-close"]) {
        const boundary = screen.getByTestId(testid).closest<HTMLElement>("[data-theme]");
        expect(boundary).not.toBe(document.documentElement);
        expect(boundary?.dataset["theme"]).toBe("dark");
        expect(boundary?.dataset["brand"]).toBe("meowl");
      }
    } finally {
      delete document.documentElement.dataset["brand"];
      delete document.documentElement.dataset["theme"];
    }
  });

  it("renders the footer under the image", async () => {
    renderViewer(
      <ImageViewer
        images={IMAGES}
        index={0}
        open
        onClose={vi.fn()}
        footer={<div data-testid="note-actions">actions</div>}
      />,
    );
    const footer = await findByTestId("image-viewer-footer");
    expect(footer.textContent).toContain("actions");
  });

  it("opens the aside by default at lg and toggles it closed", async () => {
    stubBreakpoint(1280);
    renderViewer(
      <ImageViewer
        images={IMAGES}
        index={0}
        open
        onClose={vi.fn()}
        aside={<div data-testid="thread-panel">thread</div>}
      />,
    );
    const aside = await findByTestId("image-viewer-aside");
    expect(aside.textContent).toContain("thread");
    expect(containerRight()).toBe(350);
    // The [menu][toggle] group rides the stage's top-right edge: 12px in from the aside while it
    // is open, back to 12px from the window edge once it closes.
    expect(screen.getByTestId("image-viewer-top-controls").style.right).toBe("362px");
    act(() => {
      fireEvent.click(screen.getByTestId("image-viewer-aside-toggle"));
    });
    expect(screen.queryByTestId("image-viewer-aside")).toBeNull();
    expect(containerRight()).toBe(0);
    expect(screen.getByTestId("image-viewer-top-controls").style.right).toBe("12px");
  });

  it("hides the aside toggle below lg", async () => {
    stubBreakpoint(390);
    renderViewer(
      <ImageViewer
        images={IMAGES}
        index={0}
        open
        onClose={vi.fn()}
        aside={<div data-testid="thread-panel">thread</div>}
      />,
    );
    await findByTestId("lightbox");
    expect(screen.queryByTestId("image-viewer-aside-toggle")).toBeNull();
    expect(screen.queryByTestId("image-viewer-aside")).toBeNull();
    // Below `sm` the backdrop is opaque — the app's own chrome must not ghost through.
    const styles = lightbox.props?.["styles"] as
      | { container: { backgroundColor: string } }
      | undefined;
    expect(styles?.container.backgroundColor).toBe("var(--color-scrim)");
  });
});

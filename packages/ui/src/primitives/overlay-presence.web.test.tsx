import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vite-plus/test";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { Dialog } from "./dialog";
import { useOverlayOpen, useOverlayPresence } from "./overlay-presence";

function Probe({ open }: { open: boolean }): ReactElement {
  useOverlayPresence(open);
  return <></>;
}

function State(): ReactElement {
  return <output data-testid="open">{useOverlayOpen() ? "yes" : "no"}</output>;
}

const navigation: Navigation = {
  push: () => undefined,
  replace: () => undefined,
  setSearch: () => undefined,
  back: () => undefined,
  canGoBack: () => false,
  preload: () => undefined,
  home: () => undefined,
  pushOverlay: () => () => undefined,
};

describe("useOverlayOpen", () => {
  it("tracks open, close and unmount", () => {
    const view = render(
      <>
        <Probe open />
        <State />
      </>,
    );
    expect(screen.getByTestId("open")?.textContent).toBe("yes");
    view.rerender(
      <>
        <Probe open={false} />
        <State />
      </>,
    );
    expect(screen.getByTestId("open")?.textContent).toBe("no");
    view.unmount();
    const second = render(<State />);
    expect(screen.getByTestId("open")?.textContent).toBe("no");
    second.unmount();
  });

  it("stays true while any overlay is open", () => {
    const view = render(
      <>
        <Probe open />
        <Probe open />
        <State />
      </>,
    );
    view.rerender(
      <>
        <Probe open />
        <Probe open={false} />
        <State />
      </>,
    );
    expect(screen.getByTestId("open")?.textContent).toBe("yes");
    view.rerender(
      <>
        <Probe open={false} />
        <Probe open={false} />
        <State />
      </>,
    );
    expect(screen.getByTestId("open")?.textContent).toBe("no");
  });

  it("is true while a Dialog is open and false once it closes", () => {
    const view = render(
      <NavigationContext value={navigation}>
        <Dialog open onOpenChange={() => undefined} title="Title">
          <State />
        </Dialog>
      </NavigationContext>,
    );
    expect(screen.getByTestId("open")?.textContent).toBe("yes");
    view.rerender(
      <NavigationContext value={navigation}>
        <Dialog open={false} onOpenChange={() => undefined} title="Title">
          <State />
        </Dialog>
      </NavigationContext>,
    );
    expect(screen.getByTestId("open")?.textContent).toBe("no");
  });
});

import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import type { Mock } from "vite-plus/test";
import { describe, expect, it, vi } from "vite-plus/test";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { testHttp } from "../testing/brands";
import { Link } from "./link";

function makeNavigation(): Navigation & {
  push: Mock;
  replace: Mock;
  setSearch: Mock;
} {
  return {
    push: vi.fn((_href: string): void => undefined),
    replace: vi.fn((_href: string): void => undefined),
    setSearch: vi.fn(),
    back: vi.fn((): void => undefined),
    canGoBack: () => false,
    preload: vi.fn((_href: string): void => undefined),
    home: () => undefined,
    pushOverlay: () => () => undefined,
  };
}

function Providers({
  navigation,
  children,
}: {
  navigation: Navigation;
  children: ReactNode;
}): ReactElement {
  return <NavigationContext value={navigation}>{children}</NavigationContext>;
}

describe("Link (web)", () => {
  it("applies the flex layout base so layout classes work on the anchor", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <Link feedback="row" href="/explore" className="flex-row">
          explore
        </Link>
      </Providers>,
    );
    const el = screen.getByRole("link");
    expect(el.className).toContain("mv");
    expect(el.className).toContain("flex-row");
  });

  it("pushes in-app href on plain left click", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <Link feedback="row" href="/explore">
          explore
        </Link>
      </Providers>,
    );
    const el = screen.getByRole("link");
    expect(el.getAttribute("href")).toBe("/explore");
    fireEvent.click(el, { button: 0 });
    expect(navigation.push).toHaveBeenCalledWith("/explore");
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("replaces when replace is set", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <Link feedback="row" href="/explore" replace>
          explore
        </Link>
      </Providers>,
    );
    fireEvent.click(screen.getByRole("link"));
    expect(navigation.replace).toHaveBeenCalledWith("/explore");
  });

  it("keeps browser behavior for modifier and middle clicks", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <Link feedback="row" href="/explore">
          explore
        </Link>
      </Providers>,
    );
    const el = screen.getByRole("link");
    for (const init of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { button: 1 }]) {
      fireEvent.click(el, init);
    }
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("opens absolute URLs externally with target blank and noopener", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <Link feedback="row" href={testHttp("https://example.com")}>
          site
        </Link>
      </Providers>,
    );
    const el = screen.getByRole("link");
    expect(el.getAttribute("target")).toBe("_blank");
    expect(el.getAttribute("rel")).toBe("noopener noreferrer");
    fireEvent.click(el);
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("opens an uppercase-scheme URL externally (AU4-07)", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <Link feedback="row" href={testHttp("HTTPS://evil.example/login")}>
          site
        </Link>
      </Providers>,
    );
    const el = screen.getByRole("link");
    expect(el.getAttribute("target")).toBe("_blank");
    expect(el.getAttribute("rel")).toBe("noopener noreferrer");
    fireEvent.click(el, { button: 0 });
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("a protocol-relative href is inert — no destination, no router call", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <Link feedback="row" href="//evil.example">
          site
        </Link>
      </Providers>,
    );
    // An <a> without href carries no link role — query the text instead.
    const el = screen.getByText("site");
    expect(el.getAttribute("href")).toBeNull();
    expect(el.getAttribute("target")).toBeNull();
    fireEvent.click(el, { button: 0 });
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("a forced non-http href (nostr:) is inert", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <Link
          feedback="row"
          href={testHttp("nostr:note1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqy352ehh")}
        >
          site
        </Link>
      </Providers>,
    );
    const el = screen.getByText("site");
    expect(el.getAttribute("href")).toBeNull();
    fireEvent.click(el, { button: 0 });
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("keeps browser behavior when target is set", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <Link feedback="row" href="/explore" target="_self">
          explore
        </Link>
      </Providers>,
    );
    fireEvent.click(screen.getByRole("link"));
    expect(navigation.push).not.toHaveBeenCalled();
  });
});

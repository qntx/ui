import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import type { Mock } from "vite-plus/test";
import { describe, expect, it, vi } from "vite-plus/test";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { testHttp } from "../testing/brands";
import { InlineLink } from "./inline-link";
import { Text } from "./text";

function makeNavigation(): Navigation & { push: Mock; replace: Mock } {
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

describe("InlineLink (web)", () => {
  it("stays an inline anchor — no `mv` flex base — so it can sit inside flowing text", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <Text>
          see <InlineLink href="/users/npub1abc">@name</InlineLink> for details
        </Text>
      </Providers>,
    );
    const el = screen.getByRole("link", { name: "@name" });
    expect(el.className).not.toContain("mv");
    expect(getComputedStyle(el).display).not.toBe("flex");
  });

  it("pushes in-app href on plain left click like Link", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <InlineLink href="/explore">explore</InlineLink>
      </Providers>,
    );
    fireEvent.click(screen.getByRole("link"), { button: 0 });
    expect(navigation.push).toHaveBeenCalledWith("/explore");
  });

  it("opens an uppercase-scheme URL externally (AU4-07)", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <InlineLink href={testHttp("HTTPS://evil.example/login")}>site</InlineLink>
      </Providers>,
    );
    const el = screen.getByRole("link");
    fireEvent.click(el, { button: 0 });
    expect(navigation.push).not.toHaveBeenCalled();
    expect(el.getAttribute("target")).toBe("_blank");
    expect(el.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("lets external hrefs navigate natively and targets _blank", () => {
    const navigation = makeNavigation();
    render(
      <Providers navigation={navigation}>
        <InlineLink href={testHttp("https://example.com")}>site</InlineLink>
      </Providers>,
    );
    const el = screen.getByRole("link");
    fireEvent.click(el, { button: 0 });
    expect(navigation.push).not.toHaveBeenCalled();
    expect(el.getAttribute("target")).toBe("_blank");
    expect(el.getAttribute("rel")).toBe("noopener noreferrer");
  });
});

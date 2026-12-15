import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { openBrowserAsync } from "expo-web-browser";
import type { ReactElement, ReactNode } from "react";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { testHttp } from "../testing/brands";
import { Link } from "./link";
import { Text } from "./text";

jest.mock("expo-web-browser", () => ({
  openBrowserAsync: jest.fn(),
}));

function makeNavigation(): Navigation {
  return {
    push: jest.fn((_href: string): void => undefined),
    replace: jest.fn((_href: string): void => undefined),
    setSearch: jest.fn(),
    back: jest.fn((): void => undefined),
    canGoBack: () => false,
    preload: jest.fn((_href: string): void => undefined),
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

describe("Link (native)", () => {
  beforeEach(() => {
    jest.mocked(openBrowserAsync).mockClear();
  });

  it("is discoverable as a link", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <Link feedback="row" href="/explore">
          <Text>explore</Text>
        </Link>
      </Providers>,
    );
    expect(screen.getByRole("link")).toBeOnTheScreen();
  });

  it("pushes in-app href on press", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <Link feedback="row" href="/explore">
          <Text>explore</Text>
        </Link>
      </Providers>,
    );
    await fireEvent.press(screen.getByRole("link"));
    expect(navigation.push).toHaveBeenCalledWith("/explore");
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(openBrowserAsync).not.toHaveBeenCalled();
  });

  it("replaces when replace is set", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <Link feedback="row" href="/explore" replace>
          <Text>explore</Text>
        </Link>
      </Providers>,
    );
    await fireEvent.press(screen.getByRole("link"));
    expect(navigation.replace).toHaveBeenCalledWith("/explore");
  });

  it("opens absolute URLs in the in-app browser", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <Link feedback="row" href={testHttp("https://example.com")}>
          <Text>site</Text>
        </Link>
      </Providers>,
    );
    await fireEvent.press(screen.getByRole("link"));
    expect(openBrowserAsync).toHaveBeenCalledWith("https://example.com");
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("opens an uppercase-scheme URL in the in-app browser (AU4-07)", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <Link feedback="row" href={testHttp("HTTPS://evil.example/login")}>
          <Text>site</Text>
        </Link>
      </Providers>,
    );
    await fireEvent.press(screen.getByRole("link"));
    expect(openBrowserAsync).toHaveBeenCalledWith("HTTPS://evil.example/login");
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("a protocol-relative href is inert — no browser, no router", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <Link feedback="row" href="//evil.example">
          <Text>site</Text>
        </Link>
      </Providers>,
    );
    await fireEvent.press(screen.getByRole("link"));
    expect(openBrowserAsync).not.toHaveBeenCalled();
    expect(navigation.push).not.toHaveBeenCalled();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("a forced non-http href (nostr:) is inert", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <Link
          feedback="row"
          href={testHttp("nostr:note1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqy352ehh")}
        >
          <Text>site</Text>
        </Link>
      </Providers>,
    );
    await fireEvent.press(screen.getByRole("link"));
    expect(openBrowserAsync).not.toHaveBeenCalled();
    expect(navigation.push).not.toHaveBeenCalled();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("refuses an external href that is not http(s)", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        {/* oxlint-disable-next-line eslint/no-script-url -- a malicious URL must be rejected */}
        <Link feedback="row" href={testHttp("javascript:alert(1)")}>
          <Text>site</Text>
        </Link>
      </Providers>,
    );
    await fireEvent.press(screen.getByRole("link"));
    expect(openBrowserAsync).not.toHaveBeenCalled();
    expect(navigation.push).not.toHaveBeenCalled();
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});

import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";

import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { openExternalUrl } from "../platform/open-external-url";
import { testHttp } from "../testing/brands";
import { InlineLink } from "./inline-link";
import { Text } from "./text";

jest.mock("../platform/open-external-url", () => ({
  openExternalUrl: jest.fn(),
}));

const openExternal = jest.mocked(openExternalUrl);

function makeNavigation(): Navigation & { push: ReturnType<typeof jest.fn> } {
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

describe("InlineLink (native)", () => {
  it("sits inside flowing text and keeps its accessibility label", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <Text>
          see{" "}
          <InlineLink href="/users/npub1abc" accessibilityLabel="profile">
            @name
          </InlineLink>{" "}
          for details
        </Text>
      </Providers>,
    );
    expect(screen.getByLabelText("profile")).toBeOnTheScreen();
  });

  it("pushes an in-app href on press like Link", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <InlineLink href="/explore">explore</InlineLink>
      </Providers>,
    );
    await fireEvent.press(screen.getByText("explore"));
    expect(navigation.push).toHaveBeenCalledWith("/explore");
  });

  it("opens external https hrefs in the in-app browser (AU4-07)", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <InlineLink href={testHttp("https://example.com")}>site</InlineLink>
      </Providers>,
    );
    await fireEvent.press(screen.getByText("site"));
    expect(navigation.push).not.toHaveBeenCalled();
    expect(openExternal).toHaveBeenCalledWith(testHttp("https://example.com"));
  });

  it("opens an uppercase-scheme URL externally", async () => {
    const navigation = makeNavigation();
    await render(
      <Providers navigation={navigation}>
        <InlineLink href={testHttp("HTTPS://evil.example/login")}>site</InlineLink>
      </Providers>,
    );
    await fireEvent.press(screen.getByText("site"));
    expect(navigation.push).not.toHaveBeenCalled();
    expect(openExternal).toHaveBeenCalledWith(testHttp("HTTPS://evil.example/login"));
  });
});

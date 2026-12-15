import { renderHook } from "@testing-library/react";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it } from "vite-plus/test";

import {
  TabBarSuppressedContext,
  TabBarSuppressionContext,
  useSuppressTabBar,
  useTabBarSuppressed,
} from "./scroll-chrome";

function Shell({ children }: { children: ReactNode }): ReactElement {
  const [suppressed, setSuppressed] = useState(false);
  return (
    <TabBarSuppressionContext value={setSuppressed}>
      <TabBarSuppressedContext value={suppressed}>{children}</TabBarSuppressedContext>
    </TabBarSuppressionContext>
  );
}

describe("useSuppressTabBar", () => {
  it("suppresses while active and releases on deactivation", () => {
    let active = false;
    const { result, rerender } = renderHook(
      () => {
        useSuppressTabBar(active);
        return useTabBarSuppressed();
      },
      { wrapper: Shell },
    );
    expect(result.current).toBe(false);
    active = true;
    rerender();
    expect(result.current).toBe(true);
    active = false;
    rerender();
    expect(result.current).toBe(false);
  });

  it("releases on unmount", () => {
    const { result, unmount } = renderHook(
      () => {
        useSuppressTabBar(true);
        return useTabBarSuppressed();
      },
      { wrapper: Shell },
    );
    expect(result.current).toBe(true);
    unmount();
  });

  it("is a no-op without a provider", () => {
    const { result } = renderHook(() => {
      useSuppressTabBar(true);
      return useTabBarSuppressed();
    });
    expect(result.current).toBe(false);
  });
});

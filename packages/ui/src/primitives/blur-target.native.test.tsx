import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { Component } from "react";
import type { ReactElement, ReactNode } from "react";
import type * as ReactModule from "react";
import type * as RNModule from "react-native";
import { View } from "react-native";

import { ChromeBlurTargetProvider, ScreenBlurTarget } from "./blur-target";
import { useChromeBlurTarget } from "./blur-target-context";
import type { BlurTargetRef } from "./blur-target.types";

// jest-expo has no native modules for these surfaces; stub them so each branch is assertable.
jest.mock("expo-blur", () => {
  const { createElement } = jest.requireActual<typeof ReactModule>("react");
  const { View } = jest.requireActual<typeof RNModule>("react-native");
  return {
    BlurView: (props: Record<string, unknown>): ReactElement => createElement(View, props),
    BlurTargetView: (props: Record<string, unknown>): ReactElement => createElement(View, props),
  };
});
jest.mock("uniwind", () => ({
  useUniwind: () => ({ theme: "light" }),
  useResolveClassNames: () => ({ backgroundColor: "#ffffff" }),
  withUniwind: (component: unknown) => component,
}));

const seenAtMount: unknown[] = [];

// Reads the target the way expo-blur's BlurView does: `blurTarget.current` in componentDidMount.
class TargetProbe extends Component<{ blurTarget?: BlurTargetRef | undefined }> {
  override componentDidMount(): void {
    seenAtMount.push(this.props.blurTarget?.current);
  }
  override render(): ReactNode {
    return null;
  }
}

function ChromeSurface(): ReactElement {
  const blurTarget = useChromeBlurTarget();
  return <TargetProbe blurTarget={blurTarget} />;
}

beforeEach(() => {
  seenAtMount.length = 0;
});

describe("ChromeBlurTarget", () => {
  it("a surface mounting in the commit that removes the screen never sees the deleted node", async () => {
    const api = await render(
      <ChromeBlurTargetProvider>
        <ScreenBlurTarget>
          <View />
        </ScreenBlurTarget>
      </ChromeBlurTargetProvider>,
    );
    // The modal-close commit: the screen's subtree is deleted while chrome mounts in the same pass.
    await api.rerender(
      <ChromeBlurTargetProvider>
        <ChromeSurface />
      </ChromeBlurTargetProvider>,
    );
    expect(seenAtMount[0]).toBeNull();
  });

  it("a surface mounting under a live screen sees its instance", async () => {
    const api = await render(
      <ChromeBlurTargetProvider>
        <ScreenBlurTarget>
          <View />
        </ScreenBlurTarget>
      </ChromeBlurTargetProvider>,
    );
    await api.rerender(
      <ChromeBlurTargetProvider>
        <ScreenBlurTarget>
          <View />
        </ScreenBlurTarget>
        <ChromeSurface />
      </ChromeBlurTargetProvider>,
    );
    expect(seenAtMount[0]).not.toBeNull();
  });
});

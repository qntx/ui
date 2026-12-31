import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { ScrollView as RNScrollView } from "react-native";
import type * as Reanimated from "react-native-reanimated";
import { useSharedValue } from "react-native-reanimated";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { ScrollDefaultsContext, ScrollRegistrationContext } from "../scroll/scroll-context";
import { ScrollInset } from "../scroll/scroll-inset";
import { createScrollToTopController } from "../scroll/scroll-to-top";
import { testMedia } from "../testing/brands";
import { Dialog } from "./dialog";
import { HoverCard } from "./hover-card";
import { ImageViewer } from "./image-viewer";
import { Pressable } from "./pressable";
import { ScrollView } from "./scroll-view";
import { Sheet } from "./sheet";
import { Text } from "./text";
import { Tooltip } from "./tooltip";

jest.mock("react-native-zoom-toolkit", () => ({ Gallery: () => null }));
jest.mock("expo-image", () => ({ Image: () => null }));

// Reanimated's Jest handler is a no-op. Deliver host events to the worklets instead.
jest.mock("react-native-reanimated", () => ({
  ...jest.requireActual<typeof Reanimated>("react-native-reanimated"),
  useAnimatedScrollHandler:
    (handlers: Record<string, (event: unknown) => void>) =>
    ({ nativeEvent }: { nativeEvent: { eventName: string } }) =>
      handlers[nativeEvent.eventName]?.(nativeEvent),
}));

it("portals cannot drive the page", async () => {
  const owner = createScrollToTopController();
  const scrollTo = jest.spyOn(RNScrollView.prototype, "scrollTo").mockReturnValue(undefined);
  const drag = jest.fn();
  const { result } = await renderHook(() => useSharedValue(0));
  const scrollOffset = result.current;
  function Page({ open }: { open: boolean }): ReactElement {
    const props = { open, onOpenChange: jest.fn(), title: "Panel" };
    return (
      <UiProvider strings={testStrings}>
        <ScrollRegistrationContext value={owner.register}>
          <ScrollDefaultsContext
            value={{ scrollOffset, contentPaddingTop: 123, onScrollBeginDrag: drag }}
          >
            <ScrollInset bottom={36}>
              <ScrollView testID="page">
                <ScrollView testID="nested" />
              </ScrollView>
              <ScrollView horizontal />
              <Sheet {...props}>
                <ScrollView testID="sheet" />
              </Sheet>
              <Dialog {...props}>
                <ScrollView testID="dialog" />
              </Dialog>
              <ImageViewer
                open={open}
                index={0}
                images={[{ src: testMedia("https://img.test/a.jpg"), alt: "photo" }]}
                onClose={jest.fn()}
                footer={<ScrollView testID="viewer" />}
              />
            </ScrollInset>
          </ScrollDefaultsContext>
        </ScrollRegistrationContext>
      </UiProvider>
    );
  }
  const utils = await render(<Page open />);
  const move = async (id: string, y: number): Promise<void> => {
    const host = screen.getByTestId(id);
    await fireEvent.scroll(host, { nativeEvent: { eventName: "onBeginDrag" } });
    await fireEvent.scroll(host, {
      nativeEvent: { eventName: "onScroll", contentOffset: { x: 0, y } },
    });
  };
  await move("page", 44);
  expect(scrollOffset.get()).toBe(44);
  expect(drag).toHaveBeenCalledTimes(1);
  for (const id of ["sheet", "dialog", "viewer", "nested"]) {
    expect(screen.getByTestId(id).props["contentContainerStyle"]).toBeUndefined();
    await move(id, 80);
    expect(scrollOffset.get()).toBe(44);
    expect(drag).toHaveBeenCalledTimes(1);
  }
  owner.scrollToTop();
  expect(scrollTo).toHaveBeenCalledTimes(1);
  await utils.rerender(<Page open={false} />);
  await utils.rerender(<Page open={false} />);
  await utils.rerender(<Page open />);
  owner.scrollToTop();
  expect(scrollTo).toHaveBeenCalledTimes(2);
  await utils.unmount();
  owner.scrollToTop();
  expect(scrollTo).toHaveBeenCalledTimes(2);
  scrollTo.mockRestore();
});

describe("HoverCard (native)", () => {
  it("renders only the trigger", async () => {
    await render(
      <HoverCard
        trigger={
          <Pressable feedback="row" accessibilityLabel="profile">
            <Text>@alice</Text>
          </Pressable>
        }
        content={<Text>preview</Text>}
      />,
    );
    expect(screen.getByText("@alice")).toBeOnTheScreen();
    expect(screen.queryByText("preview")).toBeNull();
  });
});

describe("Tooltip (native)", () => {
  it("renders only the children", async () => {
    await render(
      <Tooltip label="Compose a post">
        <Pressable feedback="row" accessibilityLabel="compose">
          <Text>Compose</Text>
        </Pressable>
      </Tooltip>,
    );
    expect(screen.getByLabelText("compose")).toBeOnTheScreen();
    expect(screen.queryByText("Compose a post")).toBeNull();
  });
});

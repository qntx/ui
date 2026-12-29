import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement, ReactNode } from "react";
import { ScrollView as RNScrollView } from "react-native";
import { useSharedValue } from "react-native-reanimated";

import { TopBarScrollContext } from "../components/top-bar-scroll";
import { ScrollInset } from "../scroll/scroll-inset";
import { createScrollToTopController } from "../scroll/scroll-to-top";
import { ScrollToTopScope } from "../scroll/scroll-to-top-scope";
import { ScrollView } from "./scroll-view";
import { Text } from "./text";

function TopBarHarness({ children }: { readonly children: ReactNode }): ReactElement {
  const scrollOffset = useSharedValue(0);
  const hidden = useSharedValue(0);
  return (
    <TopBarScrollContext
      value={{
        scrollOffset,
        hidden,
        contentPaddingTop: 123,
        progressViewOffset: 123,
        onScrollBeginDrag: () => undefined,
        onMomentumScrollBegin: () => undefined,
        onScrollEndDrag: () => undefined,
        onMomentumScrollEnd: () => undefined,
      }}
    >
      {children}
    </TopBarScrollContext>
  );
}

describe("ScrollView (native)", () => {
  it("only the outer vertical host pays", async () => {
    for (const bottom of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(
        render(
          <ScrollInset bottom={bottom}>
            <ScrollView />
          </ScrollInset>,
        ),
      ).rejects.toThrow(new RangeError("Invalid scroll inset"));
    }
    await render(
      <ScrollInset bottom={80}>
        <ScrollInset bottom={36}>
          <ScrollView testID="outer">
            <ScrollView testID="inner" />
          </ScrollView>
          <ScrollView testID="strip" horizontal />
          <ScrollView testID="form" keyboardAware />
        </ScrollInset>
      </ScrollInset>,
    );
    for (const id of ["outer", "form"]) {
      expect(screen.getByTestId(id)).toHaveProp("contentContainerStyle", { paddingBottom: 36 });
    }
    for (const id of ["inner", "strip"]) {
      expect(screen.getByTestId(id).props["contentContainerStyle"]).toBeUndefined();
    }
  });

  it("renders children", async () => {
    await render(
      <ScrollView testID="s">
        <Text>row</Text>
      </ScrollView>,
    );
    expect(screen.getByTestId("s")).toBeOnTheScreen();
    expect(screen.getByText("row")).toBeOnTheScreen();
  });

  it("passes horizontal and contentClassName", async () => {
    await render(<ScrollView testID="s" horizontal contentClassName="gap-4" />);
    expect(screen.getByTestId("s")).toHaveProp("horizontal", true);
  });

  it("pins a horizontal row's cross axis to its content height", async () => {
    // RN's ScrollView base style is flexGrow:1 — inside an auto-height list cell it would
    // swallow the cell's leftover space and overflow the row's siblings past the cell.
    await render(
      <ScrollView testID="h" horizontal>
        <Text>chip</Text>
      </ScrollView>,
    );
    expect(screen.getByTestId("h")).toHaveStyle({ flexGrow: 0 });
    await render(
      <ScrollView testID="v">
        <Text>row</Text>
      </ScrollView>,
    );
    expect(screen.getByTestId("v")).not.toHaveStyle({ flexGrow: 0 });
  });

  it("consumes the TopBar contract and resets it for nested vertical scrollers", async () => {
    await render(
      <TopBarHarness>
        <ScrollView testID="outer">
          <ScrollView testID="inner" />
        </ScrollView>
      </TopBarHarness>,
    );
    expect(screen.getByTestId("outer")).toHaveProp("contentContainerStyle", { paddingTop: 123 });
    expect(screen.getByTestId("inner")).not.toHaveProp("contentContainerStyle", {
      paddingTop: 123,
    });
  });

  it("horizontal scrollers ignore the TopBar contract", async () => {
    await render(
      <TopBarHarness>
        <ScrollView testID="horizontal" horizontal />
      </TopBarHarness>,
    );
    expect(screen.getByTestId("horizontal")).not.toHaveProp("contentContainerStyle", {
      paddingTop: 123,
    });
  });

  it("registers its scroll-to-top with the nearest scope", async () => {
    const scrollTo = jest.spyOn(RNScrollView.prototype, "scrollTo").mockReturnValue(undefined);
    const controller = createScrollToTopController();
    await render(
      <ScrollToTopScope controller={controller}>
        <ScrollView testID="s" />
      </ScrollToTopScope>,
    );
    controller.scrollToTop();
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
    scrollTo.mockRestore();
  });
});

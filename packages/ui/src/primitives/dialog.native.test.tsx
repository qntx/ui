import { describe, expect, it, jest } from "@jest/globals";
import { TrueSheet } from "@lodev09/react-native-true-sheet";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { Dialog } from "./dialog";
import { Text } from "./text";

async function renderDialog(element: ReactElement): Promise<void> {
  await render(element);
}

type Fiber = {
  type?: unknown;
  return?: Fiber | null;
  stateNode?: unknown;
};

// The reanimated TrueSheet jest mock renders its children inline, so the sheet's props
// and instance methods are reachable only through the fiber of a child.
function trueSheetInstance(text: string): TrueSheet {
  let fiber = screen.getByText(text).unstable_fiber as Fiber | null;
  while (fiber !== null && fiber !== undefined && fiber.type !== TrueSheet) {
    fiber = fiber.return ?? null;
  }
  if (fiber === null || fiber === undefined) {
    throw new Error("TrueSheet instance not found");
  }
  return fiber.stateNode as TrueSheet;
}

describe("Dialog (native)", () => {
  it("renders through a sheet with title, description and content", async () => {
    await renderDialog(
      <Dialog open onOpenChange={() => undefined} title="Confirm" description="Are you sure?">
        <Text>body</Text>
      </Dialog>,
    );
    expect(trueSheetInstance("body").props.detents).toStrictEqual(["auto"]);
    expect(screen.getByText("Confirm")).toBeOnTheScreen();
    expect(screen.getByText("Are you sure?")).toBeOnTheScreen();
    expect(screen.getByText("body")).toBeOnTheScreen();
  });

  it("maps the lg size to a full-height sheet", async () => {
    await renderDialog(
      <Dialog open onOpenChange={() => undefined} title="T" size="lg">
        <Text>x</Text>
      </Dialog>,
    );
    expect(trueSheetInstance("x").props.detents).toStrictEqual([1]);
  });

  it("keeps the title as an accessible label when hidden", async () => {
    await renderDialog(
      <Dialog open onOpenChange={() => undefined} title="Confirm" titleHidden>
        <Text>body</Text>
      </Dialog>,
    );
    expect(screen.queryByText("Confirm")).toBeNull();
    expect(screen.getByLabelText("Confirm")).toBeOnTheScreen();
    expect(screen.getByText("body")).toBeOnTheScreen();
  });

  it("is dismissible by default and reports swipe dismissal", async () => {
    const onOpenChange = jest.fn();
    await renderDialog(
      <Dialog open onOpenChange={onOpenChange} title="T">
        <Text>x</Text>
      </Dialog>,
    );
    const sheet = trueSheetInstance("x");
    expect(sheet.props.dismissible).toBe(true);
    await fireEvent(screen.getByText("x"), "didDismiss");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("blocks swipe and backdrop dismissal when not dismissible", async () => {
    await renderDialog(
      <Dialog open onOpenChange={() => undefined} title="T" dismissible={false}>
        <Text>x</Text>
      </Dialog>,
    );
    expect(trueSheetInstance("x").props.dismissible).toBe(false);
  });
});

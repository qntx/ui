import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { Dialog } from "./dialog";
import { useOverlayOpen } from "./overlay-presence";
import { Text } from "./text";

function State(): ReactElement {
  return <Text testID="open">{useOverlayOpen() ? "yes" : "no"}</Text>;
}

describe("useOverlayOpen (native)", () => {
  it("is true while a Dialog is open", async () => {
    await render(
      <Dialog open onOpenChange={() => undefined} title="Title">
        <State />
      </Dialog>,
    );
    expect(screen.getByTestId("open")).toHaveTextContent("yes");
  });
});

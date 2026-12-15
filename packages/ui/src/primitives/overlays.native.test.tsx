import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { HoverCard } from "./hover-card";
import { Pressable } from "./pressable";
import { Text } from "./text";
import { Tooltip } from "./tooltip";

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

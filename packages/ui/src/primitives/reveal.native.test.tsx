import { describe, expect, it } from "@jest/globals";
import { render, screen, waitFor } from "@testing-library/react-native";

import { Reveal } from "./reveal";
import { Text } from "./text";

describe("Reveal (native)", () => {
  it("renders nothing until it is shown", async () => {
    await render(
      <Reveal shown={false}>
        <Text testID="content">content</Text>
      </Reveal>,
    );
    expect(screen.queryByTestId("content")).toBeNull();
  });

  it("mounts the children when shown", async () => {
    await render(
      <Reveal shown>
        <Text testID="content">content</Text>
      </Reveal>,
    );
    expect(screen.getByTestId("content")).toBeOnTheScreen();
  });

  it("mounts the children when shown turns true", async () => {
    const view = await render(
      <Reveal shown={false}>
        <Text testID="content">content</Text>
      </Reveal>,
    );
    await view.rerender(
      <Reveal shown>
        <Text testID="content">content</Text>
      </Reveal>,
    );
    expect(screen.getByTestId("content")).toBeOnTheScreen();
  });

  it("unmounts the children after it is hidden again", async () => {
    const view = await render(
      <Reveal shown>
        <Text testID="content">content</Text>
      </Reveal>,
    );
    await view.rerender(
      <Reveal shown={false}>
        <Text testID="content">content</Text>
      </Reveal>,
    );
    await waitFor(() => {
      expect(screen.queryByTestId("content")).toBeNull();
    });
  });
});

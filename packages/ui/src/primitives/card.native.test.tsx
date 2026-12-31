import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { Card } from "./card";

describe("Card (native)", () => {
  it("renders the feed surface borderless by default", async () => {
    await render(
      <Card kind="feed" testID="card">
        <Text>body</Text>
      </Card>,
    );
    const cls = String(screen.getByTestId("card").props["className"]);
    expect(cls).toContain("bg-card");
    expect(cls).toContain("rounded-card");
    expect(cls).not.toContain("web:card-edge");
    expect(cls).not.toContain("border-line");
    expect(cls).not.toContain("border-hairline");
    expect(cls).not.toContain("web:border");
  });

  it("renders the group surface borderless on the squircle host", async () => {
    await render(
      <Card kind="group" className="gap-3 p-4" testID="card">
        <Text>body</Text>
      </Card>,
    );
    const cls = String(screen.getByTestId("card").props["className"]);
    expect(cls).toContain("bg-card");
    expect(cls).toContain("rounded-xl");
    expect(cls).toContain("p-4");
    expect(cls).not.toContain("border-line");
    expect(cls).not.toContain("native:border-hairline");
    expect(cls).not.toContain("web:border");
    expect(screen.getByTestId("card")).toHaveStyle({ borderCurve: "continuous" });
  });

  it("renders a hairline outline when outlined is true", async () => {
    const { rerender } = await render(
      <Card kind="feed" outlined testID="card">
        <Text>body</Text>
      </Card>,
    );
    const feedCls = String(screen.getByTestId("card").props["className"]);
    expect(feedCls).toContain("border-line");
    expect(feedCls).toContain("native:border-hairline");
    expect(feedCls).toContain("web:border");

    await rerender(
      <Card kind="group" outlined testID="card">
        <Text>body</Text>
      </Card>,
    );
    const groupCls = String(screen.getByTestId("card").props["className"]);
    expect(groupCls).toContain("border-line");
    expect(groupCls).toContain("native:border-hairline");
    expect(groupCls).toContain("web:border");
  });
});

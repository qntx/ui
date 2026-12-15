import { describe, expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";

import { Card } from "./card";

describe("Card (native)", () => {
  it("renders the feed surface classes", async () => {
    await render(
      <Card kind="feed" testID="card">
        <Text>body</Text>
      </Card>,
    );
    const cls = String(screen.getByTestId("card").props["className"]);
    expect(cls).toContain("bg-card");
    expect(cls).toContain("rounded-card");
  });

  it("renders the group surface on the squircle host", async () => {
    await render(
      <Card kind="group" className="gap-3 p-4" testID="card">
        <Text>body</Text>
      </Card>,
    );
    const cls = String(screen.getByTestId("card").props["className"]);
    expect(cls).toContain("bg-card");
    expect(cls).toContain("rounded-xl");
    expect(cls).toContain("p-4");
    expect(screen.getByTestId("card")).toHaveStyle({ borderCurve: "continuous" });
  });
});

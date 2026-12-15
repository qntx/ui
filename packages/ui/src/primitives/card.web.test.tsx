import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { Card } from "./card";

describe("card", () => {
  it("renders the feed surface classes", () => {
    const tree = (
      <Card kind="feed" testID="card">
        body
      </Card>
    );
    const { rerender } = render(tree);
    rerender(tree);
    const cls = String(screen.getByTestId("card").getAttribute("class"));
    expect(cls).toContain("bg-card");
    expect(cls).toContain("rounded-card");
    expect(cls).toContain("web:card-edge");
  });

  it("renders the group surface classes and passes layout through", () => {
    const tree = (
      <Card kind="group" className="gap-3 p-4" testID="card">
        body
      </Card>
    );
    const { rerender } = render(tree);
    rerender(tree);
    rerender(
      <Card kind="group" className="p-2" testID="card">
        body
      </Card>,
    );
    const cls = String(screen.getByTestId("card").getAttribute("class"));
    expect(cls).toContain("bg-card");
    expect(cls).toContain("rounded-xl");
    expect(cls).toContain("overflow-hidden");
    expect(cls).toContain("p-2");
    rerender(
      <Card kind="group" testID="card">
        body
      </Card>,
    );
    expect(String(screen.getByTestId("card").getAttribute("class"))).not.toContain("p-2");
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { Card } from "./card";

describe("card", () => {
  it("renders the feed surface borderless by default", () => {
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
    expect(cls).toContain("web:contrast-edge");
    expect(cls).not.toContain("web:card-edge");
    expect(cls).not.toContain("border-line");
    expect(cls).not.toContain("border-hairline");
    expect(cls).not.toContain("web:border");
  });

  it("renders the group surface borderless by default and passes layout through", () => {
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
    expect(cls).toContain("web:contrast-edge");
    expect(cls).not.toContain("border-line");
    expect(cls).not.toContain("native:border-hairline");
    expect(cls).not.toContain("web:border");
    expect(cls).toContain("p-2");
    rerender(
      <Card kind="group" testID="card">
        body
      </Card>,
    );
    expect(String(screen.getByTestId("card").getAttribute("class"))).not.toContain("p-2");
  });

  it("renders a hairline outline when outlined is true", () => {
    const { rerender } = render(
      <Card kind="feed" outlined testID="card">
        body
      </Card>,
    );
    const feedCls = String(screen.getByTestId("card").getAttribute("class"));
    expect(feedCls).toContain("border-line");
    expect(feedCls).toContain("native:border-hairline");
    expect(feedCls).toContain("web:border");
    expect(feedCls).not.toContain("web:contrast-edge");
    rerender(
      <Card kind="group" outlined testID="card">
        body
      </Card>,
    );
    const groupCls = String(screen.getByTestId("card").getAttribute("class"));
    expect(groupCls).toContain("border-line");
    expect(groupCls).toContain("native:border-hairline");
    expect(groupCls).toContain("web:border");
    expect(groupCls).not.toContain("web:contrast-edge");
  });
});

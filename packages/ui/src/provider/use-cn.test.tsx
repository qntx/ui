import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { Text } from "../primitives/text";
import { UiProvider } from "./ui-provider";

const classNameOf = (node: unknown): string => (node as { className: string }).className;

describe("useCn", () => {
  it("merges product typography names without dropping color classes", () => {
    render(
      <UiProvider
        strings={testStrings}
        classes={{ typography: ["test-lg"], radii: [], sizes: [], zIndex: [], shadows: [] }}
      >
        <Text className="text-test-lg text-muted">hello</Text>
      </UiProvider>,
    );
    const className = classNameOf(screen.getByText("hello"));
    expect(className).toContain("text-test-lg");
    expect(className).toContain("text-muted");
    expect(className).not.toContain("text-body");
  });

  it("keeps core behaviour without the provider", () => {
    const { rerender } = render(<Text className="text-2xs text-muted">hello</Text>);
    expect(classNameOf(screen.getByText("hello"))).toContain("text-2xs");
    expect(classNameOf(screen.getByText("hello"))).toContain("text-muted");
    rerender(<Text className={["text-xs", "text-lg"].join(" ")}>hello</Text>);
    expect(classNameOf(screen.getByText("hello"))).toContain("text-lg");
    expect(classNameOf(screen.getByText("hello"))).not.toContain("text-xs");
  });
});

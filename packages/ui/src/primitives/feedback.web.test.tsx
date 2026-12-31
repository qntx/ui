import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { UiProvider } from "../provider/ui-provider";
import { Glass } from "./glass";
import { Skeleton } from "./skeleton";
import { Spinner } from "./spinner";

function renderUI(ui: ReactElement): ReturnType<typeof render> {
  return render(<UiProvider strings={testStrings}>{ui}</UiProvider>);
}

describe("Spinner (web)", () => {
  it("exposes progressbar semantics with a default label", () => {
    renderUI(<Spinner />);
    const spinner = screen.getByRole("progressbar", { name: "Loading" });
    expect(spinner.getAttribute("aria-busy")).toBe("true");
  });

  it("accepts a custom label", () => {
    renderUI(<Spinner accessibilityLabel="Posting" />);
    expect(screen.getByRole("progressbar", { name: "Posting" })).toBeDefined();
  });
});

describe("Glass (web)", () => {
  it("renders a translucent blurred surface", () => {
    const { container } = renderUI(<Glass>content</Glass>);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain("bg-glass");
    expect(el.style.backdropFilter).toBe("blur(12px)");
  });
});

describe("Skeleton (web)", () => {
  it("renders without semantics", () => {
    const { container } = renderUI(<Skeleton className="h-4 w-12" />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
  });
});

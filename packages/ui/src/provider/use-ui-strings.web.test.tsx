import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { Spinner } from "../primitives/spinner.web";
import { useUiStrings } from "./ui-hooks";
import { UiProvider } from "./ui-provider";

function StringsProbe(): ReactElement {
  const strings = useUiStrings();
  return <span>{strings.close}</span>;
}

describe("useUiStrings (web)", () => {
  it("throws when called outside UiProvider", () => {
    const errorSpy = vi.spyOn(console, "error").mockReturnValue(undefined);
    try {
      expect(() => render(<StringsProbe />)).toThrow(/UiProvider/);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("throws when Spinner renders outside UiProvider", () => {
    const errorSpy = vi.spyOn(console, "error").mockReturnValue(undefined);
    try {
      expect(() => render(<Spinner />)).toThrow(/UiProvider/);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("returns the supplied strings inside UiProvider", () => {
    const { getByText } = render(
      <UiProvider strings={testStrings}>
        <StringsProbe />
      </UiProvider>,
    );
    expect(getByText(testStrings.close)).toBeDefined();
  });
});

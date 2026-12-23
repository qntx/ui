import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type * as ReactModule from "react";

import type * as UniwindMock from "../../testing/uniwind";
import { ScopedTheme } from "./scoped-theme.native";
import { Sheet } from "./sheet";
import { Text } from "./text";

const mockRenderScopedTheme = jest.fn<(theme: string) => void>();

jest.mock("uniwind", () => {
  const React = jest.requireActual<typeof ReactModule>("react");
  const ThemeContext = React.createContext<{ theme: string } | undefined>(undefined);
  return {
    ...jest.requireActual<typeof UniwindMock>("../../testing/uniwind"),
    useUniwind: () => React.use(ThemeContext) ?? { theme: "light" },
    ScopedTheme: ({ theme, children }: { theme: string; children?: ReactModule.ReactNode }) => {
      mockRenderScopedTheme(theme);
      return React.createElement(ThemeContext, { value: { theme } }, children);
    },
  };
});

describe("Sheet native theme window", () => {
  it("reapplies the active pair inside the sheet body and footer", async () => {
    mockRenderScopedTheme.mockClear();
    await render(
      <ScopedTheme theme="dark" brand="qntx">
        <Sheet open onOpenChange={() => undefined} title="Actions" footer={<Text>footer</Text>}>
          <Text>content</Text>
        </Sheet>
      </ScopedTheme>,
    );
    expect(screen.getByText("content")).toBeOnTheScreen();
    expect(screen.getByText("footer")).toBeOnTheScreen();
    expect(mockRenderScopedTheme.mock.calls.map(([theme]) => theme).slice(-3)).toStrictEqual([
      "qntx-dark",
      "qntx-dark",
      "qntx-dark",
    ]);
  });
});

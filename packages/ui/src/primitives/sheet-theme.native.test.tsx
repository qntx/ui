import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import type * as ReactTypes from "react";
import type * as RNTypes from "react-native";
import { useUniwind } from "uniwind";

import type * as UniwindMock from "../../testing/uniwind";
import { ScopedTheme } from "./scoped-theme.native";
import { Sheet } from "./sheet";
import { Text } from "./text";

type WindowTheme = { theme: string } | undefined;
type WindowThemeContext = ReactTypes.Context<WindowTheme>;

jest.mock("uniwind", () => {
  const React = jest.requireActual<typeof ReactTypes>("react");
  const store = globalThis as typeof globalThis & {
    __qntxSheetThemeContext?: WindowThemeContext;
  };
  store.__qntxSheetThemeContext ??= React.createContext<WindowTheme>(undefined);
  const ThemeContext = store.__qntxSheetThemeContext;
  return {
    ...jest.requireActual<typeof UniwindMock>("../../testing/uniwind"),
    useUniwind: () => React.use(ThemeContext) ?? { theme: "light" },
    ScopedTheme: ({ theme, children }: { theme: string; children?: ReactTypes.ReactNode }) =>
      React.createElement(ThemeContext, { value: { theme } }, children),
  };
});

// RFC 0002 D2: an Android TrueSheet window can lose the surrounding Uniwind context. The mock
// resets that context to the root light theme separately around body and footer, so the probes
// fail unless Sheet captures the selected pair before the window and reapplies it inside both.
jest.mock("@lodev09/react-native-true-sheet", () => {
  const React = jest.requireActual<typeof ReactTypes>("react");
  const { View } = jest.requireActual<typeof RNTypes>("react-native");
  const store = globalThis as typeof globalThis & {
    __qntxSheetThemeContext?: WindowThemeContext;
  };
  store.__qntxSheetThemeContext ??= React.createContext<WindowTheme>(undefined);
  const ThemeContext = store.__qntxSheetThemeContext;

  class TrueSheet extends React.Component<{
    children?: ReactTypes.ReactNode;
    footer?: ReactTypes.ReactNode;
    style?: RNTypes.StyleProp<RNTypes.ViewStyle>;
  }> {
    dismiss = jest.fn();
    dismissStack = jest.fn();
    present = jest.fn();
    resize = jest.fn();

    override render(): ReactTypes.ReactNode {
      const windowed = (content: ReactTypes.ReactNode): ReactTypes.ReactNode =>
        content === undefined || content === null
          ? null
          : React.createElement(ThemeContext, { value: { theme: "light" } }, content);
      return React.createElement(
        View,
        { style: this.props.style },
        windowed(this.props.children),
        windowed(this.props.footer),
      );
    }
  }

  return { TrueSheet };
});

function ThemeProbe({ testID }: { testID: string }): ReactTypes.ReactNode {
  const { theme } = useUniwind();
  return <Text testID={testID}>{theme}</Text>;
}

describe("Sheet native theme window", () => {
  it("reapplies the active pair inside the sheet body and footer", async () => {
    await render(
      <ScopedTheme theme="dark" brand="qntx">
        <Sheet
          open
          onOpenChange={() => undefined}
          title="Actions"
          footer={<ThemeProbe testID="footer-theme" />}
        >
          <ThemeProbe testID="body-theme" />
        </Sheet>
      </ScopedTheme>,
    );
    expect(screen.getByTestId("body-theme")).toHaveTextContent("qntx-dark");
    expect(screen.getByTestId("footer-theme")).toHaveTextContent("qntx-dark");
  });
});

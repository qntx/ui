import { render } from "@testing-library/react";
import type { ComponentType } from "react";
import { expect, it, vi } from "vite-plus/test";

import { testStrings } from "../../test-support/strings";
import { NavigationContext } from "../platform/navigation";
import type { Navigation } from "../platform/navigation";
import { UiProvider } from "../provider/ui-provider";
import { specimens } from "./specimens.gen";

const navigation: Navigation = {
  push: vi.fn(),
  replace: vi.fn(),
  setSearch: vi.fn(),
  back: vi.fn(),
  canGoBack: vi.fn(() => true),
  preload: vi.fn(),
  home: vi.fn(),
  pushOverlay: vi.fn(() => () => undefined),
};

// Only web-rendering specimens can mount under the web test environment.
const CASES = specimens
  .filter((specimen) => (specimen.platforms as ReadonlyArray<string>).includes("web"))
  .flatMap((specimen) =>
    Object.entries(specimen.states).map(([name, State]): [string, ComponentType] => [
      `${specimen.component}/${name}`,
      State,
    ]),
  );

it.each(CASES)("%s renders", (_name, State) => {
  const { container } = render(
    <UiProvider strings={testStrings}>
      <NavigationContext value={navigation}>
        <State />
      </NavigationContext>
    </UiProvider>,
  );
  expect(container.firstChild).not.toBeNull();
});

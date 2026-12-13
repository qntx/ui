import { use } from "react";
import type { ReactElement, ReactNode } from "react";

import { TabPageContext } from "./tab-page";
import type { TabPagerProps } from "./tab-pager.types";

const noop = (): void => undefined;
const atTop = (): number => 0;
const noScroller = (): (() => void) => noop;

/** The web swaps tab content in place, as X's web client does — no slide, no second page. */
export function TabPager<K extends string>({
  value,
  header,
  renderPage,
}: TabPagerProps<K>): ReactElement {
  return (
    <TabPageContext
      key={value}
      value={{
        owner: true,
        header,
        headerShown: true,
        inheritOffset: atTop,
        onScrollOffset: noop,
        registerScroller: noScroller,
      }}
    >
      {renderPage(value)}
    </TabPageContext>
  );
}

/** On the web the single page owns its header outright. */
export function TabPagerHeader(): ReactNode {
  return use(TabPageContext).header;
}

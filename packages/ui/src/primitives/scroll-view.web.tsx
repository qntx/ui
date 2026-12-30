import { use, useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import { ScrollInsetContext, useRegisterScrollToTop } from "../scroll/scroll-context";
import { ScrollReset } from "../scroll/scroll-reset";
import type { ScrollViewProps } from "./scroll-view.types";

export function ScrollView({
  children,
  className,
  contentClassName,
  horizontal,
  initialScrollX,
  onScrollX,
  testID,
}: ScrollViewProps): ReactElement {
  const cn = useCn();
  const bottom = horizontal === true ? 0 : use(ScrollInsetContext);
  const ref = useRef<HTMLDivElement>(null);
  useRegisterScrollToTop(
    horizontal === true
      ? undefined
      : () => {
          const host = ref.current;
          if (host === null) {
            return;
          }
          const { overflowY } = getComputedStyle(host);
          const viewport =
            host.scrollHeight > host.clientHeight &&
            (overflowY === "auto" || overflowY === "scroll" || overflowY === "hidden")
              ? host
              : host.ownerDocument.scrollingElement;
          viewport?.scrollTo({ top: 0 });
        },
  );
  // Mount-only restore — a remounted strip keeps where the user left it.
  const [mountX] = useState(initialScrollX);
  useEffect(() => {
    if (horizontal === true && mountX !== undefined && ref.current !== null) {
      ref.current.scrollLeft = mountX;
    }
  }, [horizontal, mountX]);
  const content = cn("mv", horizontal === true && "w-max min-w-full flex-row", contentClassName);
  return (
    <div
      ref={ref}
      className={cn("mv", horizontal === true && "overflow-x-auto overflow-y-hidden", className)}
      data-testid={testID}
      onScroll={
        onScrollX === undefined
          ? undefined
          : (event) => {
              onScrollX(event.currentTarget.scrollLeft);
            }
      }
    >
      {/* Keep the child path stable across axes. Reserve vertical clearance outside caller gaps. */}
      <div
        className={horizontal === true ? content : "mv"}
        style={
          horizontal === true
            ? undefined
            : {
                display: bottom === 0 ? "contents" : undefined,
                flexGrow: 1,
                flexShrink: 0,
                justifyContent: "inherit",
                alignItems: "inherit",
                paddingBottom: bottom || undefined,
              }
        }
      >
        <div
          className={horizontal === true ? undefined : content}
          style={horizontal === true ? { display: "contents" } : { flexShrink: 0 }}
        >
          <ScrollReset>{children}</ScrollReset>
        </div>
      </div>
    </div>
  );
}

import type { ElementType, ReactElement, RefCallback } from "react";

import { useCn } from "../provider/ui-hooks";
import type { ViewProps } from "./view.types";

const ROLE_TAGS: Record<string, ElementType | undefined> = {
  main: "main",
  nav: "nav",
  header: "header",
  article: "article",
  section: "section",
  list: "ul",
  listitem: "li",
};

// `box-none` means the box itself is transparent but children can be hit — CSS has no equivalent,
// so it maps to `pointer-events: none` and interactive descendants re-enable with `auto`.
const POINTER_EVENTS: Record<NonNullable<ViewProps["pointerEvents"]>, string> = {
  auto: "pointer-events-auto",
  none: "pointer-events-none",
  "box-none": "pointer-events-none",
};

export function View({
  children,
  className,
  role,
  testID,
  accessibilityLabel,
  accessibilityValue: _accessibilityValue,
  collapsable: _collapsable,
  pointerEvents,
  onLayout,
  ...rest
}: ViewProps): ReactElement {
  const cn = useCn();
  // The ref callback is recreated whenever its closure changes, so React
  // detaches the old observer and attaches this one with the latest onLayout.
  const setElementRef: RefCallback<HTMLElement> = (element) => {
    if (element === null || onLayout === undefined) {
      return undefined;
    }
    const report = (): void => {
      const rect = element.getBoundingClientRect();
      const parent = element.parentElement?.getBoundingClientRect();
      onLayout({
        nativeEvent: {
          layout: {
            x: rect.x - (parent?.x ?? 0),
            y: rect.y - (parent?.y ?? 0),
            width: rect.width,
            height: rect.height,
          },
        },
      });
    };
    report();
    const observer = new ResizeObserver(report);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  };

  const Tag: ElementType = role === undefined ? "div" : (ROLE_TAGS[role] ?? "div");
  const ariaRole = role !== undefined && ROLE_TAGS[role] === undefined ? role : undefined;

  return (
    <Tag
      {...rest}
      ref={onLayout === undefined ? undefined : setElementRef}
      className={cn("mv", pointerEvents !== undefined && POINTER_EVENTS[pointerEvents], className)}
      role={ariaRole}
      data-testid={testID}
      aria-label={accessibilityLabel}
    >
      {children}
    </Tag>
  );
}

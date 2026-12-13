import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import { useLinkNavigation } from "./link-nav.web";
import type { LinkProps } from "./link.types";

export function Link({
  href,
  onPress,
  current,
  replace,
  target,
  className,
  children,
  accessibilityLabel,
  testID,
}: LinkProps): ReactElement {
  const cn = useCn();
  const { target: destination, onClick } = useLinkNavigation({
    href,
    onPress,
    replace,
    target,
  });
  const external = destination.kind === "external";

  return (
    <a
      // An inert href exposes no destination at all.
      href={destination.kind === "inert" ? undefined : href}
      // `mv` applies the same flex layout base as View/Pressable — without it an
      // anchor stays display:inline and flex classes like `flex-row` do nothing.
      className={cn(
        "mv",
        "focus-visible:ring-focus focus-visible:ring-offset-card cursor-pointer focus-visible:ring-2 focus-visible:ring-offset-2",
        className,
      )}
      onClick={onClick}
      target={external ? "_blank" : target}
      rel={external ? "noopener noreferrer" : undefined}
      aria-label={accessibilityLabel}
      aria-current={current === true ? "page" : undefined}
      data-testid={testID}
    >
      {children}
    </a>
  );
}

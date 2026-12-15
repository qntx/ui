import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { InlineLinkProps } from "./inline-link.types";
import { useLinkNavigation } from "./link-nav.web";

/**
 * An anchor that can nest inside a Text block. Web renders a real inline `<a>` — no `mv`, which
 * would make it display:flex and break the line. The native fork renders a tappable inline text
 * span (a Pressable cannot live inside RNText).
 */
export function InlineLink({
  href,
  children,
  className,
  accessibilityLabel,
  testID,
}: InlineLinkProps): ReactElement {
  const cn = useCn();
  const { target, onClick } = useLinkNavigation({ href });

  return (
    <a
      // An inert href exposes no destination at all.
      href={target.kind === "inert" ? undefined : href}
      className={cn(
        "focus-visible:ring-focus focus-visible:ring-offset-card cursor-pointer hover:underline focus-visible:ring-2 focus-visible:ring-offset-2",
        className,
      )}
      onClick={onClick}
      target={target.kind === "external" ? "_blank" : undefined}
      rel={target.kind === "external" ? "noopener noreferrer" : undefined}
      aria-label={accessibilityLabel}
      data-testid={testID}
    >
      {children}
    </a>
  );
}

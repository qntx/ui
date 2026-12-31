import type { ReactNode } from "react";

export type CardProps = {
  /** "feed": the large-radius timeline card. "group": the 16pt inset-grouped card. */
  readonly kind: "feed" | "group";
  /** Draws a hairline outer outline; off by default per RFC 0008. */
  readonly outlined?: boolean | undefined;
  /** Layout only: padding, gap, margin, width, flex — never colour, radius or border. */
  readonly className?: string | undefined;
  readonly children?: ReactNode;
  readonly testID?: string | undefined;
};

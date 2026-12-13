import type { LinkTarget } from "./link-target";
import type { LinkProps } from "./link.types";

export type LinkNavOptions = Pick<LinkProps, "href" | "onPress" | "replace" | "target">;

/**
 * The subset of a DOM mouse event the click handler reads — structural, so a React `MouseEvent`
 * satisfies it and the type stays valid where the DOM lib is absent.
 */
export type LinkNavClickEvent = {
  readonly button: number;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly preventDefault: () => void;
};

export type LinkNav = {
  readonly target: LinkTarget;
  readonly onClick: (event: LinkNavClickEvent) => void;
};

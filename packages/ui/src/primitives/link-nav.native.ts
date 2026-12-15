import type { LinkNav, LinkNavOptions } from "./link-nav.types";

// Native anchors are Pressable-driven — there is no click event to intercept, so the hook is
// never called on this platform.
export function useLinkNavigation(_options: LinkNavOptions): LinkNav {
  return { target: { kind: "inert" }, onClick: () => undefined };
}

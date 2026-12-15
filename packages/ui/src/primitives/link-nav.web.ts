import { useNavigation } from "../platform/navigation";
import type { LinkNav, LinkNavClickEvent, LinkNavOptions } from "./link-nav.types";
import { linkTarget } from "./link-target";

/**
 * Anchor behavior shared by `Link` and `InlineLink`: external `http(s)` hrefs (or an explicit
 * target) stay plain navigation; in-app hrefs intercept plain left clicks and go through the app
 * router while modifier/middle clicks keep the browser's default; an inert href has no destination
 * at all.
 */
export function useLinkNavigation({ href, onPress, replace, target }: LinkNavOptions): LinkNav {
  const navigation = useNavigation();
  const destination = linkTarget(href);

  const onClick = (event: LinkNavClickEvent): void => {
    if (destination.kind !== "app" || target !== undefined) {
      return;
    }
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    if (onPress !== undefined) {
      onPress();
    } else if (replace === true) {
      navigation.replace(destination.href);
    } else {
      navigation.push(destination.href);
    }
  };

  return { target: destination, onClick };
}

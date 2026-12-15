import type { ReactElement } from "react";

import { useNavigation } from "../platform/navigation";
import { openExternalUrl } from "../platform/open-external-url";
import type { InlineLinkProps } from "./inline-link.types";
import { linkTarget } from "./link-target";
import { Text } from "./text";

/**
 * Inline tappable text: external `http(s)` URLs open in the in-app browser while in-app paths
 * navigate — the same split `Link` makes, since a Pressable cannot nest inside RNText.
 */
export function InlineLink({
  href,
  children,
  className,
  accessibilityLabel,
  testID,
}: InlineLinkProps): ReactElement {
  const navigation = useNavigation();
  const destination = linkTarget(href);
  return (
    <Text
      className={className}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      onPress={() => {
        if (destination.kind === "external") {
          openExternalUrl(destination.href);
        } else if (destination.kind === "app") {
          navigation.push(destination.href);
        }
      }}
    >
      {children}
    </Text>
  );
}

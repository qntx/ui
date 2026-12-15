import type { ReactElement } from "react";

import { useNavigation } from "../platform/navigation";
import { openExternalUrl } from "../platform/open-external-url";
import { linkTarget } from "./link-target";
import type { LinkProps } from "./link.types";
import { Pressable } from "./pressable";
import { Text } from "./text";

export function Link({
  href,
  onPress,
  replace,
  className = "",
  children,
  accessibilityLabel,
  accessibilityActions,
  onAccessibilityAction,
  testID,
  onPressIn,
  feedback,
}: LinkProps): ReactElement {
  const navigation = useNavigation();
  const destination = linkTarget(href);

  const handlePress = (): void => {
    switch (destination.kind) {
      case "external":
        openExternalUrl(destination.href);
        return;
      case "inert":
        return;
      default:
        break;
    }
    if (onPress !== undefined) {
      onPress();
    } else if (replace === true) {
      navigation.replace(destination.href);
    } else {
      navigation.push(destination.href);
    }
  };

  return (
    <Pressable
      feedback={feedback}
      className={className}
      onPress={handlePress}
      onPressIn={onPressIn === undefined ? undefined : () => onPressIn()}
      role="link"
      accessibilityLabel={accessibilityLabel}
      accessibilityActions={accessibilityActions?.map((action) => ({
        name: action.name,
        label: action.label,
      }))}
      onAccessibilityAction={onAccessibilityAction}
      testID={testID}
    >
      {typeof children === "string" || typeof children === "number" ? (
        // React Native rejects bare strings inside a Pressable — text children get a Text so
        // link classNames like `text-ink underline` still style them.
        <Text className={className}>{children}</Text>
      ) : (
        children
      )}
    </Pressable>
  );
}

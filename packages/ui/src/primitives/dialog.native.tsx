import type { ReactElement } from "react";

import type { DialogProps } from "./dialog.types";
import { Sheet } from "./sheet";
import { Text } from "./text";
import { View } from "./view";

export function Dialog({
  open,
  onOpenChange,
  onClosed,
  title,
  titleHidden,
  description,
  size = "sm",
  dismissible = true,
  children,
}: DialogProps): ReactElement {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      onClosed={onClosed}
      title={title}
      titleHidden={titleHidden}
      dismissible={dismissible}
      snapPoints={size === "lg" ? [1] : ["auto"]}
    >
      {description === undefined ? undefined : (
        <Text className="text-muted text-body mt-2 text-center">{description}</Text>
      )}
      <View className="mt-6">{children}</View>
    </Sheet>
  );
}

import type { ReactElement } from "react";

import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useUiStrings } from "../provider/ui-hooks";
import { Button } from "./button";

export type ErrorStateProps = {
  title?: string | undefined;
  message?: string | undefined;
  retryLabel?: string | undefined;
  onRetry?: (() => void) | undefined;
  /** Copies the error details — technical text stays off the page and behind this action. */
  copyLabel?: string | undefined;
  onCopyDetails?: (() => void) | undefined;
  testID?: string | undefined;
};

export function ErrorState({
  title,
  message,
  retryLabel,
  onRetry,
  copyLabel,
  onCopyDetails,
  testID,
}: ErrorStateProps): ReactElement {
  const strings = useUiStrings();
  return (
    <View className="items-center gap-4 px-8 py-12" testID={testID}>
      <View className="items-center gap-4" role="alert">
        <Text className="text-ink text-2xl font-extrabold">
          {title ?? strings.somethingWentWrong}
        </Text>
        {message === undefined ? undefined : (
          <Text className="text-muted text-body text-center">{message}</Text>
        )}
      </View>
      <View className="flex-row gap-3">
        {onRetry === undefined ? undefined : (
          <Button
            label={retryLabel ?? strings.retry}
            variant="outline"
            size="lg"
            onPress={onRetry}
          />
        )}
        {onCopyDetails === undefined ? undefined : (
          <Button
            label={copyLabel ?? strings.copyDetails}
            variant="ghost"
            size="lg"
            onPress={onCopyDetails}
          />
        )}
      </View>
    </View>
  );
}

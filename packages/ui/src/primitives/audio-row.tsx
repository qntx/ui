import type { ReactElement } from "react";

import { IconButton } from "../components/icon-button";
import { formatMediaTime } from "../media/format-time";
import { useCn, useUiStrings } from "../provider/ui-hooks";
import { Slider } from "./slider";
import { Text } from "./text";
import { View } from "./view";

export type AudioRowProps = {
  /** True while the port reports playback — the toggle shows the pause glyph. */
  readonly playing: boolean;
  /** Shown position: the live position, or the dragged value while scrubbing. */
  readonly position: number;
  readonly duration: number;
  /** True until the duration is known — the scrubber stays disabled. */
  readonly disabled: boolean;
  readonly onToggle: () => void;
  /** A preview ends on finalization, even if the gesture never commits a seek. */
  readonly onScrubChange: (value: number | undefined) => void;
  readonly onScrubCommit: (value: number) => void;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
};

/** The voice-note control row both `Audio` ports draw over their hidden media element/player. */
export function AudioRow({
  playing,
  position,
  duration,
  disabled,
  onToggle,
  onScrubChange,
  onScrubCommit,
  className,
  testID,
}: AudioRowProps): ReactElement {
  const cn = useCn();
  const strings = useUiStrings();
  return (
    <View className={cn("flex-row items-center gap-2", className)} testID={testID}>
      <IconButton
        icon={playing ? "pause" : "play"}
        variant="tonal"
        size="md"
        accessibilityLabel={playing ? strings.pause : strings.play}
        testID={testID === undefined ? undefined : `${testID}-toggle`}
        onPress={onToggle}
      />
      <View className="flex-1">
        <Slider
          variant="scrubber"
          tone="ink"
          value={position}
          min={0}
          max={Math.max(1, duration)}
          step={0.5}
          label={strings.audioPosition}
          disabled={disabled}
          testID={testID === undefined ? undefined : `${testID}-seek`}
          onValueChange={onScrubChange}
          onScrubEnd={() => {
            onScrubChange(undefined);
          }}
          onValueCommit={onScrubCommit}
        />
      </View>
      <Text
        className="text-2xs text-muted shrink-0 tabular-nums"
        testID={testID === undefined ? undefined : `${testID}-time`}
      >
        {`${formatMediaTime(position)} / ${formatMediaTime(duration)}`}
      </Text>
    </View>
  );
}

import { defineSpecimens } from "../gallery/define-specimens";
import { MEDIA_SOURCES } from "../gallery/fixtures/media-sources";
import { Audio } from "./audio";
import { AudioRow } from "./audio-row";
import { View } from "./view";

const noop = (): void => undefined;

export const specimens = defineSpecimens({
  group: "media",
  component: "Audio",
  platforms: ["web", "ios", "android"],
  states: {
    Idle: () => (
      <View className="bg-card p-4">
        <Audio src={MEDIA_SOURCES.audio} testID="media-audio" />
      </View>
    ),
    PlayingShaped: () => (
      <View className="bg-card p-4">
        <AudioRow
          playing
          position={41}
          duration={154}
          disabled={false}
          onToggle={noop}
          onScrubChange={noop}
          onScrubCommit={noop}
          testID="media-audio-playing"
        />
      </View>
    ),
    LongDuration: () => (
      <View className="bg-card p-4">
        <AudioRow
          playing={false}
          position={3721}
          duration={13994}
          disabled={false}
          onToggle={noop}
          onScrubChange={noop}
          onScrubCommit={noop}
          testID="media-audio-long"
        />
      </View>
    ),
  },
});

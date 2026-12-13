import { defineSpecimens } from "../gallery/define-specimens";
import { MEDIA_SOURCES } from "../gallery/fixtures/media-sources";
import { Video } from "./video";

export const specimens = defineSpecimens({
  group: "media",
  component: "Video",
  platforms: ["web", "ios", "android"],
  states: {
    Autoplay: () => {
      return (
        <Video
          src={MEDIA_SOURCES.video}
          autoplay
          loop
          aspectRatio={16 / 9}
          accessibilityLabel="Autoplay video demo"
          className="border-line rounded-xl border"
          testID="media-video-autoplay"
        />
      );
    },
    Manual: () => {
      return (
        <Video
          src={MEDIA_SOURCES.video}
          loop
          aspectRatio={16 / 9}
          accessibilityLabel="Video demo"
          className="border-line rounded-xl border"
          testID="media-video-manual"
        />
      );
    },
  },
});

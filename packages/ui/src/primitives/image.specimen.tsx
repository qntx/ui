import { defineSpecimens } from "../gallery/define-specimens";
import { GALLERY_IMAGES } from "../gallery/fixtures/images";
import { testMedia } from "../testing/brands";
import { Image } from "./image";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "media",
  component: "Image",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => (
      <Image
        src={GALLERY_IMAGES.at(0)?.src ?? testMedia("")}
        alt="Blue sample image"
        className="w-64 rounded-xl"
      />
    ),
    Circle: () => (
      <View className="flex-row gap-3">
        {GALLERY_IMAGES.map((image) => (
          <Image key={image.alt} src={image.src} alt={image.alt} className="size-20 rounded-full" />
        ))}
      </View>
    ),
  },
});

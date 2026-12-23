import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { GALLERY_IMAGES } from "../gallery/fixtures/images";
import { Image } from "./image";
import { ImageViewer } from "./image-viewer";
import { Pressable } from "./pressable";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "media",
  component: "ImageViewer",
  // The web aside opens at lg — the two widths shoot different chrome.
  platforms: ["web", "ios", "android"],
  responsive: true,
  drivers: {
    Grid: [{ action: "click", target: "media-image-0", popup: ".yarl__portal" }],
  },
  states: {
    Grid: () => {
      const [open, setOpen] = useState(false);
      const [index, setIndex] = useState(0);
      return (
        <View className="flex-row gap-3">
          {GALLERY_IMAGES.map((image, imageIndex) => (
            <Pressable
              feedback="none"
              key={image.alt}
              accessibilityLabel={image.alt}
              testID={`media-image-${imageIndex}`}
              onPress={() => {
                setIndex(imageIndex);
                setOpen(true);
              }}
            >
              <Image src={image.src} alt={image.alt} className="size-20 rounded-full" />
            </Pressable>
          ))}
          <ImageViewer
            images={GALLERY_IMAGES}
            index={index}
            open={open}
            onClose={() => {
              setOpen(false);
            }}
          />
        </View>
      );
    },
  },
});

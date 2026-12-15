import type { ReactElement, ReactNode } from "react";

import { fontScale } from "@qntx/ui-tokens";

import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useUiStrings } from "../provider/ui-hooks";
import { IconButton } from "./icon-button";
import { SideSlot } from "./top-bar-slot";
import type { TopBarScreenProps } from "./top-bar.types";
import { useSideSlotWidth } from "./use-side-slot-width";

function TitleContent({
  title,
  subtitle,
}: Pick<TopBarScreenProps, "title" | "subtitle">): ReactNode {
  if (typeof title !== "string") {
    return (
      <>
        {title}
        {subtitle === undefined ? undefined : (
          <Text className="text-muted text-xs" numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </>
    );
  }
  return (
    <>
      <Text
        role="heading"
        level={1}
        className="text-ink text-lg font-bold"
        numberOfLines={1}
        ellipsizeMode="tail"
        maxFontSizeMultiplier={fontScale.chrome}
      >
        {title}
      </Text>
      {subtitle === undefined ? undefined : (
        <Text className="text-muted text-xs" numberOfLines={1}>
          {subtitle}
        </Text>
      )}
    </>
  );
}

function BackButton({ onBack }: { readonly onBack: () => void }): ReactElement {
  const strings = useUiStrings();
  return (
    <IconButton
      variant="glass"
      icon="back"
      mirrorInRtl
      blur={false}
      accessibilityLabel={strings.back}
      onPress={onBack}
      testID="header-back"
    />
  );
}

/** The three-slot row both platform forks share. */
export function TopBarRow({
  leading,
  title,
  subtitle,
  trailing,
  onBack,
}: Pick<
  TopBarScreenProps,
  "leading" | "title" | "subtitle" | "trailing" | "onBack"
>): ReactElement {
  const { width: sideWidth, reportLeading, reportTrailing } = useSideSlotWidth();
  const back = onBack === undefined ? undefined : <BackButton onBack={onBack} />;
  const bare = back === undefined && leading === undefined && trailing === undefined;
  if (bare) {
    if (typeof title === "string") {
      return (
        <View className="h-header native:h-11 flex-row items-center px-4">
          <View className="min-w-0 flex-1 items-center justify-center overflow-hidden">
            <TitleContent title={title} subtitle={subtitle} />
          </View>
        </View>
      );
    }
    return (
      <View className="h-header native:h-11 flex-row items-center px-4">
        <View className="min-w-0 flex-1">{title}</View>
      </View>
    );
  }
  return (
    <View className="h-header native:h-11 flex-row items-center px-4">
      <SideSlot width={sideWidth} onMeasure={reportLeading}>
        {back}
        {leading}
      </SideSlot>
      <View className="min-w-0 flex-1 items-center justify-center overflow-hidden">
        <TitleContent title={title} subtitle={subtitle} />
      </View>
      <SideSlot end width={sideWidth} onMeasure={reportTrailing}>
        {trailing}
      </SideSlot>
    </View>
  );
}

import type { ComponentType, ReactElement } from "react";
import { createElement } from "react";
import { I18nManager, View } from "react-native";
import type { SvgProps } from "react-native-svg";
import { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect, Svg } from "react-native-svg";
import { withUniwind } from "uniwind";

import type { IconNodeTag } from "../generated/icons.gen";
import { useCn } from "../provider/ui-hooks";
import { ICON_CONTEXTS, iconColorClass, resolveIcon } from "./icon-spec";
import type { IconProps, IconShapeProps } from "./icon.types";

// className drives layout styles; colorClassName maps to the `color` prop that
// children resolve as `currentColor`.
const UniSvg = withUniwind(Svg as ComponentType<SvgProps>, {
  color: { fromClassName: "colorClassName", styleProperty: "color" },
});

const TAGS: Record<IconNodeTag, ComponentType<Record<string, unknown>>> = {
  path: Path as ComponentType<Record<string, unknown>>,
  circle: Circle as ComponentType<Record<string, unknown>>,
  line: Line as ComponentType<Record<string, unknown>>,
  rect: Rect as ComponentType<Record<string, unknown>>,
  polyline: Polyline as ComponentType<Record<string, unknown>>,
  polygon: Polygon as ComponentType<Record<string, unknown>>,
  ellipse: Ellipse as ComponentType<Record<string, unknown>>,
};

/** The glyph leaf at an explicit pixel box — decorative unless it carries an accessibilityLabel. */
export function IconShape({
  name,
  px,
  stroke,
  active,
  colorClassName,
  mirrorInRtl,
  accessibilityLabel,
  testID,
}: IconShapeProps): ReactElement {
  const cn = useCn();
  const { nodes, viewBox, strokeWidth } = resolveIcon(name, { px, stroke }, active);
  return (
    <View
      accessible={accessibilityLabel !== undefined}
      accessibilityRole="image"
      accessibilityElementsHidden={accessibilityLabel === undefined}
      {...(accessibilityLabel === undefined
        ? { importantForAccessibility: "no" as const }
        : { accessibilityLabel })}
      {...(testID === undefined ? {} : { testID })}
    >
      <UniSvg
        width={px}
        height={px}
        viewBox={viewBox}
        fill="currentColor"
        {...(mirrorInRtl === true && I18nManager.isRTL
          ? { style: { transform: [{ scaleX: -1 }] } }
          : {})}
        colorClassName={cn(colorClassName)}
      >
        {nodes.map(([tag, attrs]) =>
          createElement(TAGS[tag], {
            key: JSON.stringify([tag, attrs]),
            ...attrs,
            ...(attrs["stroke"] === undefined ? {} : { strokeWidth }),
          }),
        )}
      </UniSvg>
    </View>
  );
}

export function Icon({
  name,
  size = "inline",
  active,
  className,
  mirrorInRtl,
  accessibilityLabel,
  testID,
}: IconProps): ReactElement {
  const cn = useCn();
  const context = ICON_CONTEXTS[size];
  return (
    <IconShape
      name={name}
      px={context.px}
      stroke={context.stroke}
      active={active}
      colorClassName={cn(iconColorClass(size, active), className)}
      mirrorInRtl={mirrorInRtl}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    />
  );
}

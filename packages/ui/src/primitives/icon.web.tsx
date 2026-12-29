import type { ReactElement } from "react";
import { createElement } from "react";

import { useCn } from "../provider/ui-hooks";
import { ICON_CONTEXTS, iconColorClass, resolveIcon } from "./icon-spec";
import type { IconProps, IconShapeProps } from "./icon.types";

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
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      width={px}
      height={px}
      fill="currentColor"
      className={cn(colorClassName, mirrorInRtl === true && "rtl:-scale-x-100")}
      {...(accessibilityLabel === undefined
        ? { "aria-hidden": true as const }
        : { role: "img" as const })}
      {...(testID === undefined ? {} : { "data-testid": testID })}
    >
      {accessibilityLabel === undefined ? undefined : <title>{accessibilityLabel}</title>}
      {nodes.map(([tag, attrs]) =>
        createElement(tag, {
          key: JSON.stringify([tag, attrs]),
          ...attrs,
          ...(attrs["stroke"] === undefined ? {} : { strokeWidth }),
        }),
      )}
    </svg>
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

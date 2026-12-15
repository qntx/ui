import type { ReactElement } from "react";

import { Path, Svg } from "../primitives/svg";
import { View } from "../primitives/view";

export type ProgressRingProps = {
  /** 0..1; out-of-range values are clamped. */
  value: number;
  size?: number | undefined;
  strokeWidth?: number | undefined;
  accessibilityLabel: string;
  testID?: string | undefined;
};

function circlePath(cx: number, cy: number, r: number): string {
  return `M ${cx} ${cy - r} a ${r} ${r} 0 1 0 0 ${2 * r} a ${r} ${r} 0 1 0 0 ${-2 * r}`;
}

/** Arc starting at the top of the circle, sweeping `fraction` of a turn. */
function arcPath(cx: number, cy: number, r: number, fraction: number): string {
  const angle = -Math.PI / 2 + fraction * Math.PI * 2;
  const x = cx + r * Math.cos(angle);
  const y = cy + r * Math.sin(angle);
  const largeArc = fraction > 0.5 ? 1 : 0;
  return `M ${cx} ${cy - r} A ${r} ${r} 0 ${largeArc} 1 ${x} ${y}`;
}

export function ProgressRing({
  value,
  size = 20,
  strokeWidth = 2,
  accessibilityLabel,
  testID,
}: ProgressRingProps): ReactElement {
  const clamped = Math.min(Math.max(value, 0), 1);
  const percent = Math.round(clamped * 100);
  const r = (size - strokeWidth) / 2;
  const c = size / 2;
  let arc = "";
  if (clamped >= 1) {
    arc = circlePath(c, c, r);
  } else if (clamped > 0) {
    arc = arcPath(c, c, r, clamped);
  }
  return (
    <View
      role="progressbar"
      className="relative self-center"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      testID={testID}
    >
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        colorClassName="text-line-strong"
      >
        <Path d={circlePath(c, c, r)} fill="none" stroke="currentColor" strokeWidth={strokeWidth} />
      </Svg>
      {arc === "" ? undefined : (
        // className positioning does not resolve on the native Svg element — overlay through a View.
        <View className="absolute inset-0" pointerEvents="none">
          <Svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            colorClassName="text-muted"
          >
            <Path
              d={arc}
              fill="none"
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          </Svg>
        </View>
      )}
    </View>
  );
}

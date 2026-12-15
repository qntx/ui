import type { ReactElement } from "react";
import { encode } from "uqr";

import { Path, Svg } from "../primitives/svg";
import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";

export type QrCodeProps = {
  value: string;
  /** Rendered edge length in px/pt. */
  size: number;
  accessibilityLabel: string;
  className?: string | undefined;
  testID?: string | undefined;
};

const QUIET_ZONE = 4;

function encodePath(value: string): { d: string; matrixSize: number } {
  const { data, size: modules } = encode(value);
  const segments: string[] = [];
  for (let y = 0; y < data.length; y += 1) {
    const row = data[y];
    if (row === undefined) {
      continue;
    }
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === true) {
        segments.push(`M${x + QUIET_ZONE} ${y + QUIET_ZONE}h1v1h-1z`);
      }
    }
  }
  return { d: segments.join(""), matrixSize: modules + QUIET_ZONE * 2 };
}

/**
 * One Path per QR: every dark module becomes a unit-square subpath. The card and modules are fixed
 * light-on-dark-on-light colours in both themes so the code scans the same everywhere.
 */
export function QrCode({
  value,
  size,
  accessibilityLabel,
  className,
  testID,
}: QrCodeProps): ReactElement {
  const cn = useCn();
  const { d, matrixSize } = encodePath(value);
  return (
    <View className={cn("bg-on-scrim self-center rounded-xl p-2", className)}>
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${matrixSize} ${matrixSize}`}
        colorClassName="text-scrim"
        accessibilityLabel={accessibilityLabel}
        dataValue={value}
        testID={testID}
      >
        <Path d={d} fill="currentColor" />
      </Svg>
    </View>
  );
}

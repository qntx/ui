import type { ComponentType, ReactElement } from "react";
import { createElement } from "react";
import { Circle, Path, Svg } from "react-native-svg";

import type { LogoNode } from "../generated/asset-logos.gen";
import type { LogoShapeProps } from "./logo-shape.types";

const TAGS: Record<LogoNode[0], ComponentType<Record<string, unknown>>> = {
  path: Path as ComponentType<Record<string, unknown>>,
  circle: Circle as ComponentType<Record<string, unknown>>,
};

/** A logo in its own colours at an explicit pixel box; always decorative. */
export function LogoShape({ logo, px }: LogoShapeProps): ReactElement {
  return (
    <Svg width={px} height={px} viewBox={logo.viewBox} importantForAccessibility="no">
      {logo.nodes.map(([tag, attrs]) =>
        createElement(TAGS[tag], { key: JSON.stringify([tag, attrs]), ...attrs }),
      )}
    </Svg>
  );
}

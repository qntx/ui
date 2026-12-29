import type { ReactElement } from "react";
import { createElement } from "react";

import type { LogoShapeProps } from "./logo-shape.types";

/** A logo in its own colours at an explicit pixel box; always decorative. */
export function LogoShape({ logo, px }: LogoShapeProps): ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={logo.viewBox}
      width={px}
      height={px}
      aria-hidden
    >
      {logo.nodes.map(([tag, attrs]) =>
        createElement(tag, { key: JSON.stringify([tag, attrs]), ...attrs }),
      )}
    </svg>
  );
}

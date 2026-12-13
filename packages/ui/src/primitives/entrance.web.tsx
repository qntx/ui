import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import { ENTRANCE_MOTION } from "./entrance-motion";
import type { EntranceProps } from "./entrance.types";
import { useEntered } from "./use-entered";

/** Fades and rises its children into place once, on mount; reduced motion renders them in place. */
export function Entrance({
  children,
  delay = 0,
  rise = ENTRANCE_MOTION.risePt,
  className,
}: EntranceProps): ReactElement {
  const cn = useCn();
  const entered = useEntered();
  return (
    <div
      className={cn(
        "mv ease-standard transition-[opacity,translate] motion-reduce:transition-none",
        className,
      )}
      style={{
        opacity: entered ? 1 : 0,
        translate: entered ? "0 0" : `0 ${rise}px`,
        transitionDuration: `${ENTRANCE_MOTION.durationMs}ms`,
        transitionDelay: `${delay}ms`,
      }}
    >
      {children}
    </div>
  );
}

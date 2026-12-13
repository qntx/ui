import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import { ENTRANCE_MOTION } from "./entrance-motion";
import type { RevealProps } from "./reveal.types";
import { EXIT_TRAVEL_EASING, REVEAL_EXIT_MS, SPRING_MOTION } from "./spring-motion";

const EASE_STANDARD = "cubic-bezier(0.2, 0, 0, 1)";

function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Mounts its children while `shown` and for the exit that follows: they fade (and rise, when asked)
 * in, and fade back out before they unmount. The spring plays as a CSS `linear()` easing.
 */
export function Reveal({
  shown,
  rise = 0,
  spring,
  delay = 0,
  duration = ENTRANCE_MOTION.durationMs,
  fade = true,
  className,
  children,
  testID,
}: RevealProps): ReactElement | undefined {
  const cn = useCn();
  const [mounted, setMounted] = useState(shown);
  const [visible, setVisible] = useState(false);
  const [landed, setLanded] = useState(false);
  if (shown && !mounted) {
    setMounted(true);
  }
  if (!shown && landed) {
    setLanded(false);
  }
  useEffect(() => {
    let inner = 0;
    let exit: ReturnType<typeof setTimeout> | undefined;
    // The starting style must be painted before the end style lands, or nothing animates.
    const outer = requestAnimationFrame(() => {
      if (shown) {
        inner = requestAnimationFrame(() => {
          setVisible(true);
        });
        return;
      }
      setVisible(false);
      exit = setTimeout(
        () => {
          setMounted(false);
        },
        prefersReducedMotion() ? 0 : REVEAL_EXIT_MS,
      );
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
      clearTimeout(exit);
    };
  }, [shown]);
  if (!mounted) {
    return undefined;
  }
  const enter = shown ? delay : 0;
  const curve = spring === undefined ? undefined : SPRING_MOTION[spring];
  const moveMs = shown ? (curve?.cssDurationMs ?? ENTRANCE_MOTION.durationMs) : REVEAL_EXIT_MS;
  const moveEasing = shown ? (curve?.cssEasing ?? EASE_STANDARD) : EXIT_TRAVEL_EASING;
  const fadeMs = shown ? duration : REVEAL_EXIT_MS;
  return (
    <div
      className={cn("mv motion-reduce:transition-none", className)}
      data-testid={testID}
      onTransitionEnd={(event) => {
        if (
          event.target === event.currentTarget &&
          event.propertyName === "translate" &&
          shown &&
          visible
        ) {
          setLanded(true);
        }
      }}
      style={{
        opacity: visible || !fade ? 1 : 0,
        translate: visible ? "0 0" : `0 ${rise}px`,
        transitionProperty: "opacity, translate",
        transitionDuration: `${fadeMs}ms, ${moveMs}ms`,
        transitionTimingFunction: `${EASE_STANDARD}, ${moveEasing}`,
        transitionDelay: `${enter}ms`,
      }}
    >
      <div
        className="contents"
        inert={rise !== 0 && !(shown && (landed || (visible && prefersReducedMotion())))}
      >
        {children}
      </div>
    </div>
  );
}

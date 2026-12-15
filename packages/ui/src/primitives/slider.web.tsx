import { Slider as BaseSlider } from "@base-ui/react/slider";
import { useState } from "react";
import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { SliderProps } from "./slider.types";

/**
 * `default` is the settings/gallery control: a centred 4px track and a 20px thumb. `scrubber` is
 * the fullscreen video progress bar, matching the native scrubber: a 2px line flush with the bottom
 * of the 48px touch row that grows into a 12px rounded bar under the pointer, with a tick marking
 * where the drag began — Base UI keeps the commit/keyboard semantics identical for both.
 */
export function Slider(props: SliderProps): ReactElement {
  const {
    value,
    onValueChange,
    onValueCommit,
    min,
    max,
    step,
    label,
    variant,
    tone = "scrim",
    onScrubStart,
    onScrubEnd,
    disabled,
    testID,
  } = props;
  const cn = useCn();
  const scrubber = variant === "scrubber";
  const ink = scrubber && tone === "ink";
  const [pressed, setPressed] = useState(false);
  // The drag's start position in track percent — the scrubber's start tick.
  const [dragStart, setDragStart] = useState(0);
  const endScrub = (): void => {
    setPressed(false);
    onScrubEnd?.();
  };
  return (
    <BaseSlider.Root
      value={value}
      onValueChange={(next) => {
        onValueChange(next);
      }}
      onValueCommitted={(next) => {
        onValueCommit?.(next);
      }}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      aria-label={label}
      data-testid={testID}
      className={cn(
        "relative w-full data-disabled:opacity-50",
        scrubber ? "h-12" : "flex h-6 items-center",
      )}
      onPointerDown={(event) => {
        setPressed(true);
        setDragStart(((value - min) / Math.max(max - min, Number.EPSILON)) * 100);
        onScrubStart?.();
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }}
      onPointerUp={endScrub}
      onPointerCancel={endScrub}
      onLostPointerCapture={endScrub}
    >
      <BaseSlider.Control
        className={cn("relative w-full", scrubber ? "h-full" : "flex h-6 items-center")}
      >
        <BaseSlider.Track
          className={cn(
            "w-full rounded-full",
            scrubber
              ? cn("inset-x-0 bottom-0", ink ? "bg-line-strong" : "bg-on-scrim/30")
              : "bg-line-strong h-1",
          )}
          style={
            scrubber
              ? // Base UI forces position: relative inline — only an inline style can win it
                // back to absolute so bottom-0 anchors the line to the row's edge.
                {
                  position: "absolute",
                  height: pressed ? 12 : 2,
                  transition: "height 150ms ease",
                  overflow: "hidden",
                }
              : undefined
          }
        >
          <BaseSlider.Indicator
            className={cn(
              "rounded-full",
              scrubber ? cn("h-full", ink ? "bg-ink" : "bg-on-scrim") : "bg-primary h-1",
            )}
          />
          {scrubber ? (
            <div
              className={cn(
                "absolute top-0 bottom-0 w-1 rounded-full",
                ink ? "bg-ink/50" : "bg-on-scrim/50",
              )}
              style={{
                left: `${dragStart}%`,
                opacity: pressed ? 1 : 0,
                transition: "opacity 150ms ease",
              }}
            />
          ) : undefined}
        </BaseSlider.Track>
        <BaseSlider.Thumb
          aria-label={label}
          className={cn(
            "focus-visible:ring-focus cursor-pointer rounded-full outline-none focus-visible:ring-2",
            scrubber
              ? // The grown bar replaces the floating thumb, but the Thumb still carries the
                // range input — it stays in the tree, transparent, for keys and screen readers.
                cn("size-3 opacity-0", ink ? "bg-ink" : "bg-on-scrim")
              : "bg-primary size-5",
          )}
        />
      </BaseSlider.Control>
    </BaseSlider.Root>
  );
}

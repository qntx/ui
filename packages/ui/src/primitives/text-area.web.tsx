import { Field } from "@base-ui/react/field";
import { useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import { FieldHelper } from "./field-decorations";
import type { TextAreaProps } from "./text-area.types";

// px per row and the horizontal padding, matching the text-body metrics of
// TextField (15/20) plus 16px top padding reserved for the floating label.
const ROW_HEIGHT = 20;
const VERTICAL_PADDING = 28;

export function TextArea({
  value,
  onChangeText,
  label,
  placeholder,
  error,
  hint,
  maxLength,
  counterFrom,
  sensitive,
  autoComplete,
  disabled,
  testID,
  minRows = 3,
  maxRows = 10,
}: TextAreaProps): ReactElement {
  const cn = useCn();
  const ref = useRef<HTMLTextAreaElement>(null);
  // Measure against the live value so initial and externally-set content
  // grow the field too, not only edits through onValueChange.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) {
      return;
    }
    el.style.height = "0px";
    const clamped = Math.min(
      Math.max(el.scrollHeight, minRows * ROW_HEIGHT + VERTICAL_PADDING),
      maxRows * ROW_HEIGHT + VERTICAL_PADDING,
    );
    el.style.height = `${clamped}px`;
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- value is the re-measure trigger: scrollHeight only reflects the new content after it changes
  }, [value, minRows, maxRows]);
  const style: CSSProperties = {
    minHeight: minRows * ROW_HEIGHT + VERTICAL_PADDING,
    maxHeight: maxRows * ROW_HEIGHT + VERTICAL_PADDING,
  };
  return (
    <Field.Root invalid={error !== undefined} disabled={disabled}>
      <div className="relative">
        <Field.Control
          render={
            <textarea
              ref={ref}
              placeholder={placeholder ?? " "}
              maxLength={maxLength}
              autoComplete={autoComplete}
              data-testid={testID}
              style={style}
              spellCheck={sensitive === true ? false : undefined}
              autoCorrect={sensitive === true ? "off" : undefined}
              autoCapitalize={sensitive === true ? "none" : undefined}
            />
          }
          value={value}
          onValueChange={(next) => {
            onChangeText(next);
          }}
          className={cn(
            "peer text-ink text-body bg-surface w-full resize-none rounded-xl px-4 pt-6 outline-none",
            "overflow-y-auto data-disabled:opacity-50",
            // The resting label covers the placeholder; it shows once focus docks the label.
            "focus:placeholder:text-muted placeholder:text-transparent",
          )}
        />
        <span
          aria-hidden
          className={cn(
            "peer-focus:border-ink pointer-events-none absolute inset-0 rounded-xl border border-transparent peer-focus:border-2",
            error !== undefined && "border-danger peer-focus:border-danger",
          )}
        />
        <Field.Label
          className={cn(
            "text-muted pointer-events-none absolute inset-s-4 top-7 -translate-y-1/2 text-lg transition-all",
            "peer-focus:top-2 peer-focus:translate-y-0 peer-focus:text-xs",
            "peer-not-placeholder-shown:top-2 peer-not-placeholder-shown:translate-y-0 peer-not-placeholder-shown:text-xs",
          )}
        >
          {label}
        </Field.Label>
      </div>
      <FieldHelper
        value={value}
        maxLength={maxLength}
        counterFrom={counterFrom}
        error={error}
        hint={hint}
        errorSlot={
          <Field.Error match className="text-danger text-xs">
            {error}
          </Field.Error>
        }
      />
    </Field.Root>
  );
}

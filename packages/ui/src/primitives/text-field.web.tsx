import { Field } from "@base-ui/react/field";
import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import { FieldHelper } from "./field-decorations";
import { TextArea } from "./text-area";
import type { TextFieldProps } from "./text-field.types";

function SingleLineTextField({
  value,
  onChangeText,
  label,
  placeholder,
  error,
  hint,
  maxLength,
  counterFrom,
  secure,
  sensitive,
  trailing,
  onSubmit,
  autoComplete,
  inputMode,
  disabled,
  testID,
}: TextFieldProps): ReactElement {
  const cn = useCn();
  return (
    <Field.Root invalid={error !== undefined} disabled={disabled}>
      <div className="relative">
        <Field.Control
          render={
            <input
              type={secure === true ? "password" : "text"}
              // A real placeholder is required for the :placeholder-shown
              // trick that powers the floating label.
              placeholder={placeholder ?? " "}
              maxLength={maxLength}
              autoComplete={autoComplete}
              inputMode={inputMode}
              data-testid={testID}
              onKeyDown={
                onSubmit === undefined
                  ? undefined
                  : (event) => {
                      // Enter inside an IME composition confirms the candidate, it is not
                      // a submit.
                      if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                        onSubmit();
                      }
                    }
              }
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
            "peer text-ink text-body bg-surface h-14 w-full rounded-xl pt-4 outline-none",
            trailing === undefined ? "px-4" : "ps-4 pe-12",
            "data-disabled:opacity-50",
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
        {trailing === undefined ? undefined : (
          <div className="absolute inset-e-2 top-1/2 -translate-y-1/2">{trailing}</div>
        )}
        <Field.Label
          className={cn(
            "text-muted pointer-events-none absolute inset-s-4 top-1/2 -translate-y-1/2 truncate text-lg transition-all",
            trailing === undefined ? "inset-e-4" : "inset-e-12",
            "peer-focus:inset-s-4 peer-focus:top-2 peer-focus:translate-y-0 peer-focus:text-xs",
            "peer-not-placeholder-shown:inset-s-4 peer-not-placeholder-shown:top-2 peer-not-placeholder-shown:translate-y-0 peer-not-placeholder-shown:text-xs",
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

/** A single-row field, or a multiline auto-growing one when `multiline` is set. */
export function TextField(props: TextFieldProps): ReactElement {
  return props.multiline === true ? <TextArea {...props} /> : <SingleLineTextField {...props} />;
}

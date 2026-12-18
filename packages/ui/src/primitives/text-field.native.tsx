import { useState } from "react";
import type { ReactElement } from "react";
import { Platform, TextInput, useWindowDimensions } from "react-native";
import type { TextInputProps } from "react-native";
import { useResolveClassNames } from "uniwind";

import { fontScale } from "@qntx/ui-tokens";

import { FieldDecorations, FieldHelper } from "./field-decorations";
import { TextArea } from "./text-area";
import type { TextFieldAutoComplete, TextFieldProps } from "./text-field.types";
import { View } from "./view";

// The 56pt design height is also the touch target; it scales so the docked label clears the value.
const SINGLE_LINE_HEIGHT = 56;
// The value starts below the docked xs label; the gap scales with the label's own text scale.
const SINGLE_LINE_TOP_PADDING = 16;

/** The field metrics follow the same capped text scale as the field's text, never below 1. */
function useFieldTextScale(): number {
  return Math.min(Math.max(useWindowDimensions().fontScale, 1), fontScale.content);
}

const AUTO_COMPLETE: Record<TextFieldAutoComplete, TextInputProps["autoComplete"]> = {
  off: "off",
  email: "email",
  username: "username",
  "current-password": "password",
  "new-password": "new-password",
  tel: "tel",
  url: "url",
};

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
  const [focused, setFocused] = useState(false);
  const raised = focused || value !== "";
  const ink = useResolveClassNames("text-ink");
  const muted = useResolveClassNames("text-muted");
  const textScale = useFieldTextScale();
  return (
    <View>
      <View className="relative">
        <TextInput
          className={
            trailing === undefined
              ? "text-ink text-body bg-surface rounded-xl px-4"
              : "text-ink text-body bg-surface rounded-xl ps-4 pe-12"
          }
          value={value}
          onChangeText={onChangeText}
          // The resting label sits where the placeholder would: show it only once the label docks.
          placeholder={focused ? placeholder : undefined}
          placeholderTextColor={muted.color}
          secureTextEntry={secure}
          autoComplete={autoComplete === undefined ? undefined : AUTO_COMPLETE[autoComplete]}
          inputMode={inputMode}
          editable={disabled !== true}
          maxLength={maxLength}
          accessibilityLabel={label}
          accessibilityHint={error}
          maxFontSizeMultiplier={fontScale.content}
          style={{
            color: ink.color,
            height: SINGLE_LINE_HEIGHT * textScale,
            paddingTop: SINGLE_LINE_TOP_PADDING * textScale,
          }}
          onFocus={() => {
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
          }}
          testID={testID}
          spellCheck={sensitive === true ? false : undefined}
          autoCorrect={sensitive === true ? false : undefined}
          autoCapitalize={sensitive === true ? "none" : undefined}
          // Android-only: a sensitive field opts the keyboard out of suggestions and
          // personalised learning — unless it is already a secure entry, whose own keyboard
          // behaviour wins — and keeps autofill services out of the value.
          keyboardType={
            sensitive === true && secure !== true && Platform.OS === "android"
              ? "visible-password"
              : undefined
          }
          importantForAutofill={sensitive === true && Platform.OS === "android" ? "no" : undefined}
          returnKeyType={onSubmit === undefined ? undefined : "done"}
          onSubmitEditing={onSubmit}
        />
        {trailing === undefined ? undefined : (
          <View className="absolute inset-e-2 top-0 bottom-0 justify-center">{trailing}</View>
        )}
        <FieldDecorations
          label={label}
          raised={raised}
          focused={focused}
          invalid={error !== undefined}
          restingClassName="justify-center"
          trailing={trailing !== undefined}
        />
      </View>
      <FieldHelper
        value={value}
        maxLength={maxLength}
        counterFrom={counterFrom}
        error={error}
        hint={hint}
      />
    </View>
  );
}

/** A single-row field, or a multiline auto-growing one when `multiline` is set. */
export function TextField(props: TextFieldProps): ReactElement {
  return props.multiline === true ? <TextArea {...props} /> : <SingleLineTextField {...props} />;
}

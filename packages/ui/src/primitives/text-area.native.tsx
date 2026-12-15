import { useState } from "react";
import type { ReactElement } from "react";
import { Platform, TextInput } from "react-native";
import type { TextInputProps } from "react-native";
import { useResolveClassNames } from "uniwind";

import { fontScale } from "@qntx/ui-tokens";

import { FieldDecorations, FieldHelper } from "./field-decorations";
import type { TextAreaProps } from "./text-area.types";
import type { TextFieldAutoComplete } from "./text-field.types";
import { View } from "./view";

const AUTO_COMPLETE: Record<TextFieldAutoComplete, TextInputProps["autoComplete"]> = {
  off: "off",
  email: "email",
  username: "username",
  "current-password": "password",
  "new-password": "new-password",
  tel: "tel",
  url: "url",
};

// pt units per row matching the text-body line height plus the padding the
// floating label needs at the top of the field.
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
  secure,
  sensitive,
  autoComplete,
  inputMode,
  disabled,
  testID,
  minRows = 3,
  maxRows = 10,
}: TextAreaProps): ReactElement {
  const [focused, setFocused] = useState(false);
  const raised = focused || value !== "";
  const ink = useResolveClassNames("text-ink");
  const muted = useResolveClassNames("text-muted");
  return (
    <View>
      <View className="relative">
        <TextInput
          multiline
          className="text-ink text-body bg-surface rounded-xl px-4 pt-6"
          style={{
            color: ink.color,
            minHeight: minRows * ROW_HEIGHT + VERTICAL_PADDING,
            maxHeight: maxRows * ROW_HEIGHT + VERTICAL_PADDING,
          }}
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
        />
        <FieldDecorations
          label={label}
          raised={raised}
          focused={focused}
          invalid={error !== undefined}
          restingClassName="justify-start pt-5"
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

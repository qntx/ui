import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { CheckboxProps } from "./checkbox.types";
import { Icon } from "./icon";
import { Pressable } from "./pressable";

export function Checkbox({
  value,
  onValueChange,
  label,
  disabled,
  testID,
}: CheckboxProps): ReactElement {
  const cn = useCn();
  return (
    <Pressable
      feedback="control"
      role="checkbox"
      checked={value}
      disabled={disabled}
      accessibilityLabel={label}
      testID={testID}
      onPress={() => {
        onValueChange(!value);
      }}
      className={cn(
        "border-line-strong size-5 items-center justify-center rounded-sm border",
        value && "bg-primary border-primary",
      )}
    >
      {value ? <Icon name="check" size="inline" className="text-on-primary" /> : undefined}
    </Pressable>
  );
}

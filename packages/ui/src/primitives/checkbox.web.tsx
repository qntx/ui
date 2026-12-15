import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { CheckboxProps } from "./checkbox.types";
import { Icon } from "./icon";

export function Checkbox({
  value,
  onValueChange,
  label,
  disabled,
  testID,
}: CheckboxProps): ReactElement {
  const cn = useCn();
  return (
    <BaseCheckbox.Root
      checked={value}
      onCheckedChange={(checked) => {
        onValueChange(checked);
      }}
      disabled={disabled}
      aria-label={label}
      data-testid={testID}
      className={cn(
        "border-line-strong focus-visible:ring-focus flex size-5 items-center justify-center rounded-sm border outline-none focus-visible:ring-2",
        "data-checked:bg-primary data-checked:border-primary data-disabled:opacity-50",
      )}
    >
      <BaseCheckbox.Indicator>
        <Icon name="check" size="inline" className="text-on-primary" />
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}

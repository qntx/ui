import { Switch as BaseSwitch } from "@base-ui/react/switch";
import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { SwitchProps } from "./switch.types";

export function Switch({
  value,
  onValueChange,
  label,
  disabled,
  testID,
}: SwitchProps): ReactElement {
  const cn = useCn();
  return (
    <BaseSwitch.Root
      checked={value}
      onCheckedChange={(checked) => {
        onValueChange(checked);
      }}
      disabled={disabled}
      aria-label={label}
      data-testid={testID}
      className={cn(
        "bg-line-strong focus-visible:ring-focus relative h-6 w-10 rounded-full outline-none focus-visible:ring-2",
        "data-checked:bg-accent data-disabled:opacity-50",
      )}
    >
      <BaseSwitch.Thumb className="bg-on-scrim data-checked:bg-accent-contrast absolute inset-s-0.5 top-1/2 size-5 -translate-y-1/2 rounded-full transition-transform data-checked:translate-x-4" />
    </BaseSwitch.Root>
  );
}

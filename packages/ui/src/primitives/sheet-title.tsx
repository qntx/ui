import type { ReactElement, ReactNode } from "react";

import { useCn } from "../provider/ui-hooks";
import { sheetTitleClass, sheetTitleMaxFontSizeMultiplier } from "./sheet-title-style";
import { Text } from "./text";

export function SheetTitle({
  children,
  className,
  testID,
}: {
  children: ReactNode;
  className?: string | undefined;
  testID?: string | undefined;
}): ReactElement {
  const cn = useCn();
  return (
    <Text
      role="heading"
      className={cn(sheetTitleClass, className)}
      maxFontSizeMultiplier={sheetTitleMaxFontSizeMultiplier}
      testID={testID}
    >
      {children}
    </Text>
  );
}

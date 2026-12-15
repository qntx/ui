import type { ReactElement } from "react";

import { useCn } from "../provider/ui-hooks";
import type { SkeletonProps } from "./skeleton.types";

export function Skeleton({ className, testID }: SkeletonProps): ReactElement {
  const cn = useCn();
  return (
    <div
      aria-hidden="true"
      className={cn("mv bg-surface animate-pulse rounded-md", className)}
      data-testid={testID}
    />
  );
}

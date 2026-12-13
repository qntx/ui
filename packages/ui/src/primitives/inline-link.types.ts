import type { ReactNode } from "react";

import type { AppHref, HttpUrl } from "../media/source";

export type InlineLinkProps = {
  href: AppHref | HttpUrl;
  children?: ReactNode;
  className?: string | undefined;
  accessibilityLabel?: string | undefined;
  testID?: string | undefined;
};

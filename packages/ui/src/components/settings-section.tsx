import { Children, cloneElement, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

import { Card } from "../primitives/card";
import { SquircleView } from "../primitives/squircle-view";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";
import { SettingsRow } from "./settings-row";
import type { SettingsRowProps } from "./settings-row";

export type SettingsSectionProps = {
  /** Optional 13pt muted header above the card (plain case, not uppercased). */
  title?: string | undefined;
  /** Optional 13pt footer below the card — a string renders muted, a node renders as passed. */
  footer?: string | ReactNode | undefined;
  /** Marks the card as a radio group for choice rows — the title is its accessible name. */
  radioGroup?: boolean | undefined;
  /** Sits on a `card` surface (a sheet): a borderless `surface` fill instead of a `card` fill. */
  onCard?: boolean | undefined;
  /** Draws a hairline outer outline; off by default per RFC 0008. */
  outlined?: boolean | undefined;
  children?: ReactNode;
  testID?: string | undefined;
};

/**
 * Inset-grouped card: rows sit on `bg-card` inside a 16pt-radius card, 20pt between groups. Every
 * `SettingsRow` after the first gets its inset hairline separator injected.
 */
export function SettingsSection({
  title,
  footer,
  radioGroup,
  onCard,
  outlined,
  children,
  testID,
}: SettingsSectionProps): ReactElement {
  const cn = useCn();
  const items = Children.toArray(children).map((child, index): ReactNode =>
    isValidElement<SettingsRowProps>(child) && child.type === SettingsRow
      ? cloneElement(child, { separator: index > 0 })
      : child,
  );
  return (
    <View className="mt-5" testID={testID}>
      {title === undefined ? undefined : (
        <Text className="text-muted px-4 pb-1.5 text-xs">{title}</Text>
      )}
      {onCard === true ? (
        <SquircleView
          className={cn(
            "bg-surface overflow-hidden rounded-xl",
            outlined === true
              ? "border-line native:border-hairline web:border"
              : "web:contrast-edge",
          )}
        >
          <View
            role={radioGroup === true ? "radiogroup" : undefined}
            accessibilityLabel={radioGroup === true ? title : undefined}
          >
            {items}
          </View>
        </SquircleView>
      ) : (
        <Card kind="group" outlined={outlined}>
          <View
            role={radioGroup === true ? "radiogroup" : undefined}
            accessibilityLabel={radioGroup === true ? title : undefined}
          >
            {items}
          </View>
        </Card>
      )}
      {footer === undefined ? undefined : typeof footer === "string" ? (
        <Text className="text-muted px-4 pt-1.5 text-xs">{footer}</Text>
      ) : (
        <View className="px-4 pt-1.5">{footer}</View>
      )}
    </View>
  );
}

export type SettingsSectionSliceProps = {
  /** First row of the section card — rounds the card's top edge (and draws it when outlined). */
  first?: boolean | undefined;
  /** Last row of the section card — rounds the card's bottom edge (and draws it when outlined). */
  last?: boolean | undefined;
  /** Draws hairline outer edges around the slice; off by default per RFC 0008. */
  outlined?: boolean | undefined;
  children?: ReactNode;
  testID?: string | undefined;
};

/**
 * One row's slice of a `SettingsSection` card — matching surface and corners with optional outer
 * borders — so a virtualized list can mount rows lazily without wrapping them in one eager card.
 */
export function SettingsSectionSlice({
  first,
  last,
  outlined,
  children,
  testID,
}: SettingsSectionSliceProps): ReactElement {
  const cn = useCn();
  return (
    <SquircleView
      className={cn(
        "bg-card overflow-hidden",
        outlined !== true && "web:contrast-edge",
        outlined !== true && first !== true && "web:contrast-edge-open-t",
        outlined !== true && last !== true && "web:contrast-edge-open-b",
        outlined === true && "border-line native:border-x-hairline web:border-s web:border-e",
        first === true && "rounded-t-xl",
        first === true && outlined === true && "native:border-t-hairline web:border-t",
        last === true && "rounded-b-xl",
        last === true && outlined === true && "native:border-b-hairline web:border-b",
      )}
      testID={testID}
    >
      {children}
    </SquircleView>
  );
}

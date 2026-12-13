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
  /** Sits on a `card` surface (a sheet): a borderless `surface` fill instead of a bordered card. */
  onCard?: boolean | undefined;
  children?: ReactNode;
  testID?: string | undefined;
};

/** The card surface and border tokens shared by a section card and its virtualized slices. */
const SECTION_CARD = "bg-card border-line";

/**
 * Inset-grouped card: rows sit on `bg-card` inside a 16pt-radius card, 20pt between groups. Every
 * `SettingsRow` after the first gets its inset hairline separator injected.
 */
export function SettingsSection({
  title,
  footer,
  radioGroup,
  onCard,
  children,
  testID,
}: SettingsSectionProps): ReactElement {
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
        <SquircleView className="bg-surface overflow-hidden rounded-xl">
          <View
            role={radioGroup === true ? "radiogroup" : undefined}
            accessibilityLabel={radioGroup === true ? title : undefined}
          >
            {items}
          </View>
        </SquircleView>
      ) : (
        <Card kind="group">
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
  /** First row of the section card — draws and rounds the card's top edge. */
  first?: boolean | undefined;
  /** Last row of the section card — draws and rounds the card's bottom edge. */
  last?: boolean | undefined;
  children?: ReactNode;
  testID?: string | undefined;
};

/**
 * One row's slice of a `SettingsSection` card — the same surface and side borders, the top and
 * bottom edges only on the first and last slice — so a virtualized list can mount rows lazily
 * without wrapping them in one eager card.
 */
export function SettingsSectionSlice({
  first,
  last,
  children,
  testID,
}: SettingsSectionSliceProps): ReactElement {
  const cn = useCn();
  return (
    <SquircleView
      className={cn(
        SECTION_CARD,
        "native:border-x-hairline web:border-s web:border-e overflow-hidden",
        first === true && "native:border-t-hairline web:border-t rounded-t-xl",
        last === true && "native:border-b-hairline web:border-b rounded-b-xl",
      )}
      testID={testID}
    >
      {children}
    </SquircleView>
  );
}

import { Children, cloneElement, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { SettingsSection } from "./settings-section";

export type InfoSectionProps = {
  /** The section heading, in the Settings group style. */
  title: string;
  children: ReactNode;
  testID?: string | undefined;
};

export type InfoRowProps = {
  /** The row's leading label; it wraps within the leading two-fifths of the row. */
  label: string;
  children: ReactNode;
  /** Hairline above the row, inset to the label's leading edge — injected by InfoSection. */
  separator?: boolean | undefined;
};

/** One section heading plus its rows — the Post info page's layout unit, drawn as a settings card. */
export function InfoSection({ title, children, testID }: InfoSectionProps): ReactElement {
  const items = Children.toArray(children).map((child, index): ReactNode =>
    isValidElement<InfoRowProps>(child) && child.type === InfoRow
      ? cloneElement(child, { separator: index > 0 })
      : child,
  );
  return (
    <SettingsSection title={title} testID={testID}>
      {items}
    </SettingsSection>
  );
}

/** A labelled value row inside an {@link InfoSection}; long values wrap and align to the end. */
export function InfoRow({ label, children, separator }: InfoRowProps): ReactElement {
  return (
    <View className="relative flex-row items-start gap-4 px-4 py-3">
      {separator === true ? (
        <View className="bg-line native:h-hairline web:h-px absolute inset-s-4 inset-e-0 top-0" />
      ) : undefined}
      <Text className="text-muted text-body w-2/5 shrink-0">{label}</Text>
      <View className="min-w-0 flex-1 items-end">{children}</View>
    </View>
  );
}

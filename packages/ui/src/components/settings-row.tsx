import type { ReactElement, ReactNode } from "react";

import type { AppHref, HttpUrl } from "../media/source";
import { haptics } from "../platform/haptics";
import { Icon } from "../primitives/icon";
import type { IconSource } from "../primitives/icon.types";
import { Link } from "../primitives/link";
import { Pressable } from "../primitives/pressable";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";

export type SettingsRowProps = {
  title: string;
  /** Subtitle under the title — 13pt muted. */
  description?: string | undefined;
  icon?: IconSource | undefined;
  /** A leading element (an avatar) drawn before the icon slot; the title keeps the flexible width. */
  leading?: ReactNode;
  /** Drawn beside the title, e.g. an unread dot. */
  titleAccessory?: ReactNode;
  onPress?: (() => void) | undefined;
  href?: AppHref | HttpUrl | undefined;
  /** Replaces the value/chevron with a custom control (row not pressable). */
  control?: ReactNode;
  /** Current-value text shown muted before the chevron. */
  value?: string | undefined;
  /** The hub row for the open section: `hover` fill inside the card. */
  selected?: boolean | undefined;
  /** Renders radio semantics plus an accent checkmark when true. */
  checked?: boolean | undefined;
  /** Hairline above the row, inset to the title's leading edge — injected by SettingsSection. */
  separator?: boolean | undefined;
  /** Extra classes merged onto the row — the About license list cards its rows itself. */
  className?: string | undefined;
  destructive?: boolean | undefined;
  disabled?: boolean | undefined;
  testID?: string | undefined;
};

export function SettingsRow({
  title,
  description,
  icon,
  leading,
  titleAccessory,
  onPress,
  href,
  control,
  value,
  selected,
  checked,
  separator,
  className,
  destructive,
  disabled,
  testID,
}: SettingsRowProps): ReactElement {
  const cn = useCn();
  const radio = checked !== undefined;
  const pressable = control === undefined && (onPress !== undefined || href !== undefined);
  const separatorLine =
    separator === true ? (
      <View
        className={cn(
          "bg-line native:h-hairline web:h-px absolute inset-e-0 top-0",
          icon === undefined ? "inset-s-4" : "inset-s-nav-logo",
        )}
      />
    ) : undefined;
  const body = (
    <>
      {separatorLine}
      {leading}
      {icon === undefined ? undefined : (
        <Icon
          name={icon}
          size="row"
          className={destructive === true ? "text-danger" : "text-ink"}
        />
      )}
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-2">
          <Text className={cn("text-lg", destructive === true ? "text-danger" : "text-ink")}>
            {title}
          </Text>
          {titleAccessory}
        </View>
        {description === undefined ? undefined : (
          <Text className="text-muted text-xs">{description}</Text>
        )}
      </View>
      {control}
      {value === undefined ? undefined : <Text className="text-muted text-lg">{value}</Text>}
      {radio ? (
        checked ? (
          <Icon name="check" size="row" className="text-accent" />
        ) : undefined
      ) : pressable ? (
        <Icon name="caret-right" size="inline" className="text-muted" mirrorInRtl />
      ) : undefined}
    </>
  );

  const rowClass = cn(
    "relative min-h-13 w-full flex-row items-center gap-3 px-4 py-3",
    selected === true && "bg-hover",
    pressable && "web:hover:bg-hover",
    disabled === true && "opacity-50",
    className,
  );

  const handlePress =
    onPress === undefined
      ? undefined
      : () => {
          if (radio) {
            haptics.selection();
          }
          onPress();
        };

  if (control !== undefined) {
    return (
      <View className={rowClass} testID={testID}>
        {body}
      </View>
    );
  }
  if (href !== undefined) {
    return (
      <Link
        feedback="row"
        href={href}
        className={rowClass}
        accessibilityLabel={description === undefined ? title : `${title}, ${description}`}
        testID={testID}
      >
        {body}
      </Link>
    );
  }
  if (onPress !== undefined) {
    return (
      <Pressable
        feedback="row"
        className={rowClass}
        accessibilityLabel={description === undefined ? title : `${title}, ${description}`}
        checked={checked}
        selected={radio ? checked : selected}
        disabled={disabled}
        role={radio ? "radio" : "button"}
        testID={testID}
        onPress={handlePress}
      >
        {body}
      </Pressable>
    );
  }
  return (
    <View className={rowClass} testID={testID}>
      {body}
    </View>
  );
}

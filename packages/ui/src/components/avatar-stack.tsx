import type { ReactElement, ReactNode } from "react";

import { formatList } from "../format/format";
import type { MediaSource } from "../media/source";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useCn, useUiLocale, useUiStrings } from "../provider/ui-hooks";
import { Avatar } from "./avatar";
import type { AvatarSize } from "./avatar";
import { avatarSizeClasses } from "./avatar-sizes";

export type AvatarStackPerson = {
  key: string;
  name: string;
  src?: MediaSource | undefined;
  /** Drawn instead of the initial when the person has no picture. */
  fallback?: ReactNode | undefined;
};

export type AvatarStackProps = {
  people: ReadonlyArray<AvatarStackPerson>;
  max?: number | undefined;
  size?: AvatarSize | undefined;
  /** Overrides the names-derived group label, e.g. a count when member names are unresolved. */
  accessibilityLabel?: string | undefined;
  className?: string | undefined;
  testID?: string | undefined;
};

export function AvatarStack({
  people,
  max = 8,
  size = "sm",
  accessibilityLabel,
  className,
  testID,
}: AvatarStackProps): ReactElement {
  const cn = useCn();
  const strings = useUiStrings();
  const locale = useUiLocale();
  const shown = people.slice(0, max);
  const overflow = people.length - shown.length;
  const names = formatList(
    shown.map((person) => person.name),
    locale,
  );
  const label = accessibilityLabel ?? (overflow > 0 ? strings.andOthers(names, overflow) : names);
  return (
    <View
      className={cn("flex-row items-center", className)}
      accessibilityLabel={label}
      testID={testID}
    >
      {shown.map((person, index) => (
        <View
          key={person.key}
          className={cn("border-card rounded-full border-2", index === 0 ? undefined : "-ms-2")}
          testID={`avatar-stack-${person.key}`}
        >
          <Avatar src={person.src} name={person.name} size={size} fallback={person.fallback} />
        </View>
      ))}
      {overflow <= 0 ? undefined : (
        <View
          className={cn(
            "bg-card border-card -ms-2 items-center justify-center rounded-full border-2",
            avatarSizeClasses[size],
          )}
        >
          <Text className="text-muted text-xs font-bold">+{overflow}</Text>
        </View>
      )}
    </View>
  );
}

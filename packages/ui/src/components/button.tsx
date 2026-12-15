import { cva } from "class-variance-authority";
import type { ReactElement } from "react";

import { Icon } from "../primitives/icon";
import type { IconSource } from "../primitives/icon.types";
import { Pressable } from "../primitives/pressable";
import { Spinner } from "../primitives/spinner";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { useCn } from "../provider/ui-hooks";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg" | "xl" | "2xl";

export type ButtonProps = {
  label: string;
  onPress?: (() => void) | undefined;
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  icon?: IconSource | undefined;
  loading?: boolean | undefined;
  disabled?: boolean | undefined;
  fullWidth?: boolean | undefined;
  /** `start` leads with the icon and label and lets the label take the remaining width. */
  align?: "center" | "start" | undefined;
  accessibilityLabel?: string | undefined;
  /** Why the button is disabled, announced to assistive tech. */
  accessibilityHint?: string | undefined;
  /** Merged after the variant/size classes — sizing floors (`min-h-*`) win. */
  className?: string | undefined;
  testID?: string | undefined;
};

const containerVariants = cva("flex-row items-center gap-2 rounded-full px-4", {
  variants: {
    variant: {
      primary: "bg-primary web:hover:opacity-90",
      secondary: "bg-surface web:hover:opacity-80",
      outline: "border-line-strong web:hover:bg-hover border",
      ghost: "web:hover:bg-hover",
      danger: "bg-danger-fill web:hover:opacity-90",
    },
    size: {
      sm: "min-h-8 py-1",
      md: "min-h-9 py-1.5",
      lg: "min-h-11 py-2.5",
      xl: "min-h-13 py-3",
      "2xl": "min-h-15.5 py-3",
    },
    fullWidth: {
      true: "self-stretch",
    },
    inactive: {
      true: "opacity-50",
    },
    start: {
      true: "justify-start",
      false: "justify-center",
    },
  },
  defaultVariants: { variant: "primary", size: "md" },
});

// Disabled/loading buttons ignore hover: re-assert the resting style so the
// variant's `web:hover:*` rule no longer changes anything.
const INACTIVE_HOVER: Record<ButtonVariant, string> = {
  primary: "web:hover:opacity-50",
  secondary: "web:hover:opacity-50",
  outline: "web:hover:bg-transparent",
  ghost: "web:hover:bg-transparent",
  danger: "web:hover:opacity-50",
};

// One variant → foreground map drives the label, the leading icon and the
// loading spinner, so the spinner always matches the resting text color.
const FOREGROUND: Record<ButtonVariant, string> = {
  primary: "text-on-primary",
  secondary: "text-ink",
  outline: "text-ink",
  ghost: "text-ink",
  danger: "text-on-danger",
};

const labelVariants = cva("text-body", {
  variants: {
    size: {
      sm: "text-body font-bold",
      md: "text-body font-bold",
      lg: "text-body font-bold",
      xl: "text-lg font-bold",
      "2xl": "text-xl font-medium",
    },
    hidden: {
      true: "opacity-0",
    },
  },
  defaultVariants: { size: "md" },
});

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  loading,
  disabled,
  fullWidth,
  align = "center",
  accessibilityLabel,
  accessibilityHint,
  className,
  testID,
}: ButtonProps): ReactElement {
  const cn = useCn();
  const inactive = (disabled ?? false) || (loading ?? false);
  // Resolved outside `cn` — the class checker reads object-literal keys inside a `cn()` call as
  // class names and would flag the cva option keys.
  const containerBase = containerVariants({
    variant,
    size,
    fullWidth,
    inactive,
    start: align === "start",
  });
  const containerClass = cn(containerBase, className);
  const foregroundClass = FOREGROUND[variant];
  const iconClass = cn(foregroundClass, loading === true && "opacity-0");
  // The tall buttons carry a full-size glyph; the compact ones a 16pt one.
  const iconSize = size === "2xl" ? "glyph" : "inline";
  const labelBase = labelVariants({ size, hidden: loading });
  const labelFill = align === "start" ? "flex-1" : "text-center";
  const labelClassName = cn(labelBase, foregroundClass, "shrink", labelFill);
  return (
    <Pressable
      feedback="control"
      className={cn(containerClass, inactive && INACTIVE_HOVER[variant])}
      disabled={inactive}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      testID={testID}
      onPress={onPress}
    >
      {loading === true && (
        <View className="absolute inset-0 items-center justify-center">
          <Spinner size="sm" colorClassName={foregroundClass} />
        </View>
      )}
      {icon === undefined ? undefined : size === "2xl" ? (
        <View className="size-9 items-center justify-center">
          <Icon name={icon} size={iconSize} className={iconClass} />
        </View>
      ) : (
        <Icon name={icon} size={iconSize} className={iconClass} />
      )}
      <Text className={labelClassName}>{label}</Text>
    </Pressable>
  );
}

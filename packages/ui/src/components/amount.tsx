import type { ReactElement } from "react";

import { fontScale } from "@qntx/ui-tokens";

import { Text } from "../primitives/text";
import { useCn, useUiStrings } from "../provider/ui-hooks";

export type AmountSize = "hero" | "display" | "row" | "inline";

export type AmountProps = {
  /** The formatted number. Unsigned whenever `sign` is set. */
  value: string;
  /** De-emphasised segment before the number — the fiat currency symbol and its spacing. */
  prefix?: string | undefined;
  /** De-emphasised segment right after the number — the fiat decimal separator and minor digits. */
  fraction?: string | undefined;
  unit?: string | undefined;
  size: AmountSize;
  /** `in` prefixes "+" and colours gain; `out` prefixes U+2212 and stays ink. */
  sign?: "in" | "out" | undefined;
  /** Overrides the colour: muted for failed or empty amounts; gain/loss for price changes. */
  tone?: "ink" | "muted" | "gain" | "loss" | undefined;
  /** Prefixes "≈ " — list rows that truncated precision. */
  approximate?: boolean | undefined;
  hidden?: boolean | undefined;
  accessibilityLabel?: string | undefined;
  testID?: string | undefined;
  className?: string | undefined;
};

const numberClasses: Record<AmountSize, string> = {
  hero: "text-hero font-extrabold tracking-tight",
  display: "text-display font-bold tracking-tight",
  row: "text-md font-semibold",
  inline: "text-xs",
};

const toneClasses: Record<NonNullable<AmountProps["tone"]>, string> = {
  ink: "text-ink",
  muted: "text-muted",
  gain: "text-gain",
  loss: "text-loss",
};

const unitSizeClasses: Record<AmountSize, string> = {
  hero: "text-2xl font-semibold tracking-normal",
  display: "text-2xl font-semibold tracking-normal",
  row: "text-xs font-semibold",
  inline: "text-xs",
};

function steppedNumberClasses(size: AmountSize, value: string): string {
  if (size === "hero") {
    if (value.length <= 9) {
      return "text-hero font-extrabold tracking-tight";
    }
    if (value.length <= 12) {
      return "text-display font-extrabold tracking-tight";
    }
    return value.length <= 16
      ? "text-4xl font-extrabold tracking-tight"
      : "text-2xl font-extrabold tracking-tight";
  }
  if (size === "display" && value.length > 10) {
    return value.length <= 16
      ? "text-4xl font-bold tracking-tight"
      : "text-2xl font-bold tracking-tight";
  }
  return numberClasses[size];
}

/**
 * The wallet's one amount renderer: tabular numerals, LTR isolation, optional sign and unit, and
 * the shared bullet mask. It never truncates and never breaks inside a number: every size is one
 * line that shrinks to fit (Android otherwise breaks a long number mid-digits).
 */
export function Amount({
  value,
  prefix,
  fraction,
  unit,
  size,
  sign,
  tone,
  approximate = false,
  hidden = false,
  accessibilityLabel,
  testID,
  className,
}: AmountProps): ReactElement {
  const cn = useCn();
  const strings = useUiStrings();
  const color: NonNullable<AmountProps["tone"]> =
    tone ?? (sign === "in" ? "gain" : size === "inline" ? "muted" : "ink");
  const signText = sign === "in" ? "+" : sign === "out" ? "−" : "";
  const visibleValue = `${approximate ? "≈ " : ""}${signText}${prefix ?? ""}${value}${fraction ?? ""}`;
  const visibleLabel = unit === undefined ? visibleValue : `${visibleValue} ${unit}`;
  // Stepping measures the number and its fiat affixes — the unit, sign and approximate marker
  // render smaller or beside it and must not shrink the numeral.
  const displayNumberClass = steppedNumberClasses(size, `${prefix ?? ""}${value}${fraction ?? ""}`);
  const unitClass = cn(
    unitSizeClasses[size],
    color === "muted" ? "text-muted" : size === "inline" ? undefined : "text-ink-secondary",
  );
  const mask = size === "inline" ? "••" : "••••";
  return (
    <Text
      className={cn(
        displayNumberClass,
        toneClasses[color],
        "tabular-nums",
        hidden && (size === "display" || size === "hero") ? "tracking-mask" : undefined,
        className,
      )}
      dir="ltr"
      accessibilityLabel={accessibilityLabel ?? (hidden ? strings.amountHidden : visibleLabel)}
      testID={testID}
      maxFontSizeMultiplier={
        size === "hero" ? 1.4 : size === "display" ? fontScale.chrome : undefined
      }
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.5}
    >
      {hidden ? (
        mask
      ) : (
        <>
          {approximate || signText !== "" ? `${approximate ? "≈ " : ""}${signText}` : undefined}
          {prefix === undefined ? undefined : <Text className={unitClass}>{prefix}</Text>}
          {value}
          {fraction === undefined || fraction === "" ? undefined : (
            <Text className={unitClass}>{fraction}</Text>
          )}
          {unit === undefined ? undefined : <Text className={unitClass}>{` ${unit}`}</Text>}
        </>
      )}
    </Text>
  );
}

const SECOND_MS = 1000;
const MINUTE_S = 60;
const HOUR_S = 3600;
const DAY_S = 86400;

/**
 * One formatter per (constructor, locale, options): Intl objects are expensive on Hermes, and list
 * rows would otherwise build them per render. Every `new Intl.*` in the package goes through here —
 * the `Intl` global is lint-restricted outside this file.
 */
function cachedFormatter<O, F>(
  create: (locale: string, options: O) => F,
): (locale: string, options: O) => F {
  const cache = new Map<string, F>();
  return (locale, options) => {
    const key = `${locale}|${JSON.stringify(options)}`;
    let formatter = cache.get(key);
    if (formatter === undefined) {
      formatter = create(locale, options);
      cache.set(key, formatter);
    }
    return formatter;
  };
}

const numberFormat = cachedFormatter(
  (locale, options: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale, options),
);
const dateTimeFormat = cachedFormatter(
  (locale, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, options),
);
const listFormat = cachedFormatter(
  (locale, options: Intl.ListFormatOptions) => new Intl.ListFormat(locale, options),
);

function narrowUnit(locale: string, unit: "minute" | "hour", value: number): string {
  return numberFormat(locale, { style: "unit", unit, unitDisplay: "narrow" }).format(value);
}

/**
 * Relative time: under a minute `now`, under an hour narrow minutes, under a day narrow hours, then
 * "Sep 26" in the same year and "Sep 26, 2025" otherwise. Future timestamps (clock skew) read
 * `now`.
 */
export function formatRelativeTime(
  createdAtSec: number,
  nowSec: number,
  locale: string,
  now: string,
): string {
  const diff = nowSec - createdAtSec;
  if (diff < MINUTE_S) {
    return now;
  }
  if (diff < HOUR_S) {
    return narrowUnit(locale, "minute", Math.floor(diff / MINUTE_S));
  }
  if (diff < DAY_S) {
    return narrowUnit(locale, "hour", Math.floor(diff / HOUR_S));
  }
  const date = new Date(createdAtSec * SECOND_MS);
  const sameYear = date.getFullYear() === new Date(nowSec * SECOND_MS).getFullYear();
  return dateTimeFormat(
    locale,
    sameYear
      ? { month: "short", day: "numeric" }
      : { year: "numeric", month: "short", day: "numeric" },
  ).format(date);
}

/** Full timestamp for tooltips and accessibility labels. */
export function formatFullTime(sec: number, locale: string): string {
  return dateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(sec * SECOND_MS),
  );
}

/** "Alice, Bob, and Carol" in the given locale (conjunction list). */
export function formatList(items: ReadonlyArray<string>, locale: string): string {
  return listFormat(locale, { type: "conjunction" }).format([...items]);
}

/** The locale's decimal separator, for exact decimal strings that never go through a float. */
export function formatDecimalSeparator(locale: string): string {
  return (
    numberFormat(locale, {})
      .formatToParts(1.1)
      .find((part) => part.type === "decimal")?.value ?? "."
  );
}

/**
 * Compact counts in the given locale: "999" below a thousand, then "4.5K", "3.4M", "1.2B" in
 * English and "1.2万", "1.2亿" in Chinese.
 */
export function formatCount(n: number, locale: string): string {
  return numberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

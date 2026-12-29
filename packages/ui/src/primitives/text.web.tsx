import type { CSSProperties, ElementType, ReactElement } from "react";
import { useLayoutEffect, useRef } from "react";

import { useCn } from "../provider/ui-hooks";
import { canNestText, TextAncestorContext, useNestedText } from "./text-ancestor";
import type { TextProps } from "./text.types";

const HEADING_TAGS = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

export function Text({
  children,
  className,
  role,
  level,
  numberOfLines,
  adjustsFontSizeToFit,
  minimumFontScale,
  ellipsizeMode,
  selectable,
  dir,
  onPress,
  accessibilityLabel,
  testID,
}: TextProps): ReactElement {
  const cn = useCn();
  const headingIndex = role === "heading" ? Math.min(Math.max(level ?? 2, 1), 6) - 1 : -1;
  const Tag: ElementType = headingIndex >= 0 ? (HEADING_TAGS[headingIndex] ?? "h2") : "span";
  const nodeRef = useRef<HTMLElement>(null);

  // The web's shrink-to-fit: measure the single-line text's natural width against its flexed box
  // and set the font-size directly, floored at `minimumFontScale`. Needs the nowrap path so
  // `scrollWidth` is the natural width; the ResizeObserver refits when the box reallocates. Runs
  // after every commit — the label's text or box may have changed without a resize.
  useLayoutEffect(() => {
    const node = nodeRef.current;
    if (node === null || adjustsFontSizeToFit !== true) {
      return;
    }
    const fit = (): void => {
      const descendants = [...node.querySelectorAll<HTMLElement>("*")];
      node.style.fontSize = "";
      for (const descendant of descendants) {
        descendant.style.fontSize = "";
      }
      // oxlint-disable-next-line unicorn/prefer-number-coercion -- the computed size is "44px", not a number
      const base = Number.parseFloat(getComputedStyle(node).fontSize);
      const sizes = new Map<HTMLElement, number>([
        [node, base],
        ...descendants.map((descendant): readonly [HTMLElement, number] => [
          descendant,
          // oxlint-disable-next-line unicorn/prefer-number-coercion -- computed font sizes are pixel strings
          Number.parseFloat(getComputedStyle(descendant).fontSize),
        ]),
      ]);
      const avail = node.clientWidth;
      if (base <= 0 || avail <= 0) {
        return;
      }
      // scrollWidth is integer-rounded and can hide a sub-pixel overflow; a range keeps the
      // fractional width. jsdom has no layout, where the zero-width range falls back to scrollWidth.
      const measureWidth = (): number => {
        const range = node.ownerDocument.createRange();
        range.selectNodeContents(node);
        const { width } = range.getBoundingClientRect();
        return width > 0 ? width : node.scrollWidth;
      };
      const natural = measureWidth();
      let scale = natural > avail ? Math.max(minimumFontScale ?? 0, avail / natural) : 1;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        for (const [element, size] of sizes) {
          element.style.fontSize = scale < 1 && size > 0 ? `${size * scale}px` : "";
        }
        const fittedWidth = measureWidth();
        if (
          fittedWidth === natural ||
          fittedWidth <= node.clientWidth ||
          scale <= (minimumFontScale ?? 0) ||
          node.clientWidth <= 0 ||
          attempt === 4
        ) {
          break;
        }
        scale = Math.max(minimumFontScale ?? 0, scale * (node.clientWidth / fittedWidth));
      }
    };
    fit();
    // Font loading changes the measured width without changing the observed box. Refit once the
    // initial font load settles; the promise is already resolved for the common cached-font path.
    const { fonts } = node.ownerDocument;
    let cancelled = false;
    if (fonts !== undefined) {
      void (async () => {
        await fonts.ready;
        if (!cancelled) {
          fit();
        }
      })();
    }
    const observer = ResizeObserver === undefined ? undefined : new ResizeObserver(fit);
    observer?.observe(node);
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  });

  const style: CSSProperties = {};
  if (numberOfLines === 1 && (ellipsizeMode === "clip" || adjustsFontSizeToFit === true)) {
    // -webkit-line-clamp always draws an ellipsis, so a clipped line uses the nowrap path — as
    // does the shrink-to-fit measurement, whose `scrollWidth` must stay the natural width.
    style.display = "block";
    style.whiteSpace = "nowrap";
    style.overflow = "hidden";
    style.textOverflow = ellipsizeMode === "clip" ? "clip" : "ellipsis";
  } else if (numberOfLines !== undefined) {
    style.display = "-webkit-box";
    // oxlint-disable-next-line typescript/no-deprecated -- required for -webkit-line-clamp
    style.WebkitBoxOrient = "vertical";
    style.WebkitLineClamp = numberOfLines;
    style.lineClamp = numberOfLines;
    style.overflow = "hidden";
  }
  if (selectable !== undefined) {
    style.userSelect = selectable ? "text" : "none";
    style.WebkitUserSelect = selectable ? "text" : "none";
  }
  const hasStyle = numberOfLines !== undefined || selectable !== undefined;
  const nested = useNestedText();
  const marksDescendants = !nested && canNestText(children);

  return (
    <Tag
      ref={(node) => {
        nodeRef.current = node;
      }}
      className={cn(nested ? undefined : "text-body", className)}
      role={Tag === "span" ? role : undefined}
      aria-live={role === "alert" ? "polite" : undefined}
      dir={dir}
      {...(onPress === undefined ? {} : { onClick: onPress })}
      style={hasStyle ? style : undefined}
      aria-label={accessibilityLabel}
      data-testid={testID}
    >
      {marksDescendants ? <TextAncestorContext value>{children}</TextAncestorContext> : children}
    </Tag>
  );
}

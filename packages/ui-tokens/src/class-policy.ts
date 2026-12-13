import { resolveThemeColors } from "./derive";
import { kebab, textColorCollisions } from "./emit/shared";
import type { Tokens } from "./schema";

/** Filename suffixes that fork a module per platform; each lists the platforms it feeds. */
const platformSuffixes = { web: ["web"], native: ["native", "ios", "android"] } as const;

const RADIUS_PREFIXES = ["", "t-", "b-", "s-", "e-", "ss-", "se-", "es-", "ee-"];

const EXACT_CLASSES = [
  "flex",
  "inline-block",
  "flex-row",
  "flex-row-reverse",
  "flex-col",
  "h-19",
  "size-15",
  "min-w-0",
  "self-start",
  "flex-1",
  "grow",
  "basis-0",
  "shrink",
  "h-15",
  "size-11",
  "shrink-0",
  "flex-wrap",
  "relative",
  "absolute",
  "inset-0",
  "border",
  "border-t",
  "border-b",
  "border-s",
  "border-e",
  "border-0",
  "border-2",
  "border-4",
  "border-hairline",
  "card-edge",
  "card-edge-open-t",
  "card-edge-open-b",
  "border-t-hairline",
  "border-x-hairline",
  "border-b-hairline",
  "h-hairline",
  "w-hairline",
  "rounded-s-full",
  "rounded-md",
  "rounded-lg",
  "rounded-xl",
  "rounded-block",
  "rounded-nested",
  "rounded-card",
  "rounded-ss-sm",
  "rounded-ss-lg",
  "rounded-ss-xl",
  "rounded-se-sm",
  "rounded-se-lg",
  "rounded-se-xl",
  "rounded-es-sm",
  "rounded-es-lg",
  "rounded-es-xl",
  "rounded-ee-sm",
  "rounded-ee-lg",
  "rounded-ee-xl",
  "rounded-t-card",
  "rounded-b-card",
  "rounded-t-xl",
  "rounded-b-xl",
  "rounded-full",
  "rounded-sm",
  "rounded-sheet",
  "overflow-hidden",
  "pointer-events-none",
  "text-start",
  "text-center",
  "text-end",
  "tabular-nums",
  "uppercase",
  "tracking-tight",
  "tracking-wide",
  "tracking-wider",
  "tracking-mask",
  "tracking-normal",
  "italic",
  "underline",
  "line-through",
  "font-normal",
  "font-medium",
  "font-semibold",
  "font-bold",
  "font-extrabold",
  "font-mono",
  "whitespace-pre-wrap",
  "break-all",
];

const FORBIDDEN_PATTERNS: ReadonlyArray<{ re: RegExp; reason: string }> = [
  {
    re: /^text-base(?:\/|$)/,
    reason: "text-base paints the page-background color; use text-body for the 15px size",
  },
  { re: /^grid(?:-|$)/, reason: "grid is not available cross-platform; use flex" },
  { re: /^space-[xy]-/, reason: "space-* is not available cross-platform; use gap-*" },
  { re: /^divide-/, reason: "divide-* is not available cross-platform; use border-*" },
  { re: /^(?:start|end)-/, reason: "start-*/end-* are deprecated; use inset-s-*/inset-e-*" },
  { re: /^float-/, reason: "float-* is not available cross-platform" },
  { re: /^(?:fixed|sticky)$/, reason: "fixed/sticky positioning is handled by the app shell" },
  {
    re: /-(?:screen|dvh|dvw|svh|svw|lvh|lvw|vh|vw)$/,
    reason: "viewport units are not allowed in shared files",
  },
  {
    re: /^-?(?:pl|pr|ml|mr)-/,
    reason: "use logical directions (ps/pe/ms/me) instead of pl/pr/ml/mr",
  },
  {
    re: /^rounded-(?:l|r|tl|tr|bl|br)(?:-|$)/,
    reason: "use logical rounded-s/e/ss/se/es/ee instead of physical corners",
  },
  { re: /^truncate$/, reason: "truncate is not allowed; use the Text primitive's numberOfLines" },
  {
    re: /^line-clamp-/,
    reason: "line-clamp-* is not allowed; use the Text primitive's numberOfLines",
  },
  {
    re: /^leading-/,
    reason: "leading-* is not allowed; line heights come from text-* size tokens",
  },
  { re: /^outline-/, reason: "outline-* is not in the shared class allowlist" },
  { re: /^ring(?:-|$)/, reason: "ring-* is not in the shared class allowlist" },
  { re: /^backdrop-/, reason: "backdrop-* is not available cross-platform" },
  { re: /^blur(?:-|$)/, reason: "blur-* is not available cross-platform" },
  { re: /^transition/, reason: "transition-* is not in the shared class allowlist" },
  { re: /^animate-/, reason: "animate-* is not in the shared class allowlist" },
  { re: /^cursor-/, reason: "cursor-* is web-only; keep it in .web files" },
  { re: /^select-/, reason: "select-* is web-only; keep it in .web files" },
  { re: /^(?:group|peer)(?:-|$)/, reason: "group-*/peer-* are not supported on native" },
];

/** The cross-platform class policy: what shared (non-platform) files may write in `className`. */
export type ClassPolicy = {
  readonly platformSuffixes: typeof platformSuffixes;
  readonly platformSuffixRe: RegExp;
  readonly semanticColorNames: ReadonlySet<string>;
  readonly builtinColorNames: ReadonlySet<string>;
  readonly colorUtilityPrefixes: ReadonlyArray<string>;
  readonly allowedVariants: ReadonlySet<string>;
  readonly dataVariantPattern: RegExp;
  readonly exactClasses: ReadonlySet<string>;
  readonly utilityPatterns: ReadonlyArray<RegExp>;
  readonly forbiddenPatterns: ReadonlyArray<{ readonly re: RegExp; readonly reason: string }>;
  readonly textSizes: ReadonlySet<string>;
  readonly textColorCollisions: ReadonlyArray<string>;
};

/** The class policy for `tokens` — core alone, or core plus a product extension. */
export function classPolicy(tokens: Tokens): ClassPolicy {
  const spacingNames = Object.keys(tokens.sizes).map(kebab);
  const spacingArg = String.raw`(?:\d+(?:\.\d+)?|px|full|auto|${spacingNames.join("|")})`;
  const fractionArg = String.raw`\d+\/\d+`;
  const extensionRadii = Object.keys(tokens.extension?.radii ?? {}).flatMap((name) =>
    RADIUS_PREFIXES.map((side) => `rounded-${side}${name}`),
  );
  return {
    platformSuffixes,
    platformSuffixRe: new RegExp(
      `\\.(${[...platformSuffixes.web, ...platformSuffixes.native].join("|")})\\.tsx?$`,
    ),
    semanticColorNames: new Set(Object.keys(resolveThemeColors(tokens, "light", "web")).map(kebab)),
    builtinColorNames: new Set(["transparent", "current"]),
    colorUtilityPrefixes: ["bg", "text", "border"],
    allowedVariants: new Set([
      "active",
      "disabled",
      "focus-visible",
      "web",
      "native",
      "ios",
      "android",
    ]),
    // Canonical Tailwind v4 data variants: presence shorthand `data-name:` or a value selector
    // `data-[name=value]`; the bracketed presence form `data-[name]` is deliberately excluded.
    dataVariantPattern: /^data-(?:[a-z][a-z0-9-]*|\[[a-z][a-z0-9-]*=[^\]]+\])$/,
    exactClasses: new Set([
      ...EXACT_CLASSES,
      ...Object.keys(tokens.shadows).map((name) => `shadow-${name}`),
      ...extensionRadii,
    ]),
    utilityPatterns: [
      /^items-(?:start|end|center|baseline|stretch)$/,
      /^justify-(?:start|end|center|between|around|evenly)$/,
      /^self-(?:auto|start|end|center|stretch|baseline)$/,
      new RegExp(`^-?gap(?:-[xy])?-${spacingArg}$`),
      new RegExp(`^-?inset(?:-[xyse])?-${spacingArg}$`),
      new RegExp(`^-?(?:top|bottom)-${spacingArg}$`),
      new RegExp(`^z-(?:${Object.keys(tokens.zIndex).map(kebab).join("|")})$`),
      new RegExp(`^(?:min-w|min-h|max-w|max-h|w|h|size)-(?:${spacingArg}|${fractionArg}|none)$`),
      new RegExp(`^aspect-(?:square|${Object.keys(tokens.aspect).join("|")}|${fractionArg})$`),
      new RegExp(`^-?[pm](?:[tbxyse])?-${spacingArg}$`),
      /^border-[tbse]-(?:0|2|4)$/,
      /^shrink-\d+$/,
      /^opacity-\d{1,3}$/,
      new RegExp(`^duration-(?:${Object.keys(tokens.motion.duration).join("|")})$`),
    ],
    forbiddenPatterns: FORBIDDEN_PATTERNS,
    textSizes: new Set([
      ...Object.keys(tokens.typography),
      ...Object.keys(tokens.nativeTypography),
    ]),
    textColorCollisions: textColorCollisions(tokens),
  };
}

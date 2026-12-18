export const iconNames = [
  "home",
  "explore",
  "notifications",
  "chat",
  "bookmarks",
  "articles",
  "wallet",
  "profile",
  "more",
  "menu",
  "drawer",
  "reply",
  "repost",
  "like",
  "share",
  "back",
  "close",
  "compose",
  "note",
  "quote",
  "plus",
  "media",
  "poll",
  "emoji",
  "keyboard",
  "settings",
  "verified",
  "link",
  "copy",
  "clipboard",
  "qr",
  "lock",
  "mute",
  "report",
  "delete",
  "backspace",
  "pin",
  "check",
  "clock",
  "display",
  "language",
  "globe",
  "info",
  "caret-down",
  "caret-right",
  "arrow-up",
  "arrow-down",
  "play",
  "pause",
  "speaker-high",
  "fullscreen",
  "offline",
  "eye-slash",
  "send",
  "swap",
  "scan",
  "theme",
  "key",
  "eye",
  "mention",
  "highlight",
  "warning",
  "options",
  "camera",
  "grip",
  "retry",
  "skip-previous",
  "skip-next",
  "music",
  "queue",
  "download",
] as const;

export type IconName = (typeof iconNames)[number];

/**
 * The only values `Icon`'s `size` accepts — visual contexts, not raw points. Each context fixes the
 * render size, the physical stroke width (stroked glyphs get `stroke × grid ÷ size` at render) and
 * the default color token; callers override the color only for state.
 */
export type IconSize =
  | "action"
  | "nav"
  | "header"
  | "row"
  | "display"
  | "video"
  | "inline"
  | "hero"
  | "glyph"
  | "badge";

export type AvatarSize =
  | "xs"
  | "sm"
  | "md"
  | "lg"
  | "xl"
  | "xxl"
  | "post"
  | "reply"
  | "child"
  | "stack"
  | "fill";

export const avatarSizeClasses: Record<AvatarSize, string> = {
  xs: "size-5",
  sm: "size-8",
  md: "size-10",
  lg: "size-12",
  xl: "size-33.5",
  xxl: "size-20",
  // The note card avatar: 46pt on native (measured ~47pt), 40px on web.
  post: "size-10 native:size-11.5",
  // Thread reply rows: 28pt top-level, 24pt children.
  reply: "size-7",
  child: "size-6",
  // The 16pt avatars stacked on the thread's "Show N more replies" row.
  stack: "size-4",
  // The Select-account grid's cell-wide circular avatar.
  fill: "aspect-square w-full",
};

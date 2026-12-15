import type { HttpUrl } from "../media/source";

/** Opens `href` outside the app (a new tab on web, the in-app browser on native). */
export type OpenExternalUrl = (href: HttpUrl) => void;

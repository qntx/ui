const SAFE_IMAGE_DATA_URI =
  /^data:image\/(?:png|webp|gif|jpeg|avif|svg\+xml);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_HTTP_URL = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;
const SAFE_RELATIVE_PATH = /^\/(?![/\\])[^\s]*$/;

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.codePointAt(i) ?? 0;
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Validates an emoji asset URL at the component boundary. Accepts `http:`/`https:`, same-origin
 * single-slash relative paths, and base64-encoded raster/SVG image data URIs. Rejects empty,
 * protocol-relative, control-character, and executable schemes (`vbscript:`, HTML data URIs, etc).
 */
export function safeEmojiUrl(input: string | undefined): string | undefined {
  if (typeof input !== "string") {
    return undefined;
  }
  const trimmed = input.trim();
  if (trimmed === "" || hasControlChar(trimmed)) {
    return undefined;
  }
  if (
    SAFE_HTTP_URL.test(trimmed) ||
    SAFE_RELATIVE_PATH.test(trimmed) ||
    SAFE_IMAGE_DATA_URI.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

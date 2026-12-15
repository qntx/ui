/**
 * Rewrites a bare `localhost` media URL to `hostname`, keeping scheme, port and path — the nip27
 * content lexer only treats hostnames containing a dot as media. Any other hostname (a dotted IP or
 * a real domain) passes through untouched, as does a non-absolute URI (e.g. a bundled asset path),
 * which carries no host to rewrite.
 */
export function mediaHost(url: string, hostname: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.hostname !== "localhost") {
    return parsed.href;
  }
  // `URL.hostname` is typed read-only by the React Native whatwg-url definitions — rebuild the
  // authority instead of assigning (fixture URLs never carry userinfo).
  const port = parsed.port === "" ? "" : `:${parsed.port}`;
  return `${parsed.protocol}//${hostname}${port}${parsed.pathname}${parsed.search}${parsed.hash}`;
}

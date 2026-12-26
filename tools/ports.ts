/**
 * Port allocation for the repository's dev servers and test runners. `QNTX_UI_PORT_BASE` (default 4950)
 * is the gallery port; the other servers derive from it so one variable moves the whole set out of
 * the way of a conflict.
 */

const parseBase = (): number => {
  const raw = process.env["QNTX_UI_PORT_BASE"];
  if (raw === undefined) {
    return 4950;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1024 || value > 65_500) {
    throw new Error(`QNTX_UI_PORT_BASE must be an integer port base, got ${JSON.stringify(raw)}`);
  }
  return value;
};

export const PORT_BASE = parseBase();
export const GALLERY_PORT = PORT_BASE;
export const CONSUMER_PREVIEW_PORT = PORT_BASE + 1;
export const VISUAL_RUN_SERVER_PORT = PORT_BASE + 2;
export const CONSUMER_RUN_SERVER_PORT = PORT_BASE + 3;
export const COMPARISON_PORT = PORT_BASE + 4;

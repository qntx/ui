import type { LogoData } from "../../generated/asset-logos.gen";

/**
 * Neutral stand-ins for third-party logos the package may not redistribute: a round coin and a
 * square network mark (which needs the smaller badge size).
 */
export const COIN_LOGO: LogoData = {
  viewBox: "0 0 32 32",
  nodes: [
    ["circle", { cx: "16", cy: "16", r: "16", fill: "#2E7D5B" }],
    ["circle", { cx: "16", cy: "16", r: "9", fill: "none", stroke: "#FFFFFF", strokeWidth: "3" }],
  ],
};

export const SQUARE_NETWORK_LOGO: LogoData = {
  viewBox: "0 0 32 32",
  nodes: [
    [
      "path",
      {
        fill: "#5B5F97",
        d: "M4 0h24a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4Z",
      },
    ],
  ],
  badgePx: 8,
};

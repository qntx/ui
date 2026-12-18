import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { COIN_LOGO, SQUARE_NETWORK_LOGO } from "../gallery/fixtures/logos";
import { assetLogos } from "../generated/asset-logos.gen";
import { AssetMark } from "./asset-mark";

describe("AssetMark (web)", () => {
  it("draws a trusted logo round and badges the network", () => {
    render(
      <AssetMark
        symbol="USDC"
        logo={COIN_LOGO}
        trust="trusted"
        network={{ logo: SQUARE_NETWORK_LOGO, name: "Base", testnet: false }}
        testID="mark"
      />,
    );
    const mark = screen.getByTestId("mark");
    expect(mark.querySelectorAll("svg")).toHaveLength(2);
    expect(mark.textContent).toBe("");
    expect(screen.getByTestId("mark-network").getAttribute("class")).toContain("border-card");
  });

  it("never draws a logo for unverified or spam assets", () => {
    render(<AssetMark symbol="usdc" logo={COIN_LOGO} trust="spam" testID="mark" />);
    const mark = screen.getByTestId("mark");
    expect(mark.textContent).toBe("US");
    expect(mark.querySelector(".rounded-md")).not.toBeNull();
    expect(screen.getByTestId("mark-spam").getAttribute("class")).toContain("bg-danger");
  });

  it("draws initials on a round shade disc for a trusted asset without a logo", () => {
    render(<AssetMark symbol="SOL" trust="trusted" testID="mark" />);
    expect(screen.getByTestId("mark").textContent).toBe("SO");
    expect(screen.getByTestId("mark").querySelector(".rounded-full")).not.toBeNull();
  });

  it("draws the small chip mark without a network badge", () => {
    render(
      <AssetMark
        symbol="USDC"
        logo={COIN_LOGO}
        trust="trusted"
        network={{ logo: SQUARE_NETWORK_LOGO, name: "Base", testnet: false }}
        size="sm"
        testID="mark"
      />,
    );
    expect(screen.getByTestId("mark").getAttribute("class")).toContain("size-6");
    expect(screen.queryByTestId("mark-network")).toBeNull();
  });

  it("rings a testnet badge in warning and draws the network initial without a mark", () => {
    render(
      <AssetMark
        symbol="ETH"
        logo={assetLogos.eth}
        trust="trusted"
        network={{ logo: undefined, name: "Sepolia", testnet: true }}
        testID="mark"
      />,
    );
    const badge = screen.getByTestId("mark-network");
    expect(badge.textContent).toBe("S");
    expect(badge.getAttribute("class")).toContain("border-warning");
  });
});

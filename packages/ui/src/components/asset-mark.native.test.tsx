import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";

import { COIN_LOGO, SQUARE_NETWORK_LOGO } from "../gallery/fixtures/logos";
import { assetLogos } from "../generated/asset-logos.gen";
import { AssetMark } from "./asset-mark";

jest.mock("uniwind", () => jest.requireActual("../../testing/uniwind"));

const hidden = { includeHiddenElements: true } as const;

describe("AssetMark (native)", () => {
  it("draws initials, not the logo, for a spam asset and adds the danger badge", async () => {
    await render(<AssetMark symbol="usdc" logo={COIN_LOGO} trust="spam" testID="mark" />);
    expect(screen.getByText("US", hidden)).not.toBeNull();
    expect(screen.getByTestId("mark-spam", hidden)).toHaveProp(
      "className",
      expect.stringContaining("bg-danger"),
    );
  });

  it("omits the network badge from the small chip mark", async () => {
    await render(
      <AssetMark
        symbol="USDC"
        logo={COIN_LOGO}
        trust="trusted"
        network={{ logo: SQUARE_NETWORK_LOGO, name: "Base", testnet: false }}
        size="sm"
        testID="mark"
      />,
    );
    expect(screen.queryByTestId("mark-network", hidden)).toBeNull();
  });

  it("rings a testnet network badge in warning", async () => {
    await render(
      <AssetMark
        symbol="ETH"
        logo={assetLogos.eth}
        trust="trusted"
        network={{ logo: undefined, name: "Sepolia", testnet: true }}
        testID="mark"
      />,
    );
    expect(screen.getByTestId("mark-network", hidden)).toHaveProp(
      "className",
      expect.stringContaining("border-warning"),
    );
    expect(screen.getByText("S", hidden)).not.toBeNull();
  });
});

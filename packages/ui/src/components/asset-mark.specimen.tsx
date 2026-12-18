import type { ReactElement, ReactNode } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { COIN_LOGO, SQUARE_NETWORK_LOGO } from "../gallery/fixtures/logos";
import { assetLogos } from "../generated/asset-logos.gen";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { AssetMark } from "./asset-mark";

function Cell({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <View className="w-20 items-center gap-1">
      {children}
      <Text className="text-muted text-center text-xs">{label}</Text>
    </View>
  );
}

const BASE = { logo: SQUARE_NETWORK_LOGO, name: "Base", testnet: false } as const;
const ETHEREUM = { logo: assetLogos.eth, name: "Ethereum", testnet: false } as const;
const ARBITRUM = { logo: undefined, name: "Arbitrum One", testnet: false } as const;
const SEPOLIA = { logo: undefined, name: "Sepolia", testnet: true } as const;

export const specimens = defineSpecimens({
  group: "content",
  component: "AssetMark",
  platforms: ["web", "ios", "android"],
  states: {
    Trusted: () => (
      <View className="flex-row flex-wrap gap-4">
        <Cell label="BTC">
          <AssetMark symbol="BTC" logo={assetLogos.btc} trust="trusted" />
        </Cell>
        <Cell label="ETH">
          <AssetMark symbol="ETH" logo={assetLogos.eth} trust="trusted" />
        </Cell>
        <Cell label="USDC">
          <AssetMark symbol="USDC" logo={COIN_LOGO} trust="trusted" />
        </Cell>
        <Cell label="SOL">
          <AssetMark symbol="SOL" trust="trusted" />
        </Cell>
        <Cell label="Loading">
          <AssetMark symbol="ETH" trust="trusted" loading />
        </Cell>
      </View>
    ),
    Small: () => (
      <View className="flex-row flex-wrap gap-4">
        <Cell label="USDC">
          <AssetMark symbol="USDC" logo={COIN_LOGO} trust="trusted" network={BASE} size="sm" />
        </Cell>
        <Cell label="Unverified">
          <AssetMark symbol="DROP" trust="unverified" network={ETHEREUM} size="sm" />
        </Cell>
      </View>
    ),
    Networks: () => (
      <View className="flex-row flex-wrap gap-4">
        <Cell label="USDC · Base">
          <AssetMark symbol="USDC" logo={COIN_LOGO} trust="trusted" network={BASE} />
        </Cell>
        <Cell label="ETH · Base">
          <AssetMark symbol="ETH" logo={assetLogos.eth} trust="trusted" network={BASE} />
        </Cell>
        <Cell label="USDC · Ethereum">
          <AssetMark symbol="USDC" logo={COIN_LOGO} trust="trusted" network={ETHEREUM} />
        </Cell>
        <Cell label="USDC · Arbitrum">
          <AssetMark symbol="USDC" logo={COIN_LOGO} trust="trusted" network={ARBITRUM} />
        </Cell>
        <Cell label="ETH · Sepolia">
          <AssetMark symbol="ETH" logo={assetLogos.eth} trust="trusted" network={SEPOLIA} />
        </Cell>
      </View>
    ),
    Untrusted: () => (
      <View className="flex-row flex-wrap gap-4">
        <Cell label="Unverified">
          <AssetMark symbol="DROP" logo={COIN_LOGO} trust="unverified" network={ETHEREUM} />
        </Cell>
        <Cell label="Spam">
          <AssetMark symbol="USDC" logo={COIN_LOGO} trust="spam" network={BASE} />
        </Cell>
        <Cell label="Long symbol">
          <AssetMark symbol="WSTETH-LONGNAME" trust="unverified" />
        </Cell>
        <Cell label="Non-Latin">
          <AssetMark symbol="猫币" trust="unverified" />
        </Cell>
      </View>
    ),
    OnSurface: () => (
      <View className="bg-surface flex-row flex-wrap gap-4 rounded-xl p-4">
        <Cell label="USDC · Base">
          <AssetMark symbol="USDC" logo={COIN_LOGO} trust="trusted" network={BASE} on="surface" />
        </Cell>
        <Cell label="Spam">
          <AssetMark symbol="FAKE" trust="spam" network={ETHEREUM} on="surface" />
        </Cell>
        <Cell label="Unverified">
          <AssetMark symbol="DR" trust="unverified" on="surface" />
        </Cell>
      </View>
    ),
  },
});

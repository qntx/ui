import { defineSpecimens } from "../gallery/define-specimens";
import { SQUARE_NETWORK_LOGO } from "../gallery/fixtures/logos";
import { assetLogos } from "../generated/asset-logos.gen";
import { View } from "../primitives/view";
import { NetworkMark } from "./asset-mark";

export const specimens = defineSpecimens({
  group: "content",
  component: "NetworkMark",
  platforms: ["web", "ios", "android"],
  states: {
    Logos: () => (
      <View className="flex-row gap-3">
        <NetworkMark logo={assetLogos.btc} name="Bitcoin" />
        <NetworkMark logo={assetLogos.eth} name="Ethereum" />
        <NetworkMark logo={SQUARE_NETWORK_LOGO} name="Base" />
      </View>
    ),
    Initial: () => <NetworkMark name="Solana" />,
  },
});

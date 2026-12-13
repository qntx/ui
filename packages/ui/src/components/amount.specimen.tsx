import { defineSpecimens } from "../gallery/define-specimens";
import { View } from "../primitives/view";
import { Amount } from "./amount";

export const specimens = defineSpecimens({
  group: "content",
  component: "Amount",
  platforms: ["web", "ios", "android"],
  states: {
    Sizes: () => {
      return (
        <View className="gap-4">
          <Amount value="2,100" unit="sats" size="hero" />
          <Amount value="21,000" unit="sats" size="display" />
          <Amount value="210,000" unit="sats" size="row" />
          <Amount value="2,100,000" unit="sats" size="inline" />
        </View>
      );
    },
    Signs: () => {
      return (
        <View className="gap-3">
          <Amount value="2,100" unit="sats" size="row" sign="in" />
          <Amount value="2,100" unit="sats" size="row" sign="out" />
          <Amount value="2,100" unit="sats" size="row" tone="muted" />
          <Amount value="+1.25%" size="row" tone="gain" />
          <Amount value="−3.40%" size="row" tone="loss" />
        </View>
      );
    },
    Units: () => {
      return (
        <View className="gap-3">
          <Amount value="1,804,350" unit="sats" size="row" />
          <Amount value="0.4218" unit="ETH" size="row" />
          <Amount value="5,743.99" unit="USDC" size="row" />
          <Amount value="0.4218" unit="WSTETH" size="row" />
          <Amount value="$5,743.99" size="row" />
          <Amount value="0.421812" unit="ETH" size="row" approximate />
        </View>
      );
    },
    FiatParts: () => {
      return (
        <View className="gap-4">
          <Amount value="5,743" prefix="$" fraction=".99" size="display" />
          <Amount value="1,284,703,261,234" prefix="$" fraction=".58" size="display" />
        </View>
      );
    },
    Hidden: () => {
      return (
        <View className="gap-4">
          <Amount value="2,100" unit="sats" size="hero" hidden />
          <Amount value="21,000" unit="sats" size="display" hidden />
          <Amount value="210,000" unit="sats" size="row" hidden />
          <Amount value="2,100,000" unit="sats" size="inline" hidden />
        </View>
      );
    },
    LargeNumbers: () => {
      return (
        <View className="gap-4">
          <Amount value="1,284,703,261.58" size="display" />
          <Amount value="5,743.99" size="display" />
          <Amount value="21,000,000,000" unit="sats" size="hero" />
          <View className="w-40">
            <Amount value="1,000,000,000.123456" unit="USDC" size="row" />
          </View>
        </View>
      );
    },
  },
});

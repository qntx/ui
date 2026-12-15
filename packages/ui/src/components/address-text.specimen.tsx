import { defineSpecimens } from "../gallery/define-specimens";
import { View } from "../primitives/view";
import { AddressText } from "./address-text";

const bitcoin = [
  "bc1q",
  "xy2k",
  "gdyg",
  "9rsz",
  "q4zu",
  "yc7t",
  "30hu",
  "d7x4",
  "w5my",
  "h0p4",
  "qg5u",
  "z3q",
];
const evm = ["0x71", "C765", "6EC7", "ab88", "b098", "defB", "751B", "7401", "B5f9", "5530"];
const solana = [
  "9WzD",
  "XwZb",
  "R3k1",
  "uL2",
  "eqz3",
  "H7cv",
  "d5vP",
  "xj9A",
  "k2mq",
  "pQ4t",
  "r8sN",
];
const tron = ["TQ6Z", "7Y5V", "B5e1", "Gm5s", "e3B9", "j2V2", "9s5C", "L2v5", "tR3b"];

export const specimens = defineSpecimens({
  group: "content",
  component: "AddressText",
  platforms: ["web", "ios", "android"],
  states: {
    Bitcoin: () => <AddressText groups={bitcoin} />,
    Evm: () => <AddressText groups={evm} />,
    Solana: () => <AddressText groups={solana} />,
    Tron: () => <AddressText groups={tron} />,
    Short: () => <AddressText groups={bitcoin} short />,
    LongWrap: () => (
      <View className="w-32">
        <AddressText groups={solana} />
      </View>
    ),
  },
});

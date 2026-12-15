import { useState } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { Text } from "../primitives/text";
import { View } from "../primitives/view";
import { NumericKeypad } from "./numeric-keypad";

export const specimens = defineSpecimens({
  group: "forms",
  component: "NumericKeypad",
  platforms: ["web", "ios", "android"],
  states: {
    Idle: () => {
      const [digits, setDigits] = useState("12");
      return (
        <View className="w-72 gap-3">
          <Text className="text-ink text-center text-2xl">{digits === "" ? "0" : digits}</Text>
          <NumericKeypad
            onKey={(key) => {
              setDigits((current) =>
                key === "backspace"
                  ? current.slice(0, -1)
                  : current === "0"
                    ? key
                    : `${current}${key}`,
              );
            }}
          />
        </View>
      );
    },
    Disabled: () => (
      <View className="w-72">
        <NumericKeypad disabled onKey={noop} />
      </View>
    ),
  },
});

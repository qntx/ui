import { useState } from "react";
import type { ReactElement } from "react";

import { defineSpecimens } from "../gallery/define-specimens";
import { ReorderList } from "./reorder-list";
import { Text } from "./text";
import { View } from "./view";

type Row = { key: string; label: string };

function useRows(initial: ReadonlyArray<Row>): {
  rows: ReadonlyArray<Row>;
  move: (from: number, to: number) => void;
} {
  const [rows, setRows] = useState(initial);
  const move = (from: number, to: number): void => {
    setRows((current) => {
      const next = [...current];
      const [item] = next.splice(from, 1);
      if (item === undefined) {
        return current;
      }
      next.splice(to, 0, item);
      return next;
    });
  };
  return { rows, move };
}

function list(initial: ReadonlyArray<Row>): () => ReactElement {
  return () => {
    const { rows, move } = useRows(initial);
    return (
      <View className="w-80">
        <ReorderList
          items={rows}
          keyOf={(item) => item.key}
          rowHeight={44}
          renderItem={(item) => (
            <View className="justify-center self-stretch">
              <Text className="text-ink text-body" numberOfLines={1}>
                {item.label}
              </Text>
            </View>
          )}
          handleLabel={(item) => `Reorder ${item.label}`}
          onMove={move}
          testID="reorder-list"
        />
      </View>
    );
  };
}

export const specimens = defineSpecimens({
  group: "content",
  component: "ReorderList",
  platforms: ["web", "ios", "android"],
  states: {
    Default: list([
      { key: "a", label: "nos.lol" },
      { key: "b", label: "relay.damus.io" },
      { key: "c", label: "Work relays" },
    ]),
    LongLabels: list([
      { key: "a", label: "a-very-long-relay-name-that-keeps-going.example.com" },
      { key: "b", label: "Friends and family and everyone else I keep up with" },
      { key: "c", label: "relay.damus.io" },
    ]),
    Single: list([{ key: "a", label: "nos.lol" }]),
  },
});

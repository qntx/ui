import { use, useState } from "react";

import { Button } from "../components/button";
import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { SheetMarker } from "../gallery/fixtures/sheet-marker";
import { List } from "./list";
import { ScopedTheme } from "./scoped-theme";
import { Sheet } from "./sheet";
import { Text } from "./text";
import { View } from "./view";

export const specimens = defineSpecimens({
  group: "overlays",
  component: "Sheet",
  platforms: ["web", "ios", "android"],
  drivers: {
    Default: [{ action: "click", target: "open-sheet", popup: "[role=dialog]" }],
    ScrollableList: [{ action: "open", target: "sheet-row", popup: "[role=dialog]" }],
    Scoped: [{ action: "open", target: "sheet-scoped-body", popup: "[role=dialog]" }],
  },
  states: {
    Default: () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button
            label="Open sheet"
            testID="open-sheet"
            variant="primary"
            size="lg"
            onPress={() => {
              setOpen(true);
            }}
          />
          {!open && use(SheetMarker)}
          <Sheet open={open} onOpenChange={setOpen} title="Sheet">
            {use(SheetMarker)}
            <Text testID="sheet-content" className="text-ink text-body">
              Sheet content
            </Text>
          </Sheet>
        </>
      );
    },
    Scoped: () => {
      return (
        // The Sheet portals its popup out of the container — a host view keeps a firstChild.
        <View>
          <ScopedTheme theme="dark">
            <Sheet
              open
              onOpenChange={noop}
              title="Scoped sheet"
              footer={<Button label="Footer action" variant="primary" onPress={noop} />}
            >
              {use(SheetMarker)}
              <Text testID="sheet-scoped-body" className="text-ink text-body">
                Scoped sheet body
              </Text>
            </Sheet>
          </ScopedTheme>
        </View>
      );
    },
    ScrollableList: () => {
      const rows = Array.from({ length: 500 }, (_, i) => `Row ${i + 1}`);
      return (
        // The Sheet portals its popup out of the container — a host view keeps a firstChild.
        <View>
          <Sheet open onOpenChange={noop} title="Sheet" snapPoints={[0.5, 1]} scrollable>
            {use(SheetMarker)}
            <List
              data={rows}
              keyExtractor={(row) => row}
              estimatedItemSize={60}
              renderItem={({ item }) => (
                <Text testID="sheet-row" className="text-ink text-body h-15">
                  {item}
                </Text>
              )}
            />
          </Sheet>
        </View>
      );
    },
  },
});

import type { ReactElement, ReactNode } from "react";
import { use } from "react";

import { useCn, useUiStrings } from "../provider/ui-hooks";
import { ActionSheetHeading } from "./action-sheet-heading";
import { Icon } from "./icon";
import type { MenuItem } from "./menu.types";
import { Pressable } from "./pressable";
import { RootThemeContext } from "./root-theme-context";
import { runAfterDismiss } from "./run-after-dismiss";
import { SafeArea } from "./safe-area";
import { ScopedTheme } from "./scoped-theme";
import { ScopedThemeContext } from "./scoped-theme-context";
import { Sheet } from "./sheet";
import { Text } from "./text";
import { View } from "./view";

type ActionSheetItem = MenuItem;

export type ActionSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Announced while hidden; mobile action sheets have no visible title. */
  title: string;
  items: ReadonlyArray<ActionSheetItem>;
  /**
   * `start` pairs labels with their leading icons (menu style); `center` centres every label like
   * an iOS confirmation sheet — use it for icon-less action lists such as delete confirmations.
   */
  align?: "start" | "center" | undefined;
  header?: ReactNode | undefined;
};

const BOTTOM_EDGE = ["bottom"] as const;

type SheetRow =
  | { kind: "divider"; key: string }
  | { kind: "heading"; item: MenuItem }
  | { kind: "item"; item: MenuItem };

/**
 * The sheet has no fly-outs or grouped chrome: a submenu flattens into a non-pressable heading row
 * (the parent's label, carrying its `testID`) directly above the children, which take the parent's
 * slot and inherit its section; a hairline marks each change of section.
 */
function flattenItems(items: ReadonlyArray<MenuItem>): SheetRow[] {
  const rows: SheetRow[] = [];
  let lastSection: string | undefined;
  const push = (list: ReadonlyArray<MenuItem>, inherited: string | undefined): void => {
    for (const item of list) {
      const section = item.section ?? inherited;
      if (rows.length > 0 && section !== lastSection) {
        rows.push({ kind: "divider", key: `divider-${rows.length}` });
      }
      lastSection = section;
      if (item.submenu === undefined) {
        rows.push({ kind: "item", item });
      } else {
        rows.push({ kind: "heading", item });
        push(item.submenu, section);
      }
    }
  };
  push(items, undefined);
  return rows;
}

export function ActionSheet({
  open,
  onOpenChange,
  title,
  items,
  align = "start",
  header,
}: ActionSheetProps): ReactElement {
  const cn = useCn();
  const strings = useUiStrings();
  const close = (): void => {
    onOpenChange(false);
  };
  // A sheet opened under a ScopedTheme (the profile cover chrome) presents outside that scope —
  // restore the app theme the scope recorded instead of inheriting the local one.
  const rootTheme = use(RootThemeContext);
  const rows = flattenItems(items);
  const centered = align === "center";
  // Icon-less rows keep the leading slot so every label starts at the same edge.
  const hasIcons =
    !centered && rows.some((row) => row.kind === "item" && row.item.icon !== undefined);
  const sheet = (
    <Sheet open={open} onOpenChange={onOpenChange} title={title} titleHidden>
      {header}
      {/* Rows bleed over the Sheet's px-4 so pressed/hover states and the
          Cancel separator span the full width. menu/group is the parent chain
          menuitem/menuitemradio require; flex-col keeps the row layout exact. */}
      <View role="menu" className="flex flex-col">
        <View role="group" className="flex flex-col">
          {rows.map((row) =>
            row.kind === "divider" ? (
              <View
                key={row.key}
                className="border-line native:border-t-hairline web:border-t -mx-4 my-1"
              />
            ) : row.kind === "heading" ? (
              <ActionSheetHeading
                key={row.item.key}
                label={row.item.label}
                testID={row.item.testID}
              />
            ) : (
              <Pressable
                feedback="row"
                key={row.item.key}
                className={cn(
                  "active:bg-pressed -mx-4 min-h-13 flex-row items-center gap-3 self-stretch px-4 py-3",
                  centered && "justify-center",
                )}
                role={row.item.selected === undefined ? "menuitem" : "menuitemradio"}
                disabled={row.item.disabled}
                checked={row.item.selected}
                testID={row.item.testID}
                onPress={() => {
                  close();
                  runAfterDismiss(row.item.onSelect);
                }}
              >
                {row.item.icon === undefined ? (
                  hasIcons ? (
                    <View className="w-5.5" aria-hidden />
                  ) : undefined
                ) : (
                  <Icon
                    name={row.item.icon}
                    size="row"
                    className={row.item.destructive === true ? "text-danger" : "text-ink"}
                  />
                )}
                {row.item.subtitle === undefined ? (
                  <Text
                    className={cn(
                      "min-w-0 flex-1 text-lg",
                      centered && "text-center",
                      row.item.destructive === true ? "text-danger" : "text-ink",
                    )}
                  >
                    {row.item.label}
                  </Text>
                ) : (
                  <View className="min-w-0 flex-1">
                    <Text
                      className={cn(
                        "text-lg",
                        centered && "text-center",
                        row.item.destructive === true ? "text-danger" : "text-ink",
                      )}
                    >
                      {row.item.label}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className={cn("text-muted text-xs", centered && "text-center")}
                    >
                      {row.item.subtitle}
                    </Text>
                  </View>
                )}
                {row.item.selected === true ? (
                  <Icon name="check" size="row" className="text-accent ms-auto" />
                ) : undefined}
              </Pressable>
            ),
          )}
        </View>
      </View>
      <Pressable
        feedback="row"
        className="border-line native:border-t-hairline web:border-t -mx-4 mt-2 min-h-13 items-center justify-center self-stretch"
        accessibilityLabel={strings.cancel}
        testID="action-sheet-cancel"
        onPress={close}
      >
        <Text className="text-ink text-lg font-semibold">{strings.cancel}</Text>
      </Pressable>
      <SafeArea edges={BOTTOM_EDGE} />
    </Sheet>
  );
  // Native sheet windows stay in the React tree and reapply the captured root pair below. Web
  // portal mount nodes never carry a theme scope: clear the local scope so this root-owned sheet's
  // ScopedThemePortal copies nothing and the document pair applies at any mount node.
  const rootOwnedSheet = <ScopedThemeContext value={undefined}>{sheet}</ScopedThemeContext>;
  return rootTheme === undefined ? (
    rootOwnedSheet
  ) : (
    <ScopedTheme theme={rootTheme.theme} brand={rootTheme.brand}>
      {rootOwnedSheet}
    </ScopedTheme>
  );
}

import { Menu as BaseMenu } from "@base-ui/react/menu";
import { useLayoutEffect, useRef, useState } from "react";
import type { ReactElement, Ref } from "react";

import { cn } from "../cn";
import { useUiStrings } from "../provider/ui-hooks";
import { Icon } from "./icon";
import type { MenuItemsProps } from "./menu-items.types";
import { SIZE_CLASSES } from "./menu-styles";
import type { MenuItem, MenuSize } from "./menu.types";

function itemClass(item: MenuItem | undefined, size: MenuSize): string {
  return cn(
    "data-highlighted:bg-hover flex cursor-pointer items-center outline-none data-disabled:cursor-default data-disabled:opacity-50",
    SIZE_CLASSES[size].item,
    item?.destructive === true ? "text-danger" : "text-ink",
  );
}

function ItemBody({ item }: { item: MenuItem }): ReactElement {
  return (
    <>
      {item.icon === undefined ? undefined : (
        <Icon
          name={item.icon}
          size="row"
          className={item.destructive === true ? "text-danger" : undefined}
        />
      )}
      {item.subtitle === undefined ? (
        item.label
      ) : (
        <span className="flex min-w-0 flex-col">
          {item.label}
          <span className="text-muted truncate text-xs">{item.subtitle}</span>
        </span>
      )}
      {item.selected === true ? (
        <Icon name="check" size="inline" className="text-ink ms-auto" />
      ) : undefined}
    </>
  );
}

function MenuEntry({
  item,
  size,
  onSubmenu,
  ref,
}: {
  item: MenuItem;
  size: MenuSize;
  onSubmenu: (item: MenuItem) => void;
  ref?: Ref<HTMLElement> | undefined;
}): ReactElement {
  if (item.submenu !== undefined) {
    // A submenu parent swaps the list to its children in place — the row stays in the menu
    // instead of opening a fly-out, so the click must not dismiss it.
    return (
      <BaseMenu.Item
        ref={ref}
        closeOnClick={false}
        data-testid={item.testID}
        className={itemClass(item, size)}
        onClick={() => {
          onSubmenu(item);
        }}
      >
        <ItemBody item={item} />
        <Icon name="caret-right" size="inline" mirrorInRtl className="text-muted ms-auto" />
      </BaseMenu.Item>
    );
  }
  return (
    <BaseMenu.Item
      ref={ref}
      disabled={item.disabled}
      data-testid={item.testID}
      // A `role` prop — even undefined — replaces the Item's own menuitem role, so
      // the radio semantics are spread in only for single-choice items.
      {...(item.selected === undefined
        ? {}
        : { role: "menuitemradio", "aria-checked": item.selected })}
      className={itemClass(item, size)}
      onClick={() => {
        item.onSelect?.();
      }}
    >
      <ItemBody item={item} />
    </BaseMenu.Item>
  );
}

/**
 * The web panel's rows — one flat list, no section separators. A submenu parent swaps the list for
 * its children behind a Back row; the page state lives in the list, so it dies with the popup's
 * unmount.
 */
export function MenuItems({ items, size = "md" }: MenuItemsProps): ReactElement {
  const strings = useUiStrings();
  const [page, setPage] = useState<MenuItem | undefined>(undefined);
  const firstRow = useRef<HTMLElement>(null);
  const focusedPage = useRef(page);
  // Only a page swap moves focus to the new list's first row — on mount the popup keeps
  // Base UI's own open-focus behaviour.
  useLayoutEffect(() => {
    if (focusedPage.current === page) {
      return;
    }
    focusedPage.current = page;
    firstRow.current?.focus();
  }, [page]);
  const list = page === undefined ? items : (page.submenu ?? []);
  return (
    <>
      {page === undefined ? undefined : (
        <BaseMenu.Item
          ref={firstRow}
          closeOnClick={false}
          data-testid="menu-back"
          className={itemClass(undefined, size)}
          onClick={() => {
            setPage(undefined);
          }}
        >
          <Icon name="back" size="row" mirrorInRtl />
          {strings.back}
        </BaseMenu.Item>
      )}
      {list.map((item, index) => (
        <MenuEntry
          key={item.key}
          item={item}
          size={size}
          ref={page === undefined && index === 0 ? firstRow : undefined}
          onSubmenu={setPage}
        />
      ))}
    </>
  );
}

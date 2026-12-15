import {
  Button as SwiftButton,
  Menu as SwiftMenu,
  Section as SwiftSection,
  Text as SwiftText,
  Toggle as SwiftToggle,
} from "@expo/ui/swift-ui";
import { accessibilityIdentifier } from "@expo/ui/swift-ui/modifiers";
import type { ReactElement, ReactNode } from "react";

import type { SwiftMenuItems } from "./menu-swift-items.types";
import type { MenuItem } from "./menu.types";
import { sfSymbolOf } from "./sf-symbols";

/**
 * Maps the shared `MenuItem` list onto SwiftUI menu elements for the iOS system menus (the context
 * menu and the pull-down menu). HIG: unavailable items are hidden, not dimmed. Submenus nest one
 * level as a SwiftUI `Menu` — in UIKit both menu kinds embed child items as a UIMenu. Module-local
 * to the iOS primitives; not part of the package API.
 */
export function swiftMenuItems(items: SwiftMenuItems): ReactNode {
  const visible = items.filter((item) => item.disabled !== true);
  const out: ReactElement[] = [];
  let section: { key: string | undefined; children: ReactElement[] } | undefined;
  const flush = (): void => {
    if (section === undefined) {
      return;
    }
    if (section.key === undefined) {
      out.push(...section.children);
    } else {
      out.push(<SwiftSection key={`section-${out.length}`}>{section.children}</SwiftSection>);
    }
    section = undefined;
  };
  for (const item of visible) {
    if (item.section !== section?.key) {
      flush();
    }
    section ??= { key: item.section, children: [] };
    section.children.push(swiftMenuElement(item));
  }
  flush();
  return out;
}

function swiftMenuElement(item: MenuItem): ReactElement {
  const idModifiers = item.testID === undefined ? [] : [accessibilityIdentifier(item.testID)];
  if (item.submenu !== undefined) {
    return (
      <SwiftMenu key={item.key} label={item.label} modifiers={idModifiers}>
        {swiftMenuItems(item.submenu)}
      </SwiftMenu>
    );
  }
  const role = item.destructive === true ? ("destructive" as const) : ("default" as const);
  const selectProp = item.onSelect === undefined ? {} : { onPress: item.onSelect };
  if (item.selected !== undefined) {
    return (
      <SwiftToggle
        key={item.key}
        isOn={item.selected}
        label={item.label}
        modifiers={idModifiers}
        {...(item.onSelect === undefined ? {} : { onIsOnChange: item.onSelect })}
      />
    );
  }
  if (item.subtitle !== undefined) {
    return (
      <SwiftButton key={item.key} role={role} modifiers={idModifiers} {...selectProp}>
        <SwiftText>{item.label}</SwiftText>
        <SwiftText>{item.subtitle}</SwiftText>
      </SwiftButton>
    );
  }
  const systemImage = item.icon === undefined ? undefined : sfSymbolOf(item.icon);
  return (
    <SwiftButton
      key={item.key}
      label={item.label}
      {...(systemImage === undefined ? {} : { systemImage })}
      role={role}
      modifiers={idModifiers}
      {...selectProp}
    />
  );
}

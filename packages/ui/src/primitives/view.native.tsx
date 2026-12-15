import type { ReactElement } from "react";
import { View as RNView } from "react-native";
import type { Role } from "react-native";

import type { ViewProps } from "./view.types";

const ARIA_ROLES: Record<string, Role | undefined> = {
  main: "main",
  nav: "navigation",
  header: "banner",
  heading: "heading",
  article: "article",
  section: "region",
  list: "list",
  listitem: "listitem",
  alert: "alert",
  button: "button",
  checkbox: "checkbox",
  link: "link",
  menuitem: "menuitem",
  switch: "switch",
  tab: "tab",
  tablist: "tablist",
  progressbar: "progressbar",
  radiogroup: "radiogroup",
};

export function View({
  children,
  className = "",
  role,
  testID,
  accessibilityLabel,
  accessibilityValue,
  onLayout,
  collapsable,
  pointerEvents,
  ...rest
}: ViewProps): ReactElement {
  const mappedRole = role === undefined ? undefined : ARIA_ROLES[role];
  const ariaHidden = rest["aria-hidden"];
  return (
    <RNView
      className={className}
      accessible={mappedRole !== undefined || accessibilityLabel !== undefined}
      accessibilityElementsHidden={ariaHidden === true}
      importantForAccessibility={ariaHidden === true ? "no-hide-descendants" : undefined}
      role={mappedRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={accessibilityValue}
      testID={testID}
      onLayout={onLayout}
      collapsable={collapsable}
      pointerEvents={pointerEvents}
    >
      {children}
    </RNView>
  );
}

// jest stub for @expo/ui/swift-ui: the real controls are native Expo UI views with no renderer
// under jest, so they map to plain RN elements that tests can query and press. Item rows expose
// their label-derived testID (or the forwarded `testID`) and their role/symbol via
// `accessibilityValue` so tests can assert the SwiftUI mapping without native views.
import { createContext, useContext, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { Pressable, Text as RNText, View } from "react-native";

type ItemProps = {
  children?: ReactNode;
  label?: ReactNode;
  testID?: string;
  role?: string;
  systemImage?: string;
  isOn?: boolean;
  modifiers?: ReadonlyArray<unknown>;
  onPress?: () => void;
  onIsOnChange?: (value: boolean) => void;
};

const labelText = (label: ReactNode): string => (typeof label === "string" ? label : "item");

export function Host(props: { children?: ReactNode; testID?: string }): ReactElement {
  return <View testID="swift-host" {...props} />;
}

export function RNHostView({ children }: { children?: ReactNode }): ReactElement {
  return <View testID="rn-host-view">{children}</View>;
}

const modifierId = (modifiers: ReadonlyArray<unknown> | undefined): string | undefined => {
  for (const m of modifiers ?? []) {
    if (typeof m !== "object" || m === null || !("accessibilityIdentifier" in m)) {
      continue;
    }
    const id = m.accessibilityIdentifier;
    if (typeof id === "string") {
      return id;
    }
  }
  return undefined;
};

const modifierLabel = (modifiers: ReadonlyArray<unknown> | undefined): string | undefined => {
  for (const m of modifiers ?? []) {
    if (
      typeof m === "object" &&
      m !== null &&
      "accessibilityLabel" in m &&
      typeof m.accessibilityLabel === "string"
    ) {
      return m.accessibilityLabel;
    }
  }
  return undefined;
};

const modifierDisabled = (modifiers: ReadonlyArray<unknown> | undefined): boolean =>
  (modifiers ?? []).some(
    (m) => typeof m === "object" && m !== null && "disabled" in m && m["disabled"] === true,
  );

export function Button({
  label,
  children,
  onPress,
  testID,
  role,
  systemImage,
  modifiers,
}: ItemProps): ReactElement {
  const closeAll = useContext(MenuCloseContext);
  const insideMenu = useContext(InsideMenuContext);
  const disabled = modifierDisabled(modifiers);
  return (
    <Pressable
      accessibilityRole={insideMenu ? "menuitem" : "button"}
      accessibilityLabel={
        modifierLabel(modifiers) ?? (typeof label === "string" ? label : undefined)
      }
      accessibilityState={{ disabled }}
      accessibilityValue={{ text: `role:${role ?? "default"} symbol:${systemImage ?? ""}` }}
      disabled={disabled}
      testID={testID ?? modifierId(modifiers) ?? `ios-item-${labelText(label)}`}
      onPress={() => {
        onPress?.();
        closeAll();
      }}
    >
      {children ?? (typeof label === "string" ? <RNText>{label}</RNText> : label)}
    </Pressable>
  );
}

const hasContentShape = (modifiers: ReadonlyArray<unknown> | undefined): boolean =>
  (modifiers ?? []).some((m) => typeof m === "object" && m !== null && "contentShape" in m);

export function HStack({
  children,
  modifiers,
}: {
  children?: ReactNode;
  modifiers?: ReadonlyArray<unknown>;
}): ReactElement {
  return (
    <View
      accessibilityValue={{ text: `cs:${hasContentShape(modifiers) ? 1 : 0}` }}
      testID="swift-hstack"
    >
      {children}
    </View>
  );
}

export function Text({ children }: { children?: ReactNode }): ReactElement {
  return <RNText>{children}</RNText>;
}

export function Rectangle({
  children,
  modifiers,
  testID,
}: {
  children?: ReactNode;
  modifiers?: ReadonlyArray<unknown>;
  testID?: string;
}): ReactElement {
  return (
    <View
      accessibilityValue={{ text: `mods:${(modifiers ?? []).length}` }}
      testID={testID ?? "swift-rectangle"}
    >
      {children}
    </View>
  );
}

export function Image({ systemName }: { systemName?: string }): ReactElement {
  return <View accessibilityValue={{ text: `symbol:${systemName ?? ""}` }} testID="swift-image" />;
}

export function Spacer({ modifiers }: { modifiers?: ReadonlyArray<unknown> }): ReactElement {
  return (
    <View
      accessibilityValue={{
        text: `mods:${(modifiers ?? []).length} cs:${hasContentShape(modifiers) ? 1 : 0}`,
      }}
      testID="swift-spacer"
    />
  );
}

type SwiftSliderProps = {
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  testID?: string;
  modifiers?: ReadonlyArray<Record<string, unknown>>;
  onValueChange?: (value: number) => void;
  onEditingChanged?: (editing: boolean) => void;
};

// The label travels through the accessibilityLabel modifier the way the real component applies it.
export function Slider(props: SwiftSliderProps): ReactElement {
  const { modifiers, ...rest } = props;
  const label = modifiers?.find((modifier) => typeof modifier["accessibilityLabel"] === "string")?.[
    "accessibilityLabel"
  ];
  return (
    <View
      {...rest}
      testID={props.testID ?? "ios-slider"}
      accessibilityRole="adjustable"
      accessibilityLabel={typeof label === "string" ? label : undefined}
      accessibilityValue={{ min: props.min, max: props.max, now: props.value }}
      accessibilityState={{ disabled: modifiers?.some((m) => m["disabled"] === true) }}
    />
  );
}

type SwiftDatePickerProps = {
  title?: string;
  selection?: Date;
  range?: { start?: Date; end?: Date };
  displayedComponents?: ReadonlyArray<string>;
  onDateChange?: (date: Date) => void;
  modifiers?: ReadonlyArray<Record<string, unknown>>;
  testID?: string;
};

// Pressing steps the selection one hour ahead so tests can observe onDateChange.
export function DatePicker(props: SwiftDatePickerProps): ReactElement {
  const { modifiers, selection, range, displayedComponents, onDateChange, title } = props;
  const label = modifiers?.find((modifier) => typeof modifier["accessibilityLabel"] === "string")?.[
    "accessibilityLabel"
  ];
  return (
    <Pressable
      testID={modifierId(modifiers) ?? "ios-date-picker"}
      accessibilityLabel={typeof label === "string" ? label : title}
      accessibilityValue={{
        text: `components:${(displayedComponents ?? []).join("+")} min:${range?.start?.toISOString() ?? "-"}`,
      }}
      onPress={() => {
        onDateChange?.(new Date((selection?.getTime() ?? 0) + 3_600_000));
      }}
    >
      <RNText>{title ?? "DatePicker"}</RNText>
    </Pressable>
  );
}

export function Section({ children }: { children?: ReactNode }): ReactElement {
  return <View testID="swift-section">{children}</View>;
}

export function Toggle({ label, isOn, onIsOnChange }: ItemProps): ReactElement {
  const closeAll = useContext(MenuCloseContext);
  const insideMenu = useContext(InsideMenuContext);
  return (
    <Pressable
      accessibilityRole={insideMenu ? "menuitem" : "button"}
      accessibilityValue={{ text: `toggle:${isOn === true ? "on" : "off"}` }}
      testID={`ios-item-${labelText(label)}`}
      onPress={() => {
        onIsOnChange?.(!(isOn === true));
        closeAll();
      }}
    >
      {typeof label === "string" ? <RNText>{label}</RNText> : label}
    </Pressable>
  );
}

type MenuState = {
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
};

const MenuStateContext = createContext<MenuState>({ open: false, setOpen: () => undefined });

/** The root menu's close — nested submenus share it so picking any item dismisses the whole menu. */
const MenuCloseContext = createContext<() => void>(() => undefined);

/** True while rendering menu items, so item rows differ from standalone swift buttons. */
const InsideMenuContext = createContext(false);

function MenuItems({ children }: { children?: ReactNode }): ReactNode {
  const { open } = useContext(MenuStateContext);
  if (!open) {
    return null;
  }
  return (
    <InsideMenuContext.Provider value>
      <View testID="swift-menu-items">{children}</View>
    </InsideMenuContext.Provider>
  );
}

function MenuTrigger({ children }: { children?: ReactNode }): ReactElement {
  const { setOpen } = useContext(MenuStateContext);
  return (
    <Pressable
      onLongPress={() => {
        setOpen(true);
      }}
    >
      {children}
    </Pressable>
  );
}

function MenuPreview({ children }: { children?: ReactNode }): ReactElement {
  return <View>{children}</View>;
}

function MenuBackdrop(): ReactNode {
  const { open } = useContext(MenuStateContext);
  const closeAll = useContext(MenuCloseContext);
  if (!open) {
    return null;
  }
  return (
    <Pressable
      testID="swift-menu-backdrop"
      onPress={() => {
        closeAll();
      }}
    />
  );
}

export function ContextMenu({ children }: { children?: ReactNode }): ReactElement {
  const parentClose = useContext(MenuCloseContext);
  const [open, setOpen] = useState(false);
  const closeAll = (): void => {
    setOpen(false);
    parentClose();
  };
  return (
    <MenuCloseContext.Provider value={closeAll}>
      <MenuStateContext.Provider value={{ open, setOpen }}>
        <View testID="swift-context-menu">
          <MenuBackdrop />
          {children}
        </View>
      </MenuStateContext.Provider>
    </MenuCloseContext.Provider>
  );
}
ContextMenu.Trigger = MenuTrigger;
ContextMenu.Items = MenuItems;
ContextMenu.Preview = MenuPreview;

export function Menu({ label, children, modifiers }: ItemProps): ReactElement {
  const parentClose = useContext(MenuCloseContext);
  const [open, setOpen] = useState(false);
  const closeAll = (): void => {
    setOpen(false);
    parentClose();
  };
  return (
    <MenuCloseContext.Provider value={closeAll}>
      <MenuStateContext.Provider value={{ open, setOpen }}>
        <View testID="swift-menu">
          <Pressable
            accessibilityLabel={modifierLabel(modifiers)}
            testID={modifierId(modifiers) ?? "swift-menu-trigger"}
            onPress={() => {
              setOpen(true);
            }}
          >
            <View testID="swift-menu-label">
              {typeof label === "string" ? <RNText>{label}</RNText> : label}
            </View>
          </Pressable>
          <MenuBackdrop />
          {open ? (
            <InsideMenuContext.Provider value>
              <View testID="swift-menu-items">{children}</View>
            </InsideMenuContext.Provider>
          ) : undefined}
        </View>
      </MenuStateContext.Provider>
    </MenuCloseContext.Provider>
  );
}

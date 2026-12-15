/**
 * Platform-neutral shapes for host objects that appear in the shared component contract. They keep
 * web declarations free of React Native package imports while matching the runtime objects native
 * implementations pass through them.
 */
/* oxlint-disable typescript/no-restricted-types -- portable host contracts must name null and opaque object shapes */
export type NativeColorValue = symbol & {
  __NativeColorValue__: string;
};

export type ColorValue = string | number | NativeColorValue | null;

export type NativeTouchEvent = Readonly<{
  changedTouches: ReadonlyArray<NativeTouchEvent>;
  force?: number | undefined;
  identifier: number;
  locationX: number;
  locationY: number;
  pageX: number;
  pageY: number;
  target: number | undefined;
  timestamp: number;
  touches: ReadonlyArray<NativeTouchEvent>;
}>;

export type GestureResponderEvent = Readonly<{
  bubbles: boolean | undefined;
  cancelable: boolean | undefined;
  currentTarget: number | object;
  defaultPrevented: boolean | undefined;
  eventPhase: number | undefined;
  preventDefault: () => void;
  isDefaultPrevented: () => boolean;
  stopPropagation: () => void;
  isPropagationStopped: () => boolean;
  isTrusted: boolean | undefined;
  nativeEvent: NativeTouchEvent;
  persist: () => void;
  target: number | object | undefined;
  timeStamp: number;
  type: string | undefined;
}>;

export type ViewInstance = {
  focus: () => void;
  blur: () => void;
};

export type SharedValue<Value = unknown> = {
  value: Value;
  get: () => Value;
  set: (value: Value | ((value: Value) => Value)) => void;
  addListener: (listenerID: number, listener: (value: Value) => void) => void;
  removeListener: (listenerID: number) => void;
  modify: (modifier?: (value: Value) => Value, forceUpdate?: boolean) => void;
};

/** Native gesture objects are opaque outside the gesture-handler runtime. */
export type NativeGesture = object;
export type PanGesture = object;

/** Native-only style input; web implementations ignore it. */
export type NativeStyle = Readonly<Record<string, unknown>> | ReadonlyArray<NativeStyle> | false;

/** Ref object whose current value is a native host view or a library scrollable handle. */
export type HostRef<T extends object = object> = {
  current: T | null;
};

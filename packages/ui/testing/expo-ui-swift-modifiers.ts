// jest stub for @expo/ui/swift-ui/modifiers: modifiers only reach the native side, so each one
// returns its arguments wrapped in a named tag.
type Modifier = Record<string, unknown>;

export const accessibilityIdentifier = (value: string): Modifier => ({
  accessibilityIdentifier: value,
});
export const accessibilityLabel = (value: string): Modifier => ({ accessibilityLabel: value });
export const accessibilityHint = (value: string): Modifier => ({ accessibilityHint: value });
export const buttonBorderShape = (...args: unknown[]): Modifier => ({ buttonBorderShape: args });
export const buttonStyle = (...args: unknown[]): Modifier => ({ buttonStyle: args });
export const controlSize = (...args: unknown[]): Modifier => ({ controlSize: args });
export const containerRelativeFrame = (value?: unknown): Modifier => ({
  containerRelativeFrame: value,
});
export const contentShape = (...args: unknown[]): Modifier => ({ contentShape: args });
export const shapes = {
  circle: (): unknown => ({ shape: "circle" }),
  capsule: (): unknown => ({ shape: "capsule" }),
  rectangle: (): unknown => ({ shape: "rectangle" }),
  roundedRectangle: (...args: unknown[]): unknown => ({ shape: "roundedRectangle", args }),
};
export const disabled = (value = true): Modifier => ({ disabled: value });
export const foregroundStyle = (...args: unknown[]): Modifier => ({ foregroundStyle: args });
export const frame = (value?: unknown): Modifier => ({ frame: value });
export const glassEffect = (...args: unknown[]): Modifier => ({ glassEffect: args });
export const imageScale = (...args: unknown[]): Modifier => ({ imageScale: args });
export const font = (value?: unknown): Modifier => ({ font: value });
export const padding = (value?: unknown): Modifier => ({ padding: value });

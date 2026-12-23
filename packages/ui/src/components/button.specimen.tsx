import { defineSpecimens } from "../gallery/define-specimens";
import { noop } from "../gallery/fixtures/noop";
import { View } from "../primitives/view";
import { Button } from "./button";

export const specimens = defineSpecimens({
  group: "actions",
  component: "Button",
  platforms: ["web", "ios", "android"],
  drivers: {
    Variants: [
      { action: "hover", target: "button-primary" },
      { action: "press", target: "button-primary" },
      { action: "focus", target: "button-primary" },
    ],
  },
  states: {
    Variants: () => {
      return (
        <View className="flex-row flex-wrap items-center gap-3">
          <Button label="Primary" testID="button-primary" onPress={noop} />
          <Button label="Outline" variant="outline" onPress={noop} />
          <Button label="Ghost" variant="ghost" onPress={noop} />
          <Button label="Danger" variant="danger" onPress={noop} />
        </View>
      );
    },
    Sizes: () => {
      return (
        <View className="flex-row flex-wrap items-center gap-3">
          <Button label="Small" size="sm" variant="outline" onPress={noop} />
          <Button label="Medium" variant="outline" onPress={noop} />
          <Button label="Large" size="lg" variant="outline" onPress={noop} />
          <Button label="Extra large" size="xl" variant="outline" onPress={noop} />
        </View>
      );
    },
    Disabled: () => {
      return <Button label="Disabled" disabled testID="button-disabled" onPress={noop} />;
    },
    Loading: () => {
      return (
        <Button label="Loading" loading variant="primary" testID="button-loading" onPress={noop} />
      );
    },
    WithIcon: () => {
      return <Button label="With icon" icon="compose" variant="primary" onPress={noop} />;
    },
    FullWidth: () => {
      return <Button label="Full width" fullWidth variant="primary" onPress={noop} />;
    },
    Wrapping: () => {
      const en = "Continue with the wallet on this device";
      const zh = "使用此设备上的钱包继续登录";
      return (
        <View className="flex-row flex-wrap items-start gap-4">
          <View className="w-44 gap-3">
            <Button label={en} size="sm" variant="primary" onPress={noop} />
            <Button label={zh} size="sm" variant="outline" onPress={noop} />
          </View>
          <View className="w-44 gap-3">
            <Button label={en} variant="outline" onPress={noop} />
            <Button label={zh} variant="primary" onPress={noop} />
          </View>
          <View className="w-44 gap-3">
            <Button label={en} size="lg" variant="primary" onPress={noop} />
            <Button label={zh} size="lg" variant="outline" onPress={noop} />
          </View>
          <View className="w-44 gap-3">
            <Button label={en} size="xl" variant="outline" onPress={noop} />
            <Button label={zh} size="xl" variant="primary" onPress={noop} />
          </View>
          <View className="w-44 gap-3">
            <Button label={en} size="2xl" icon="compose" variant="primary" onPress={noop} />
            <Button label={zh} size="2xl" icon="compose" variant="outline" onPress={noop} />
          </View>
        </View>
      );
    },
  },
});

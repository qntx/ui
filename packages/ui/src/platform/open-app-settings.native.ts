import { Linking } from "react-native";

import type { OpenAppSettings } from "./open-app-settings.types";

export const openAppSettings: OpenAppSettings = () => {
  void Linking.openSettings();
};

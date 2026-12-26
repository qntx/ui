import { defineSpecimens } from "../gallery/define-specimens";
import { QrCode } from "./qr-code";

export const specimens = defineSpecimens({
  group: "content",
  component: "QrCode",
  platforms: ["web", "ios", "android"],
  states: {
    Default: () => {
      return (
        <QrCode
          value="npub1example0gallerydemoqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq"
          size={128}
          accessibilityLabel="Profile QR code"
        />
      );
    },
  },
});

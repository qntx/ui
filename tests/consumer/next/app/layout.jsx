import "./globals.css";
import { ConsumerThemeSync } from "./theme-sync-client";

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <ConsumerThemeSync />
        {children}
      </body>
    </html>
  );
}

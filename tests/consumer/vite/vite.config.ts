import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  preview: {
    port: Number(process.env["QNTX_UI_PORT_BASE"] ?? 4950) + 1,
    strictPort: true,
  },
});

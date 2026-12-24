import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  base: mode === "button" ? "/button/" : "/",
  build:
    mode === "button"
      ? {
          outDir: "dist/button",

          rolldownOptions: { input: "button.html" },
        }
      : {},
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "button-isolation",
      generateBundle() {
        if (mode !== "button") return;
        const modules = [...this.getModuleIds()]
          .filter((id) => id.includes("/@qntx/ui/dist/"))
          .map((id) => id.split("/@qntx/ui/dist/")[1]);
        this.emitFile({ type: "asset", fileName: "modules.txt", source: modules.join("\n") });
      },
    },
  ],
  preview: {
    port: Number(process.env["QNTX_UI_PORT_BASE"] ?? 4950) + 1,
    strictPort: true,
  },
}));

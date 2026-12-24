import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const entry = /^entry-([a-z][a-z0-9-]*)$/.exec(mode)?.[1];
  return {
    base: entry ? `/${entry}/` : "/",
    build: entry
      ? {
          outDir: `dist/${entry}`,
          rolldownOptions: { input: `${entry}.html` },
        }
      : {},
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "entry-isolation",
        generateBundle() {
          if (!entry) return;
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
  };
});

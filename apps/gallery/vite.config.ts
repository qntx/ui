import { join } from "node:path";

import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";
import type { UserConfig } from "vite-plus";

import { GALLERY_PORT } from "../../tools/ports.ts";

const ROOT = import.meta.dirname;
const UI_SRC = join(ROOT, "..", "..", "packages", "ui", "src");

const config: UserConfig = defineConfig({
  run: {
    tasks: {
      build: {
        command: "vp build",
        dependsOn: [{ task: "build", from: "dependencies" }],
      },
    },
  },
  plugins: [
    react(),
    babel({
      presets: [
        reactCompilerPreset({
          target: "19",
          environment: { enableResetCacheOnSourceFileChanges: false },
        }),
      ],
    }),
    tailwindcss(),
  ],
  resolve: {
    extensions: [".web.tsx", ".web.ts", ".tsx", ".ts", ".mts", ".mjs", ".jsx", ".js", ".json"],
    alias: [
      { find: /^@qntx\/ui\/gallery$/, replacement: join(UI_SRC, "gallery", "index.ts") },
      { find: /^@qntx\/ui\/emoji$/, replacement: join(UI_SRC, "emoji", "index.ts") },
      { find: /^@qntx\/ui\/emoji-picker$/, replacement: join(UI_SRC, "emoji", "picker.ts") },
      { find: /^@qntx\/ui$/, replacement: join(UI_SRC, "index.ts") },
    ],
  },
  server: { port: GALLERY_PORT, strictPort: true },
  preview: { port: GALLERY_PORT, strictPort: true },
});

export default config;

import { join } from "node:path";

import { mergeConfig } from "vite";

import gallery from "../../../apps/gallery/vite.config.ts";

// Use the same React instance, compiler and web entry as the gallery.
const modules = join(import.meta.dirname, "../../../apps/gallery/node_modules");
export default mergeConfig(gallery, {
  resolve: { alias: { react: join(modules, "react"), "react-dom": join(modules, "react-dom") } },
});

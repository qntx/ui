import babel from "@rolldown/plugin-babel";
import { reactCompilerPreset } from "@vitejs/plugin-react";

// Unit tests transform sources through the same React Compiler pipeline the web bundler applies —
// a test must never see behaviour an uncompiled build would produce.
export async function testBabel(): ReturnType<typeof babel> {
  return babel({ presets: [reactCompilerPreset()] });
}

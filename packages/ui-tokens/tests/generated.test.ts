import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { OUTPUTS } from "../scripts/gen";

describe("generated outputs", () => {
  it.each(OUTPUTS.map(([name, emit]) => ({ name, emit })))(
    "generated/$name matches the core tokens",
    ({ name, emit }) => {
      const committed = readFileSync(join(import.meta.dirname, "..", "generated", name), "utf8");
      expect(committed).toBe(emit());
    },
  );
});

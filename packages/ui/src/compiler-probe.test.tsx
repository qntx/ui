import { useState } from "react";
import { describe, expect, it } from "vite-plus/test";

function Probe() {
  const [n] = useState(0);
  return <div>{n}</div>;
}

describe("compiler probe", () => {
  it("runs unit tests through the React Compiler", () => {
    // A component defined here is transformed by this runner's pipeline — its compiled
    // source must contain the compiler's memo-cache slot accesses.
    expect(Probe.toString()).toMatch(/\$\[\d+\]/);
  });
});

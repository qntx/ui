import { describe, expect, it } from "vite-plus/test";

import { pickAnchor } from "./list-anchor";

describe("pickAnchor", () => {
  it("returns undefined when no rows are rendered", () => {
    expect(pickAnchor([])).toBeUndefined();
  });

  it("skips rows scrolled fully above the viewport", () => {
    const anchor = pickAnchor([
      { key: "gone", top: -400, bottom: -10 },
      { key: "edge", top: -50, bottom: 20 },
      { key: "below", top: 20, bottom: 300 },
    ]);
    expect(anchor).toStrictEqual({ key: "edge", offset: -50 });
  });

  it("anchors the first fully visible row when nothing is cut off", () => {
    const anchor = pickAnchor([
      { key: "first", top: 0, bottom: 120 },
      { key: "second", top: 120, bottom: 300 },
    ]);
    expect(anchor).toStrictEqual({ key: "first", offset: 0 });
  });

  it("skips missing rows (unmounted gaps in the buffered range)", () => {
    const anchor = pickAnchor([
      undefined,
      { key: "gone", top: -300, bottom: -5 },
      undefined,
      { key: "hit", top: -20, bottom: 80 },
    ]);
    expect(anchor).toStrictEqual({ key: "hit", offset: -20 });
  });

  it("returns undefined when every row sits above the viewport", () => {
    expect(pickAnchor([{ key: "gone", top: -200, bottom: -1 }])).toBeUndefined();
  });
});

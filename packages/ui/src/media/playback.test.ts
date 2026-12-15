import { describe, expect, it, vi } from "vite-plus/test";

import { createPlayback } from "./playback";

function makeTarget() {
  return { play: vi.fn<() => void>(), pause: vi.fn<() => void>() };
}

describe("createPlayback", () => {
  it("plays the offered candidate with the smallest rank", () => {
    const p = createPlayback();
    const a = makeTarget();
    const b = makeTarget();
    const c = makeTarget();
    p.offer(b, 2);
    p.offer(a, 1);
    p.offer(c, 3);
    // b played when it was the only candidate; offering a lower rank hands playback to a.
    expect(a.play).toHaveBeenCalledTimes(1);
    expect(b.play).toHaveBeenCalledTimes(1);
    expect(b.pause).toHaveBeenCalledTimes(1);
    expect(c.play).not.toHaveBeenCalled();
  });

  it("breaks rank ties by earliest offer", () => {
    const p = createPlayback();
    const a = makeTarget();
    const b = makeTarget();
    p.offer(b, 0);
    p.offer(a, 0);
    expect(b.play).toHaveBeenCalledTimes(1);
    expect(a.play).not.toHaveBeenCalled();
  });

  it("re-offering updates the rank and re-arbitrates", () => {
    const p = createPlayback();
    const a = makeTarget();
    const b = makeTarget();
    p.offer(a, 1);
    p.offer(b, 2);
    expect(a.play).toHaveBeenCalledTimes(1);
    p.offer(b, 0);
    expect(a.pause).toHaveBeenCalledTimes(1);
    expect(b.play).toHaveBeenCalledTimes(1);
  });

  it("claim pauses the autoplaying target and suspends autoplay until release", () => {
    const p = createPlayback();
    const a = makeTarget();
    const b = makeTarget();
    p.offer(a, 1);
    p.offer(b, 2);
    expect(a.play).toHaveBeenCalledTimes(1);

    p.claim(b);
    expect(a.pause).toHaveBeenCalledTimes(1);
    // While claimed, offers do not trigger autoplay.
    p.offer(a, 0);
    expect(a.play).toHaveBeenCalledTimes(1);

    p.release(b);
    // After release the best-ranked candidate resumes.
    expect(a.play).toHaveBeenCalledTimes(2);
  });

  it("a second claim pauses the previously claimed target", () => {
    const p = createPlayback();
    const a = makeTarget();
    const b = makeTarget();
    p.claim(a);
    p.claim(b);
    expect(a.pause).toHaveBeenCalledTimes(1);
    expect(b.pause).not.toHaveBeenCalled();
  });

  it("release of a claimed target re-arbitrates the remaining candidates", () => {
    const p = createPlayback();
    const a = makeTarget();
    const b = makeTarget();
    p.offer(a, 2);
    p.claim(b);
    p.release(b);
    // a played on offer, was paused by the claim, then resumed after the release.
    expect(a.play).toHaveBeenCalledTimes(2);
    expect(b.pause).not.toHaveBeenCalled();
  });

  it("withdrawing the autoplaying target pauses it and plays the next best", () => {
    const p = createPlayback();
    const a = makeTarget();
    const b = makeTarget();
    p.offer(a, 1);
    p.offer(b, 2);
    p.withdraw(a);
    expect(a.pause).toHaveBeenCalledTimes(1);
    expect(b.play).toHaveBeenCalledTimes(1);
  });

  it("claiming the autoplaying target does not pause it", () => {
    const p = createPlayback();
    const a = makeTarget();
    p.offer(a, 1);
    p.claim(a);
    expect(a.pause).not.toHaveBeenCalled();
    expect(a.play).toHaveBeenCalledTimes(1);
  });

  it("keeps only one target playing at a time", () => {
    const p = createPlayback();
    const targets = Array.from({ length: 4 }, () => makeTarget());
    for (const [i, target] of targets.entries()) {
      p.offer(target, i);
    }
    expect(targets[0]!.play).toHaveBeenCalledTimes(1);
    p.claim(targets[2]!);
    expect(targets[0]!.pause).toHaveBeenCalledTimes(1);
    p.release(targets[2]!);
    expect(targets[0]!.play).toHaveBeenCalledTimes(2);
    expect(targets[3]!.play).not.toHaveBeenCalled();
  });

  it("is idempotent across repeated calls", () => {
    const p = createPlayback();
    const a = makeTarget();
    p.claim(a);
    p.claim(a);
    p.release(a);
    p.release(a);
    p.withdraw(a);
    p.offer(a, 1);
    p.offer(a, 1);
    expect(a.play).toHaveBeenCalledTimes(1);
    expect(a.pause).not.toHaveBeenCalled();
  });
});

import { act, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vite-plus/test";

import { playback } from "../media/playback";
import type { PlaybackTarget } from "../media/playback";
import { useExclusivePlayback } from "./use-exclusive-playback";
import type { ExclusivePlayback } from "./use-exclusive-playback";

function Probe({
  onPreempt,
  ready,
}: {
  onPreempt: () => void;
  ready: (api: ExclusivePlayback) => void;
}): ReactElement {
  ready(useExclusivePlayback(onPreempt));
  return <div />;
}

function other(): PlaybackTarget {
  return { play: () => undefined, pause: () => undefined };
}

describe("useExclusivePlayback", () => {
  it("fires onPreempt when another target claims, and releases on unmount", () => {
    const onPreempt = vi.fn();
    let api: ExclusivePlayback | undefined;
    const view = render(
      <Probe
        onPreempt={onPreempt}
        ready={(a) => {
          api = a;
        }}
      />,
    );
    const rival = other();
    act(() => {
      api?.claim();
    });
    act(() => {
      playback.claim(rival);
    });
    expect(onPreempt).toHaveBeenCalledTimes(1);
    act(() => {
      playback.release(rival);
    });
    view.unmount();
    // After release + unmount a new claim must not reach the stale target.
    act(() => {
      playback.claim(other());
    });
    expect(onPreempt).toHaveBeenCalledTimes(1);
    act(() => {
      playback.release(other());
    });
  });

  it("keeps the latest onPreempt across re-renders", () => {
    const first = vi.fn();
    const second = vi.fn();
    let api: ExclusivePlayback | undefined;
    const view = render(
      <Probe
        onPreempt={first}
        ready={(a) => {
          api = a;
        }}
      />,
    );
    view.rerender(
      <Probe
        onPreempt={second}
        ready={(a) => {
          api = a;
        }}
      />,
    );
    act(() => {
      api?.claim();
      playback.claim(other());
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    act(() => {
      api?.release();
    });
  });
});

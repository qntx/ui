import { describe, expect, it, jest } from "@jest/globals";
import { act, render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { View } from "react-native";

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
  return <View />;
}

describe("useExclusivePlayback (native)", () => {
  it("fires onPreempt when another target claims and releases on unmount", async () => {
    const onPreempt = jest.fn((): void => undefined);
    let api: ExclusivePlayback | undefined;
    const view = await render(
      <Probe
        onPreempt={onPreempt}
        ready={(a) => {
          api = a;
        }}
      />,
    );
    const rival: PlaybackTarget = { play: () => undefined, pause: () => undefined };
    await act(() => {
      api?.claim();
      playback.claim(rival);
    });
    expect(onPreempt).toHaveBeenCalledTimes(1);
    await act(() => {
      playback.release(rival);
    });
    await view.unmount();
    await act(() => {
      playback.claim(rival);
    });
    expect(onPreempt).toHaveBeenCalledTimes(1);
    await act(() => {
      playback.release(rival);
    });
  });
});

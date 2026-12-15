// react-native-reanimated's own jest mock ships without useReducedMotion (its source comment
// reads "ADD ME IF NEEDED"); every caller sees "not a function". Extend the upstream mock with
// the missing hook — tests run without a reduce-motion preference.
//
// The upstream useSharedValue also builds a fresh value on every render, so a write never
// survives the next render and an animated style can only ever show the initial value. Keep one
// value per hook call, as the real hook does.
const { useState } = require("react");
const upstream = require("react-native-reanimated/mock");

/** @param {unknown} initial */
function useSharedValue(initial) {
  const [shared] = useState(() => {
    /** @type {unknown} */
    /** @type {{ value: unknown }} */
    const box = { value: initial };
    return {
      _isReanimatedSharedValue: true,
      get value() {
        return box.value;
      },
      /** @param {unknown} next */
      set value(next) {
        box.value = next;
      },
      get: () => box.value,
      /** @param {unknown} next */
      set: (next) => {
        box.value = typeof next === "function" ? /** @type {unknown} */ (next(box.value)) : next;
      },
      /** @param {((value: unknown) => unknown) | undefined} modifier */
      modify: (modifier) => {
        box.value = modifier === undefined ? box.value : modifier(box.value);
      },
      addListener: () => undefined,
      removeListener: () => undefined,
    };
  });
  return shared;
}

module.exports = {
  ...upstream,
  useReducedMotion: () => false,
  useSharedValue,
};

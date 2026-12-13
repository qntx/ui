/**
 * Handles the platform's back gesture while `enabled`: the Android hardware button on native, the
 * Escape key on web. While disabled the default behaviour (leaving the screen) is untouched.
 */
export type UseBackPress = (enabled: boolean, onBack: () => void) => void;

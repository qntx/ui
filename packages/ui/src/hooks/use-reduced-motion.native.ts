import { useReducedMotion as useReanimatedReducedMotion } from "react-native-reanimated";

import type { UseReducedMotion } from "./use-reduced-motion.types";

/** Whether the user prefers reduced motion — animations degrade to stills while it is set. */
export const useReducedMotion: UseReducedMotion = () => useReanimatedReducedMotion();

import { useReducedMotion as useReanimatedReducedMotion } from "react-native-reanimated";

import type { UseReducedMotion } from "./use-reduced-motion.types";

export const useReducedMotion: UseReducedMotion = () => useReanimatedReducedMotion();

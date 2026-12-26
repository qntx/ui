import { createContext } from "react";

import type { ResolvedTheme } from "../theme";

export const ScopedThemeContext = createContext<ResolvedTheme | undefined>(undefined);

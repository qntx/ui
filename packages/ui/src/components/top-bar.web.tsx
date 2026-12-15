import { useEffect, useState } from "react";
import type { ReactElement } from "react";

import { motion } from "@qntx/ui-tokens";

import { useReducedTransparency } from "../hooks/use-reduced-transparency";
import { Sticky } from "../primitives/sticky";
import { TopBarRow } from "./top-bar-row";
import type { TopBarScreenProps } from "./top-bar.types";

const FADE_TAIL = 16;

/**
 * Web top bar: a sticky row whose glass material is transparent at the page top and fades in once
 * content scrolls underneath. Web lists scroll the window, so the list contract is inert here.
 */
export function TopBarScreen({
  leading,
  title,
  subtitle,
  trailing,
  accessory,
  onBack,
  testID,
  children,
}: TopBarScreenProps): ReactElement {
  const reducedTransparency = useReducedTransparency();
  const [scrolled, setScrolled] = useState(() => window.scrollY > 0);

  useEffect(() => {
    const update = (): void => {
      setScrolled(window.scrollY > 0);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
    };
  }, []);

  const mask = `linear-gradient(to bottom, black calc(100% - ${String(FADE_TAIL)}px), transparent 100%)`;
  const materialStyle = {
    maskImage: mask,
    WebkitMaskImage: mask,
    opacity: scrolled ? 1 : 0,
    transitionDuration: `${String(motion.duration.base)}ms`,
  } as const;

  return (
    <div data-testid={testID}>
      <Sticky className="top-0" testID={testID === undefined ? "top-bar" : `${testID}-bar`}>
        <div className="mv relative">
          <div
            aria-hidden
            className="mv pointer-events-none absolute inset-x-0 top-0 transition-opacity"
            style={{ bottom: -FADE_TAIL, ...materialStyle }}
          >
            {reducedTransparency ? (
              <div className="bg-base absolute inset-0" />
            ) : (
              <>
                <div
                  className="absolute inset-0"
                  style={{ backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)" }}
                />
                <div className="bg-glass absolute inset-0" />
              </>
            )}
          </div>
          <TopBarRow
            leading={leading}
            title={title}
            subtitle={subtitle}
            trailing={trailing}
            onBack={onBack}
          />
          {accessory}
        </div>
      </Sticky>
      {children}
    </div>
  );
}

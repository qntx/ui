import { useEffect, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { Lightbox, useController, useNavigationState } from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";

import { IconButton, IconButtonFace } from "../components/icon-button";
import { TopBarScrollContext } from "../components/top-bar-scroll";
import { useBreakpoint } from "../hooks/use-breakpoint";
import { useUiStrings } from "../provider/ui-hooks";
import type { ImageViewerImplProps } from "./image-viewer-impl.types";
import { MenuButton } from "./menu-button";
import { OverlayPortalContext } from "./overlay-portal";
import { ScopedThemePortal } from "./scoped-theme-portal.web";
import { TextAncestorContext } from "./text-ancestor";

/** The side panel column — the stage shrinks to the remaining width while it is open. */
const ASIDE_WIDTH = 350;

function CloseButton({ onClose }: { onClose: () => void }): ReactElement {
  const strings = useUiStrings();
  return (
    <div
      className="absolute top-3 left-3 z-20"
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
    >
      <IconButton
        variant="scrim"
        icon="close"
        accessibilityLabel={strings.close}
        testID="image-viewer-close"
        onPress={onClose}
      />
    </div>
  );
}

function PrevButton(): ReactElement | undefined {
  const strings = useUiStrings();
  const { prev } = useController();
  const { prevDisabled } = useNavigationState();
  if (prevDisabled) {
    return undefined;
  }
  return (
    <IconButton
      variant="scrim"
      icon="back"
      className="absolute top-1/2 left-3 -translate-y-1/2"
      accessibilityLabel={strings.previous}
      testID="image-viewer-prev"
      onPress={prev}
    />
  );
}

function NextButton(): ReactElement | undefined {
  const strings = useUiStrings();
  const { next } = useController();
  const { nextDisabled } = useNavigationState();
  if (nextDisabled) {
    return undefined;
  }
  return (
    <IconButton
      variant="scrim"
      icon="back"
      className="absolute top-1/2 right-3 -translate-y-1/2 rotate-180"
      accessibilityLabel={strings.next}
      testID="image-viewer-next"
      onPress={next}
    />
  );
}

function Chrome({
  onClose,
  footer,
  asideCapable,
  asideOpen,
  onToggleAside,
  aside,
  menu,
}: {
  onClose: () => void;
  footer: ReactNode | undefined;
  asideCapable: boolean;
  asideOpen: boolean;
  onToggleAside: () => void;
  aside: ReactNode | undefined;
  menu: ReactNode | undefined;
}): ReactElement {
  const strings = useUiStrings();
  return (
    <>
      <CloseButton onClose={onClose} />
      {/* One top-right group ([menu][toggle]) anchored just left of the aside — both controls
          stay at the stage's top-right edge while the panel slides in. */}
      <div
        className="fixed top-3 z-20 flex items-center gap-2 transition-[right] duration-200"
        style={{ right: (asideOpen ? ASIDE_WIDTH : 0) + 12 }}
        data-testid="image-viewer-top-controls"
      >
        {menu === undefined ? null : (
          <div
            onPointerDown={(event) => {
              event.stopPropagation();
            }}
          >
            {menu}
          </div>
        )}
        {asideCapable ? (
          <div
            onPointerDown={(event) => {
              event.stopPropagation();
            }}
          >
            <IconButton
              variant="scrim"
              icon="caret-right"
              className={asideOpen ? undefined : "-scale-x-100"}
              accessibilityLabel={asideOpen ? strings.hidePanel : strings.showPanel}
              testID="image-viewer-aside-toggle"
              onPress={onToggleAside}
            />
          </div>
        ) : null}
      </div>
      {footer === undefined ? null : (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center"
          data-testid="image-viewer-footer"
        >
          <div className="pointer-events-auto w-full max-w-150 px-4">{footer}</div>
        </div>
      )}
      {asideOpen ? (
        <aside
          className="bg-card border-line w-rail fixed inset-y-0 right-0 z-10 flex flex-col border-l"
          data-testid="image-viewer-aside"
          onPointerDown={(event) => {
            event.stopPropagation();
          }}
        >
          {aside}
        </aside>
      ) : null}
    </>
  );
}

export function ImageViewerImpl({
  index,
  onClose,
  images,
  footer,
  aside,
  menuItems,
  overlays,
}: ImageViewerImplProps): ReactElement {
  const strings = useUiStrings();
  const breakpoint = useBreakpoint();
  const asideCapable = (breakpoint === "lg" || breakpoint === "xl") && aside !== undefined;
  const [asideOpen, setAsideOpen] = useState(asideCapable);
  const showAside = asideOpen && asideCapable;
  // The slide the reader is on — the "…" menu's actions follow it across pages.
  const [current, setCurrent] = useState(index);
  const currentImage = images[current];
  const [overlayPortal, setOverlayPortal] = useState<HTMLElement | undefined>(undefined);
  // The lightbox's NoScroll locks only `body`, and `scrollbar-gutter: stable` still paints the
  // track while `documentElement` overflows — lock the root too so the bar never flickers in.
  useEffect(() => {
    const { documentElement } = document;
    const previous = documentElement.style.overflow;
    documentElement.style.overflow = "hidden";
    return () => {
      documentElement.style.overflow = previous;
    };
  }, []);
  return (
    <Lightbox
      open
      close={onClose}
      index={index}
      slides={images.map((image) => ({ src: image.src, alt: image.alt }))}
      on={{
        view: ({ index: slideIndex }) => {
          setCurrent(slideIndex);
        },
      }}
      plugins={[Zoom]}
      carousel={{ finite: true }}
      controller={{ closeOnBackdropClick: true }}
      styles={{
        container: {
          right: showAside ? ASIDE_WIDTH : 0,
          // Below `sm` the backdrop is opaque black like the native viewer — the app's own
          // chrome (e.g. the tab bar) would otherwise ghost through and collide with the
          // footer actions. `sm` and up keep a translucent 0.9 scrim.
          backgroundColor:
            breakpoint === "base"
              ? "var(--color-scrim)"
              : "color-mix(in srgb, var(--color-scrim) 90%, transparent)",
          transition: "right 200ms",
        },
      }}
      render={{
        // Chrome renders its own top-left close and the zoom toolbar stays empty — X keeps the
        // stage free of stock toolbar buttons.
        buttonClose: () => undefined,
        buttonZoom: () => undefined,
        buttonPrev: () => (
          <ScopedThemePortal>
            <PrevButton />
          </ScopedThemePortal>
        ),
        buttonNext: () => (
          <ScopedThemePortal>
            <NextButton />
          </ScopedThemePortal>
        ),
        controls: () => (
          // Context crosses portals: reset Text nesting so overlay content keeps the default size.
          <TextAncestorContext value={false}>
            <TopBarScrollContext value={undefined}>
              <OverlayPortalContext value={overlayPortal}>
                <ScopedThemePortal>
                  <Chrome
                    onClose={onClose}
                    footer={footer}
                    asideCapable={asideCapable}
                    asideOpen={showAside}
                    onToggleAside={() => {
                      setAsideOpen((value) => !value);
                    }}
                    aside={aside}
                    menu={
                      menuItems === undefined || currentImage === undefined ? undefined : (
                        <MenuButton
                          trigger={<IconButtonFace variant="scrim" icon="menu" />}
                          accessibilityLabel={strings.imageOptions}
                          triggerClassName="rounded-full"
                          testID="image-viewer-menu"
                          align="end"
                          items={menuItems(currentImage)}
                        />
                      )
                    }
                  />
                  {/* Overlay surfaces render inside the lightbox portal so they stack above it —
                  a root-level dialog's z-modal (50) sits under the portal's 9999. */}
                  {overlays}
                </ScopedThemePortal>
                {/* The mount node is outside the scoped boundary: it is a stacking container only,
                so root-owned overlays can inherit the document theme here. */}
                <div
                  ref={(element) => {
                    setOverlayPortal(element ?? undefined);
                  }}
                />
              </OverlayPortalContext>
            </TopBarScrollContext>
          </TextAncestorContext>
        ),
      }}
    />
  );
}

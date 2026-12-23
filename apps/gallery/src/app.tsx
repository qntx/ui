import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";

import { appHref, NavigationContext, ToastHost, UiProvider } from "@qntx/ui";
import type { AppHref, Navigation, ResolvedTheme } from "@qntx/ui";

import { GalleryScreen } from "./screen";
import { LARGEST_TEXT_SCALE_VARS } from "./text-scale.web";

type Route = {
  group?: string | undefined;
  component?: string | undefined;
  state?: string | undefined;
  theme: ResolvedTheme;
  direction: "ltr" | "rtl";
  scale: "default" | "largest";
};

const themeFrom = (search: string): ResolvedTheme =>
  new URLSearchParams(search).get("theme") === "dark" ? "dark" : "light";

const routeFrom = (pathname: string, search: string): Route => {
  const [group, component, state] = pathname.split("/").slice(1).map(decodeURIComponent);
  return {
    group: group === "" ? undefined : group,
    component: component === "" ? undefined : component,
    state: state === "" ? undefined : state,
    theme: themeFrom(search),
    direction: new URLSearchParams(search).get("dir") === "rtl" ? "rtl" : "ltr",
    scale: new URLSearchParams(search).get("scale") === "largest" ? "largest" : "default",
  };
};

const locationHref = (): AppHref => {
  const href = appHref(`${globalThis.location.pathname}${globalThis.location.search}`);
  if (href === undefined) {
    throw new Error("gallery location is not an app path");
  }
  return href;
};

export function App(): ReactElement {
  const [href, setHref] = useState<AppHref>(() => locationHref());
  const overlays = useRef<Array<() => void>>([]);
  const [navigation] = useState<Navigation>(() => {
    const navigate = (next: AppHref, replace: boolean): void => {
      if (replace) {
        globalThis.history.replaceState(null, "", next);
      } else {
        globalThis.history.pushState(null, "", next);
      }
      setHref(next);
    };
    return {
      push: (next) => {
        navigate(next, false);
      },
      replace: (next) => {
        navigate(next, true);
      },
      home: () => {
        navigate("/", false);
      },
      setSearch: (next) => {
        navigate(next, true);
      },
      back: () => {
        globalThis.history.back();
      },
      canGoBack: () => globalThis.history.length > 1,
      preload: () => undefined,
      pushOverlay: (onBack) => {
        overlays.current.push(onBack);
        return () => {
          overlays.current = overlays.current.filter((entry) => entry !== onBack);
        };
      },
    };
  });

  useEffect(() => {
    const onPopState = (): void => {
      const overlay = overlays.current.pop();
      if (overlay !== undefined) {
        overlay();
        return;
      }
      setHref(locationHref());
    };
    globalThis.addEventListener("popstate", onPopState);
    return () => {
      globalThis.removeEventListener("popstate", onPopState);
    };
  }, []);

  const url = new URL(href, globalThis.location.origin);
  const route = routeFrom(url.pathname, url.search);
  useEffect(() => {
    document.documentElement.dataset["theme"] = route.theme;
  }, [route.theme]);

  useEffect(() => {
    const html = document.documentElement;
    const previous = html.dir;
    html.dir = route.direction;
    return () => {
      html.dir = previous;
    };
  }, [route.direction]);

  useEffect(() => {
    if (route.scale !== "largest") {
      return undefined;
    }
    const { style } = document.documentElement;
    const previous = Object.keys(LARGEST_TEXT_SCALE_VARS).map(
      (name) => [name, style.getPropertyValue(name)] as const,
    );
    for (const [name, value] of Object.entries(LARGEST_TEXT_SCALE_VARS)) {
      style.setProperty(name, value);
    }
    return () => {
      for (const [name, value] of previous) {
        if (value === "") {
          style.removeProperty(name);
        } else {
          style.setProperty(name, value);
        }
      }
    };
  }, [route.scale]);

  return (
    <NavigationContext value={navigation}>
      <UiProvider>
        <GalleryScreen
          group={route.group}
          component={route.component}
          state={route.state}
          theme={route.theme}
        />
        <ToastHost />
      </UiProvider>
    </NavigationContext>
  );
}

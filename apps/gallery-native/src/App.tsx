import { Asset } from "expo-asset";
import { useEffect, useState } from "react";
import type { ComponentType, ReactElement } from "react";
import { Linking, Platform, View as RNView } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import {
  NavigationContext,
  SafeArea,
  Text,
  ThemeSync,
  ToastHost,
  UiProvider,
  View,
} from "@qntx/ui";
import type { Navigation } from "@qntx/ui";
import { statesForPlatform } from "@qntx/ui/gallery";

import { SheetMarker } from "../../../packages/ui/src/gallery/fixtures/sheet-marker";
import videoModule from "../../../packages/ui/src/gallery/fixtures/test-pattern.mp4";
import audioModule from "../../../packages/ui/src/gallery/fixtures/test-tone.m4a";
import { specimens } from "../../../packages/ui/src/gallery/specimens.gen";
import { subscribeGallery } from "./route";
import type { GalleryLink, GalleryRoute } from "./route";

const FIXED_TIME_MS = new Date("2023-11-14T23:13:20.000Z").getTime();
Date.now = () => FIXED_TIME_MS;

const platform = Platform.OS === "ios" ? "ios" : "android";

function useFixtureNavigation(): Navigation {
  const [navigation] = useState<Navigation>(() => {
    const overlays: Array<() => void> = [];
    return {
      push: () => undefined,
      replace: () => undefined,
      home: () => undefined,
      setSearch: () => undefined,
      back: () => {
        overlays.pop()?.();
      },
      canGoBack: () => false,
      preload: () => undefined,
      pushOverlay: (onBack) => {
        overlays.push(onBack);
        return () => {
          const index = overlays.indexOf(onBack);
          if (index !== -1) {
            overlays.splice(index, 1);
          }
        };
      },
    };
  });
  return navigation;
}

type AssetReadiness = "loading" | "ready" | "failed";

function useFixtureAssets(): AssetReadiness {
  const [readiness, setReadiness] = useState<AssetReadiness>("loading");
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await Asset.loadAsync([videoModule, audioModule]);
        if (!cancelled) {
          setReadiness("ready");
        }
      } catch {
        if (!cancelled) {
          setReadiness("failed");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return readiness;
}

function useGalleryLink(): GalleryLink | undefined {
  const [link, setLink] = useState<GalleryLink | undefined>(undefined);
  useEffect(
    () =>
      subscribeGallery(
        async () => (await Linking.getInitialURL()) ?? undefined,
        (onUrl) => {
          const subscription = Linking.addEventListener("url", ({ url }) => {
            onUrl(url);
          });
          return () => {
            subscription.remove();
          };
        },
        setLink,
      ),
    [],
  );
  return link;
}

function UnknownSpecimen(): ReactElement {
  return (
    <View className="bg-base flex-1 items-center justify-center p-4">
      <Text className="text-ink text-body">Unknown specimen</Text>
    </View>
  );
}

function findState(route: GalleryRoute): ComponentType | undefined {
  const specimen = specimens.find(
    (entry) => entry.group === route.group && entry.component === route.component,
  );
  if (specimen === undefined) {
    return undefined;
  }
  return statesForPlatform(specimen, platform).find(([name]) => name === route.state)?.[1];
}

function SpecimenSurface({
  route,
  State,
}: {
  readonly route: GalleryRoute;
  readonly State: ComponentType;
}): ReactElement {
  const [laidOut, setLaidOut] = useState(false);
  const [themeApplied, setThemeApplied] = useState(false);
  const assets = useFixtureAssets();
  if (assets === "failed") {
    return (
      <View
        className="bg-base flex-1 items-center justify-center p-4"
        testID="specimen-assets-failed"
      >
        <Text className="text-ink text-body">Specimen assets failed</Text>
      </View>
    );
  }
  const identity = `${route.group}/${route.component}/${route.state}`;
  const marker =
    laidOut && themeApplied && assets === "ready" ? (
      <RNView
        accessible
        accessibilityLabel={`specimen-ready ${identity} ${route.theme}`}
        testID="specimen-ready"
        pointerEvents="none"
        collapsable={false}
        style={{ position: "absolute", top: 48, left: 24, width: 16, height: 16 }}
      />
    ) : null;
  return (
    <SafeArea className="bg-base flex-1">
      <ThemeSync
        theme={route.theme}
        textSize="default"
        onApplied={() => {
          setThemeApplied(true);
        }}
      />
      <View
        className="bg-base flex-1"
        testID="specimen-surface"
        onLayout={() => {
          setLaidOut(true);
        }}
      >
        <View className="bg-base flex-1 p-4" testID={`specimen-${identity}`} collapsable={false}>
          {route.component === "Sheet" ? (
            <SheetMarker value={marker}>
              <State />
            </SheetMarker>
          ) : (
            <>
              <State />
              {marker}
            </>
          )}
        </View>
      </View>
    </SafeArea>
  );
}

function RoutedGallery({ link }: { readonly link: GalleryLink }): ReactElement {
  if (link.kind === "unknown") {
    return <UnknownSpecimen />;
  }
  const { route } = link;
  const State = findState(route);
  if (State === undefined) {
    return <UnknownSpecimen />;
  }
  return (
    <SpecimenSurface
      State={State}
      key={`${route.group}/${route.component}/${route.state}/${route.theme}`}
      route={route}
    />
  );
}

export function App(): ReactElement {
  const navigation = useFixtureNavigation();
  const link = useGalleryLink();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <NavigationContext value={navigation}>
          <UiProvider locale="en-US">
            {link === undefined ? (
              <View className="bg-base flex-1" />
            ) : (
              <RoutedGallery link={link} />
            )}
            <ToastHost />
          </UiProvider>
        </NavigationContext>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

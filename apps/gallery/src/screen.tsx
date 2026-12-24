import { Suspense, useState } from "react";
import type { ComponentType, ReactElement, ReactNode } from "react";

import {
  Chip,
  EmptyState,
  Link,
  ScopedTheme,
  ScrollView,
  SegmentedControl,
  Text,
  useBreakpoint,
  View,
} from "@qntx/ui";
import type { AppHref, ResolvedTheme } from "@qntx/ui";
import { SPECIMEN_GROUPS, statesForPlatform } from "@qntx/ui/gallery";
import type { SpecimenGroup, Specimens } from "@qntx/ui/gallery";

import { specimens } from "../../../packages/ui/src/gallery/specimens.gen";
import { GALLERY_PLATFORM, useResolvedTheme } from "./platform.web";
import { TextScaleFrame } from "./text-scale.web";

type TextScale = "default" | "largest";

const allSpecimens: ReadonlyArray<Specimens> = specimens;

function withSearch(path: AppHref, search: string): AppHref {
  return `${path}${search}`;
}

function StateBlock({
  specimen,
  name,
  State,
  initialTheme,
  search,
}: {
  specimen: Specimens;
  name: string;
  State: ComponentType;
  initialTheme?: ResolvedTheme | undefined;
  search: string;
}): ReactElement {
  const appTheme = useResolvedTheme();
  // The segmented controls only override; the page theme wins until one is picked, so a mounted
  // specimen follows the query theme across shots.
  const [themeOverride, setTheme] = useState<ResolvedTheme | undefined>(undefined);
  const [scale, setScale] = useState<TextScale>("default");
  const theme = themeOverride ?? initialTheme ?? appTheme;
  return (
    <View className="gap-2 py-3" testID={`gallery-state-${name}`}>
      <Link
        feedback="row"
        href={withSearch(`/${specimen.group}/${specimen.component}/${name}`, search)}
        className="self-start"
      >
        <Text className="text-ink text-lg font-bold">{name}</Text>
      </Link>
      <View className="flex-row flex-wrap gap-2">
        <View className="w-44">
          <SegmentedControl
            options={[
              { value: "light" as const, label: `Light` },
              { value: "dark" as const, label: `Dark` },
            ]}
            value={theme}
            onChange={setTheme}
            accessibilityLabel="Theme"
            testID={`gallery-theme-${name}`}
          />
        </View>
        <View className="w-44">
          <SegmentedControl
            options={[
              { value: "default" as const, label: `Default` },
              { value: "largest" as const, label: `Largest` },
            ]}
            value={scale}
            onChange={setScale}
            accessibilityLabel="Text size"
            testID={`gallery-text-scale-${name}`}
          />
        </View>
      </View>
      <ScopedTheme theme={theme}>
        <TextScaleFrame scale={scale}>
          <Suspense>
            <View className="bg-base p-4" testID={`gallery-preview-${name}`}>
              <State />
            </View>
          </Suspense>
        </TextScaleFrame>
      </ScopedTheme>
    </View>
  );
}

function ComponentStates({
  specimen,
  state,
  theme,
  search,
}: {
  specimen: Specimens;
  state?: string | undefined;
  theme?: ResolvedTheme | undefined;
  search: string;
}): ReactElement {
  const entries = statesForPlatform(specimen, GALLERY_PLATFORM).filter(
    ([name]) => state === undefined || name === state,
  );
  if (entries.length === 0) {
    return <EmptyState title="No such specimen" description="Unknown state." />;
  }
  return (
    <View className="gap-1 px-4 py-4">
      <Text role="heading" level={1} className="text-ink text-2xl font-extrabold">
        {specimen.component}
      </Text>
      {entries.map(([name, State]) => (
        <StateBlock
          key={name}
          specimen={specimen}
          name={name}
          State={State}
          initialTheme={theme}
          search={search}
        />
      ))}
    </View>
  );
}

function GroupedList({
  byGroup,
  search,
}: {
  byGroup: Array<[SpecimenGroup, Specimens[]]>;
  search: string;
}): ReactElement {
  const titles: Record<SpecimenGroup, string> = {
    foundations: `Foundations`,
    actions: `Actions`,
    navigation: `Navigation`,
    identity: `Identity`,
    content: `Content`,
    feedback: `Feedback`,
    forms: `Forms`,
    settings: `Settings`,
    overlays: `Overlays`,
    media: `Media`,
    surfaces: `Surfaces`,
  };
  return (
    <View className="gap-1 px-4 py-4">
      <Text role="heading" level={1} className="text-ink text-2xl font-extrabold">
        UI gallery
      </Text>
      {byGroup.map(([group, items]) => (
        <View key={group} className="gap-1 py-3" testID={`gallery-group-${group}`}>
          <Text className="text-ink text-lg font-bold">{titles[group]}</Text>
          {items.map((item) => (
            <Link
              feedback="row"
              key={item.component}
              href={withSearch(`/${item.group}/${item.component}`, search)}
              className="py-1"
            >
              <Text className="text-ink text-body">{item.component}</Text>
            </Link>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Component chips along the top on narrow screens — the selected one is highlighted. */
function ComponentChips({
  groupItems,
  selected,
  search,
}: {
  groupItems: Specimens[];
  selected: string;
  search: string;
}): ReactElement {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentClassName="gap-2 px-4 py-3"
      className="border-line border-b"
    >
      {groupItems.map((item) => (
        <Link
          feedback="row"
          key={item.component}
          href={withSearch(`/${item.group}/${item.component}`, search)}
          className="shrink-0"
        >
          <Chip label={item.component} selected={item.component === selected} />
        </Link>
      ))}
    </ScrollView>
  );
}

export type GalleryScreenProps = {
  group?: string | undefined;
  component?: string | undefined;
  state?: string | undefined;
  theme?: ResolvedTheme | undefined;
  search: string;
};

export function GalleryScreen({
  group,
  component,
  state,
  theme,
  search,
}: GalleryScreenProps): ReactElement {
  const breakpoint = useBreakpoint();
  const wide = breakpoint !== "base" && breakpoint !== "sm";

  const visible = allSpecimens.filter((s) =>
    (s.platforms as ReadonlyArray<string>).includes(GALLERY_PLATFORM),
  );
  const byGroup = SPECIMEN_GROUPS.map((g): [SpecimenGroup, Specimens[]] => [
    g,
    visible.filter((s) => s.group === g),
  ]).filter(([, items]) => items.length > 0);

  const selected =
    component === undefined
      ? undefined
      : visible.find(
          (s) => s.component === component && (group === undefined || s.group === group),
        );

  let body: ReactNode;
  if (selected === undefined) {
    body =
      component === undefined ? (
        <ScrollView className="flex-1">
          <GroupedList byGroup={byGroup} search={search} />
        </ScrollView>
      ) : (
        <EmptyState title="No such specimen" description="Unknown component or group." />
      );
  } else if (wide) {
    body = (
      <View className="flex-1 flex-row">
        <ScrollView className="border-line w-72 shrink-0 border-e">
          <GroupedList byGroup={byGroup} search={search} />
        </ScrollView>
        <ScrollView className="flex-1">
          <ComponentStates specimen={selected} state={state} theme={theme} search={search} />
        </ScrollView>
      </View>
    );
  } else {
    const groupItems = visible.filter((s) => s.group === selected.group);
    body = (
      <View className="flex-1">
        <ComponentChips groupItems={groupItems} selected={selected.component} search={search} />
        <ScrollView className="flex-1">
          <ComponentStates specimen={selected} state={state} theme={theme} search={search} />
        </ScrollView>
      </View>
    );
  }

  return (
    <View className="bg-base min-h-screen flex-row justify-center">
      <View
        role="main"
        className={wide ? "border-line w-main min-h-screen shrink-0 border-x" : "bg-base flex-1"}
        testID="gallery"
      >
        {body}
      </View>
    </View>
  );
}

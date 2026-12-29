import { describe, expect, it, jest } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { View } from "react-native";

import { slug } from "../../../tools/component-registry";
import type { Specimens } from "../src/gallery/define-specimens";
import { slotCases } from "./slots";

const cases = slotCases(
  () => (
    <View
      data-slot="fixture-root"
      accessibilityRole="button"
      accessible
      accessibilityLabel="Save"
    />
  ),
  () => (
    <View
      data-slot="fixture-root"
      data-disabled
      accessibilityRole="button"
      accessibilityState={{ disabled: true }}
      accessibilityLabel="Save"
      accessible
    />
  ),
  // Native modules initialize on import. Load just the registered specimen.
  (name) =>
    jest.requireActual<{ specimens: Specimens }>(`../src/components/${slug(name)}.specimen`)
      .specimens,
);
const accessibility: Readonly<Record<string, string>> = {
  disabled: "disabled",
  checked: "checked",
  selected: "selected",
  open: "expanded",
  loading: "busy",
};

describe.each(cases)("$slot $state", ({ slot, state, part, State }) => {
  const props =
    state === "rest" ? { "data-slot": slot } : { "data-slot": slot, [`data-${state}`]: true };

  it(`${slot} exposes ${state} on native`, async () => {
    const view = await render(<State />);
    const [element] = view.container.queryAll((node) => node.props["data-slot"] === slot);
    expect(element?.props).toMatchObject(props);
  });

  if (part.kind !== "content") {
    const key = accessibility[state];
    const expected = key
      ? { accessibilityRole: part.role, accessibilityState: { [key]: true } }
      : { accessibilityRole: part.role };

    it(`${slot} has a named ${part.role} in ${state}`, async () => {
      const view = await render(<State />);
      const [element] = view.container.queryAll((node) => node.props["data-slot"] === slot);
      expect(element?.props).toMatchObject(expected);
      expect(view.getAllByRole(part.role, { name: /\S/ })).toContain(element);
    });
  }
});

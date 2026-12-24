import type { ComponentType } from "react";

import { components, slug } from "../../../tools/component-registry";
import type { Component, Part } from "../../../tools/component-registry";
import type { Specimens } from "../src/gallery/define-specimens";

type SlotCase = {
  slot: string;
  part: Part;
  state: string;
  State: ComponentType;
};

function casesFor(
  name: string,
  parts: Component["parts"],
  rest: string,
  states: Specimens["states"],
): SlotCase[] {
  const cases: SlotCase[] = [];
  for (const [key, part] of Object.entries(parts)) {
    const slot = `${slug(name)}-${slug(key)}`;
    for (const [state, ref] of Object.entries({ rest, ...part.states })) {
      const State = states[ref];
      if (!State) {
        throw new Error(`${slot}: missing specimen ${ref}`);
      }
      cases.push({ slot, part, state, State });
    }
  }
  if (cases.length === 0) {
    throw new Error(`${name}: no slot cases`);
  }
  return cases;
}

export function slotCases(
  Rest: ComponentType,
  Disabled: ComponentType,
  find: (name: string) => Specimens | undefined,
): SlotCase[] {
  const cases = casesFor(
    "Fixture",
    { Root: { kind: "action", role: "button", states: { disabled: "Disabled" } } },
    "Rest",
    { Rest, Disabled },
  );
  for (const [name, component] of Object.entries(components)) {
    const specimen = find(name);
    if (!specimen) {
      throw new Error(`${name}: missing gallery specimen`);
    }
    cases.push(...casesFor(name, component.parts, component.specimens.rest, specimen.states));
  }
  return cases;
}

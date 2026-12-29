import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";

import { specimens } from "../src/gallery/specimens.gen";
import { slotCases } from "./slots";

const cases = slotCases(
  () => (
    <button type="button" data-slot="fixture-root">
      Save
    </button>
  ),
  () => (
    <button type="button" data-slot="fixture-root" data-disabled="true" disabled>
      Save
    </button>
  ),
  (name) => specimens.find((item) => item.component === name),
);

describe.each(cases)("$slot $state", ({ slot, state, part, State }) => {
  const selector = `[data-slot="${slot}"]${state === "rest" ? "" : `[data-${state}="true"]`}`;

  it(`${slot} exposes ${state} on web`, () => {
    const view = render(<State />);
    expect(view.container.querySelector(selector)).not.toBeNull();
  });

  if (part.kind !== "content") {
    it(`${slot} has a named ${part.role} without nested controls in ${state}`, () => {
      const view = render(<State />);
      const element = view.container.querySelector(selector);
      expect(view.getAllByRole(part.role, { name: /\S/ })).toContain(element);
      expect(
        element?.querySelector("button, a[href], input, select, textarea, [role=button]"),
      ).toBeNull();
    });
  }
});

import type { InteractiveEvent } from "./interactive.types";

/**
 * The nearest interactive ancestor rule: a press that starts inside a nested control or a nested
 * surface (which carries `data-pressable-surface` itself) belongs to that element, not the
 * container. The container matches its own marker, so a press on its padding resolves to it.
 */
export const INTERACTIVE =
  "a,button,input,textarea,select,label,[role=button],[role=link],[role=menuitem],[data-pressable-surface]";

export function owns(event: InteractiveEvent): boolean {
  const { target, currentTarget } = event;
  if (!(target instanceof Element)) {
    return false;
  }
  return target.closest(INTERACTIVE) === currentTarget;
}

const SECONDARY_ACTION = "[data-secondary-action]";

export function insideSecondaryAction(event: InteractiveEvent): boolean {
  const { target, currentTarget } = event;
  if (!(target instanceof Element) || !(currentTarget instanceof Element)) {
    return false;
  }
  const secondary = target.closest(SECONDARY_ACTION);
  return secondary !== null && currentTarget.contains(secondary);
}

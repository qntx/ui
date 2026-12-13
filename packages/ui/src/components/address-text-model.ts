export function visibleGroups(
  groups: ReadonlyArray<string>,
  short: boolean,
): ReadonlyArray<{ readonly group: string; readonly index: number }> {
  return short && groups.length > 4
    ? [
        ...groups.slice(0, 2).map((group, index) => ({ group, index })),
        { group: "…", index: 2 },
        ...groups.slice(-2).map((group, index) => ({ group, index: groups.length - 2 + index })),
      ]
    : groups.map((group, index) => ({ group, index }));
}

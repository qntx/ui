import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, expect, it } from "vite-plus/test";

import { checkRecipes } from "./check-conformance";

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "ui-conformance-"));
  roots.push(root);
  function write(file: string, source: string) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  }
  return { root, write };
}

const stem = "packages/ui/src/components/test-control";
const recipes = `import { cva } from "class-variance-authority";
export const root = cva("flex", { variants: { variant: { solid: "bg-surface" } } });
export const label = cva("text-ink");`;
const implementation = `import { root, label } from "./test-control.styles";
export const TestControl = {
 Root: ({ className, children }) => <View className={cn(root(), className)}>{children}</View>,
 Label: ({ className, children }) => <Text className={cn(label(), className)}>{children}</Text>
};`;

it("rejects incomplete and invalid slot recipes", async () => {
  const { root, write } = fixture();
  const source = `${stem}.tsx`;
  const styles = `${stem}.styles.ts`;
  const check = async () => checkRecipes(root, "TestControl", ["Root", "Label"], [source]);
  write(source, implementation);
  await expect(check()).resolves.toContainEqual(expect.stringContaining(styles));
  write(styles, recipes);
  await expect(check()).resolves.toStrictEqual([]);
  for (const [changed, reason] of [
    [recipes.replace('export const label = cva("text-ink");', ""), "Label"],
    [recipes.replace("label =", "other ="), "Label"],
    [`${recipes}\nconst extra = cva("flex");`, "extra"],
    [recipes.replace("bg-surface", "bg-[#aaa]"), "arbitrary"],
    [recipes.replace("bg-surface", "ml-2"), "logical"],
    [recipes.replace("bg-surface", "h-10"), "raw"],
    [recipes.replace("bg-surface", "made-up-token"), "compiles to nothing"],
    [recipes.replace("bg-surface", "bg-red-500"), "semantic"],
  ] as const) {
    write(styles, changed);
    const errors = await check();
    expect(errors.join("\n")).toContain(reason);
  }
  write(styles, recipes);
  write(source, implementation.replace("root()", 'root(), "flex"'));
  const errors = await check();
  expect(errors.join("\n")).toContain("outside");
});

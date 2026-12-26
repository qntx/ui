import { defineConfig } from "vite-plus";
import type { UserConfig } from "vite-plus";

import { fmt } from "@qntx/oxfmt";
import { merge, react } from "@qntx/oxlint";

const MANUAL_MEMOIZATION =
  "React Compiler memoizes components and hooks. Use useState(create) for once-per-mount instances, useEffectEvent for callbacks read by effects, and plain render expressions for derived values.";

const REAL_TIME =
  "tests never wait on real time — use fake timers (vi.useFakeTimers / jest.useFakeTimers and advance) or await a condition (vi.waitFor / findBy*)";
const REAL_TIME_GLOBALS = ["setTimeout", "setInterval", "requestAnimationFrame", "performance"];

const INTL = {
  name: "Intl",
  message: "Use the cached formatters in packages/ui/src/format/format.ts",
};

const GENERATED = [
  "**/*.gen.ts",
  "packages/*/api/**",
  "packages/ui-tokens/generated/**",
  "**/.expo/**",
];

const config: UserConfig = defineConfig({
  run: {
    tasks: {
      "repo:lint": {
        command:
          "vp check && bun tools/check-boundaries.ts && bun tools/check-classnames.ts && bun tools/check-generated.ts && bun tools/check-gallery.ts && bun tools/check-conformance.ts && bun tools/check-inventory.ts && bun tools/check-comparison.ts && bun tools/check-versions.ts && bun tools/check-notices.ts && bun tools/check-compiled-output.ts && bun tools/check-secrets.ts && bun tools/check-workflows.ts",
        cache: false,
        dependsOn: ["@qntx/ui#build"],
      },
      "repo:typecheck": {
        command:
          'tsc --noEmit && tsc --noEmit -p apps/gallery/tsconfig.json && tsc --noEmit -p tests/visual/tsconfig.json && tsc --noEmit -p tests/consumer/tsconfig.json && tsc --noEmit -p tests/native-runtime/tsconfig.json && vp run --concurrency-limit 1 --filter "./packages/*" typecheck',
        cache: false,
        dependsOn: ["@qntx/ui#build"],
      },
      "repo:test": {
        command: 'vp test && vp run --concurrency-limit 1 --filter "./packages/*" test',
        cache: false,
        dependsOn: ["@qntx/ui#build", "@qntx/ui-emoji#build"],
      },
    },
  },
  staged: {
    "*": "vp check --fix",
  },
  test: {
    include: ["tools/**/*.test.ts", "tests/native-runtime/**/*.test.ts"],
  },
  lint: merge(react, {
    ignorePatterns: [...react.ignorePatterns, ...GENERATED, "tests/consumer/*/**"],
    rules: {
      "eslint/no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "react",
              importNames: ["useMemo", "useCallback", "memo"],
              allowTypeImports: true,
              message: MANUAL_MEMOIZATION,
            },
          ],
        },
      ],
      "eslint/no-restricted-globals": ["error", INTL],
      // noImplicitReturns plus the type-aware switch-exhaustiveness-check cover every return
      // path; this rule cannot see exhaustiveness and forces dead defaults.
      "typescript/consistent-return": "off",
    },
    overrides: [
      {
        files: ["packages/ui/src/format/format.ts", "**/*.test.ts", "**/*.test.tsx", "tools/**"],
        rules: { "eslint/no-restricted-globals": "off" },
      },
      {
        files: [
          "tools/**",
          "**/scripts/**",
          "tests/**",
          "packages/ui/test-support/**",
          "packages/ui/jest/**",
        ],
        rules: {
          "eslint/no-await-in-loop": "off",
          "eslint/no-console": "off",
          "typescript/no-non-null-assertion": "off",
          "typescript/no-restricted-types": "off",
          "typescript/no-unsafe-type-assertion": "off",
          "typescript/strict-boolean-expressions": "off",
          "unicorn/no-process-exit": "off",
          "vitest/no-conditional-in-test": "off",
        },
      },
      {
        files: [
          "**/*.config.cjs",
          "**/*.config.js",
          "**/*.mock.cjs",
          "**/*.setup.cjs",
          "**/testing/**/*.cjs",
          "packages/ui/jest/**/*.cjs",
        ],
        rules: {
          "eslint/no-implicit-globals": "off",
          "import/no-commonjs": "off",
          "import/unambiguous": "off",
          "typescript/no-require-imports": "off",
          "typescript/no-unsafe-argument": "off",
          "typescript/no-unsafe-assignment": "off",
          "typescript/no-unsafe-call": "off",
          "typescript/no-unsafe-member-access": "off",
          "typescript/no-unsafe-type-assertion": "off",
          "unicorn/prefer-module": "off",
        },
      },
      {
        files: ["**/*.test.ts", "**/*.test.tsx"],
        rules: { "eslint/no-await-in-loop": "off" },
      },
      {
        // DOM a11y rules do not understand cross-platform primitives — a `Text`'s role+level
        // renders as hN on web and as a header on native. .web.tsx files keep them.
        files: ["packages/ui/src/**", "apps/**"],
        excludeFiles: ["**/*.web.tsx"],
        rules: {
          "jsx-a11y/prefer-tag-over-role": "off",
          "jsx-a11y/role-has-required-aria-props": "off",
        },
      },
      {
        // Specimens are gallery modules; their local helper components are never exported.
        files: ["**/*.specimen.tsx"],
        rules: { "react/only-export-components": "off" },
      },
      {
        // Tests never wait on real time — the racy pattern behind suite flake.
        files: ["**/*.test.ts", "**/*.test.tsx"],
        rules: {
          "eslint/no-restricted-globals": [
            "error",
            ...REAL_TIME_GLOBALS.map((name) => ({ name, message: REAL_TIME })),
          ],
          "eslint/no-restricted-properties": [
            "error",
            ...["globalThis", "window"].flatMap((object) =>
              REAL_TIME_GLOBALS.map((property) => ({ object, property, message: REAL_TIME })),
            ),
          ],
        },
      },
    ],
  }),
  fmt: {
    ...fmt,
    ignorePatterns: [...fmt.ignorePatterns, ...GENERATED, "tests/visual/__screenshots__/**"],
  },
});

export default config;

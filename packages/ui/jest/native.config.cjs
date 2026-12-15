// Shared Jest preset for every *.native.test.tsx suite. The plain "jest-expo"
// preset keeps the full babel transform options resolved by jest-expo — its presets must apply
// to files in the hoisted workspace node_modules, which sit outside each package root.
const path = require("node:path");

const { TEST_TIMEOUT_MS, testWorkers } = require("./test-budget.cjs");

const jestPreset = /** @type {{ transform: Record<string, unknown> }} */ (
  require("jest-expo/jest-preset")
);

const [babelJestPath, babelOptions] = /** @type {[string, Record<string, unknown>]} */ (
  jestPreset.transform[String.raw`\.[jt]sx?$`]
);

// babel-preset-expo runs the React Compiler only when the caller opts in
// (`supportsReactCompiler`) and skips dependencies (`isNodeModule`) — both flags Metro sets per
// file. Jest's caller is static, so opt in once and let an override flip `isNodeModule` for
// dependency paths; workspace packages resolve to realpaths under Jest, exactly the paths Metro
// sees through enableSymlinks. The `test` glob must stay a string: Jest serializes transformer
// options to its workers, which drops functions.
const compilerCaller = {
  ...babelOptions.caller,
  supportsReactCompiler: true,
  isNodeModule: false,
};
const babelTransform = [
  babelJestPath,
  {
    ...babelOptions,
    caller: compilerCaller,
    overrides: [
      ...(babelOptions.overrides ?? []),
      {
        test: "**/node_modules/**",
        caller: { ...compilerCaller, isNodeModule: true },
      },
    ],
  },
];

const transform = {
  ...jestPreset.transform,
  [String.raw`\.[jt]sx?$`]: babelTransform,
  [String.raw`\.mjs$`]: babelTransform,
};

const workers = testWorkers();

/** @type {import("jest").Config} */
module.exports = {
  ...jestPreset,
  transform,
  // Documented Reanimated 4 jest setup layered over the React Native preset resolver.
  resolver: require.resolve("./resolver.config.cjs"),
  cacheDirectory: path.join(__dirname, ".cache"),
  ...(workers === undefined ? {} : { maxWorkers: workers }),
  // The React Native preset leaks module state across the files a worker runs, so a worker that
  // crosses the limit is recycled between files instead of growing until V8 aborts.
  workerIdleMemoryLimit: "1GB",
  workerGracefulExitTimeout: 10_000,
  testTimeout: TEST_TIMEOUT_MS,
  coverageReporters: ["text", "json-summary"],
  setupFiles: [...jestPreset.setupFiles, "react-native-gesture-handler/jestSetup"],
  setupFilesAfterEnv: [
    require.resolve("./worker-realm.setup.cjs"),
    require.resolve("./teardown.setup.cjs"),
  ],
  moduleNameMapper: {
    ...jestPreset.moduleNameMapper,
    useEnsureGestureHandlerRootView$: require.resolve("./use-ensure-root-view.mock.cjs"),
    "^react-native-safe-area-context$":
      require.resolve("./react-native-safe-area-context.mock.cjs"),
    // @expo/ui controls are native views; map every entry point the code imports to RN stubs.
    "^@react-native-masked-view/masked-view$": "<rootDir>/testing/masked-view.tsx",
    "^@expo/ui/swift-ui/modifiers$": "<rootDir>/testing/expo-ui-swift-modifiers.ts",
    "^@expo/ui/swift-ui$": "<rootDir>/testing/expo-ui-swift.tsx",
    "^@expo/ui/jetpack-compose$": "<rootDir>/testing/expo-ui-jetpack.tsx",
    "^react-native-keyboard-controller$": "react-native-keyboard-controller/jest",
    "^react-native-screens/experimental$": "<rootDir>/testing/react-native-screens.ts",
    "^@lodev09/react-native-true-sheet$": "@lodev09/react-native-true-sheet/mock",
    "^react-native-reanimated$": require.resolve("./react-native-reanimated.mock.cjs"),
    "^react-native-worklets$": "react-native-worklets/lib/module/mock.js",
    // uniwind's native theme runtime never initializes under jest — resolve colour utilities
    // against the generated light tokens so components paint deterministic styles.
    "^uniwind$": "<rootDir>/testing/uniwind.ts",
    "\\.webp$": require.resolve("./webp-asset.mock.cjs"),
  },
  transformIgnorePatterns: [
    // Bun's isolated store nests the real package below `.bun/<store>/node_modules`; both the
    // direct and nested shapes must be matched or the first `node_modules` segment wins.
    String.raw`/node_modules/(?!\.bun/|react-native|@react-native|@react-native-community|expo|@expo|uniwind|react-native-safe-area-context|react-native-keyboard-controller|@lodev09/react-native-true-sheet|react-native-gesture-handler|react-native-zoom-toolkit|react-native-reanimated|react-native-worklets|standard-navigation|js-sha256|@qntx|@noble|@scure|micro-packed|culori|marked)`,
    String.raw`/node_modules/\.bun/[^/]+/node_modules/(?!(react-native|@react-native|@react-native-community|expo|@expo|uniwind|react-native-safe-area-context|react-native-keyboard-controller|@lodev09/react-native-true-sheet|react-native-gesture-handler|react-native-zoom-toolkit|react-native-reanimated|react-native-worklets|standard-navigation|js-sha256|@qntx|@noble|@scure|micro-packed|culori|marked))`,
    "/node_modules/react-native-reanimated/plugin/",
    "/node_modules/@react-native/babel-preset/",
  ],
};

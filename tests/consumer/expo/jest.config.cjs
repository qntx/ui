const jestPreset = require("jest-expo/jest-preset");

const [babelJestPath, babelOptions] = jestPreset.transform[String.raw`\.[jt]sx?$`];

/** @type {import("jest").Config} */
module.exports = {
  preset: "jest-expo",
  transform: {
    ...jestPreset.transform,
    [String.raw`\.mjs$`]: [babelJestPath, babelOptions],
  },
  setupFiles: ["react-native-gesture-handler/jestSetup", "<rootDir>/jest.setup.cjs"],
  transformIgnorePatterns: [
    "/node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|uniwind|@qntx/ui|react-native-.*|@lodev09/react-native-true-sheet|@react-native-masked-view/.*))",
  ],
  moduleNameMapper: {
    "^@lodev09/react-native-true-sheet$": "@lodev09/react-native-true-sheet/mock",
    "^react-native-keyboard-controller$": "react-native-keyboard-controller/jest",
    "^react-native-safe-area-context$": "react-native-safe-area-context/jest/mock",
    "^react-native-worklets$": "react-native-worklets/lib/module/mock.js",
    "^expo-audio$": require.resolve("@qntx/ui/testing/expo-media"),
    "^expo-video$": require.resolve("@qntx/ui/testing/expo-media"),
    "^@expo/ui/swift-ui$": require.resolve("@qntx/ui/testing/expo-ui-swift"),
    "^@expo/ui/swift-ui/modifiers$": require.resolve("@qntx/ui/testing/expo-ui-swift-modifiers"),
    "^@expo/ui/jetpack-compose$": require.resolve("@qntx/ui/testing/expo-ui-jetpack"),
    "^@react-native-masked-view/masked-view$": require.resolve("@qntx/ui/testing/masked-view"),
    "^react-native-screens/experimental$": require.resolve("@qntx/ui/testing/react-native-screens"),
    "^uniwind$": require.resolve("./src/testing-uniwind.ts"),
  },
};

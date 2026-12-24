const preset = require("./jest/native.config.cjs");

/** @type {import("jest").Config} */
module.exports = {
  ...preset,
  rootDir: ".",
  testMatch: ["<rootDir>/src/**/*.native.test.tsx", "<rootDir>/conformance/*.native.test.tsx"],
  coverageThreshold: {
    global: {
      branches: 72,
      functions: 79,
      lines: 85,
      statements: 85,
    },
  },
};

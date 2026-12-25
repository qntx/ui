const base = require("./jest.config.cjs");
const moduleNameMapper = { ...base.moduleNameMapper };
delete moduleNameMapper["^uniwind$"];

/** Runtime proof for the exact stylesheet object extracted from the packed Metro export. */
module.exports = {
  ...base,
  moduleNameMapper,
  testMatch: ["**/runtime/uniwind-runtime.tsx"],
};

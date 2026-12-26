const base = require("./jest.config.cjs");
const moduleNameMapper = { ...base.moduleNameMapper };
delete moduleNameMapper["^uniwind$"];

const pattern = String.raw`\.[jt]sx?$`;
const [babel, options] = base.transform[pattern];

// Mirror Metro's host substitution in the packed UI, leaving Uniwind's own imports intact.
const uniwindHosts = () => ({
  visitor: {
    ImportDeclaration({ node }) {
      if (node.source.value === "react-native") {
        node.source.value = "uniwind/components";
      }
    },
  },
});

module.exports = {
  ...base,
  transform: {
    ...base.transform,
    [pattern]: [
      babel,
      {
        ...options,
        overrides: [{ test: /@qntx\/ui\/dist\/native\//, plugins: [uniwindHosts] }],
      },
    ],
  },
  moduleNameMapper,
  testMatch: ["**/runtime/uniwind-runtime.tsx"],
};

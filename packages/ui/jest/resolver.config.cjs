// Composed jest resolver: Reanimated 4's documented jest resolver maps its own
// `initializers` (and the other jest-web modules) away from the .native sources, which is what
// keeps `require("react-native-reanimated/mock")` from initializing JSReanimated's
// setCSSEventHandler. Everything else keeps the React Native preset resolver (its packageFilter
// drops react-native's `exports` map for subpath mocks), including the fallback requests the
// reanimated resolver forwards to `options.defaultResolver`.
const rnResolve = require("@react-native/jest-preset/jest/resolver.js");
const reanimatedResolve = require("react-native-reanimated/jest/resolver.js");

/**
 * @typedef {object} ResolverOptions
 * @property {string} basedir
 * @property {(path: string, options: ResolverOptions) => string} defaultResolver
 */
/** @typedef {(path: string, options: ResolverOptions) => string} SyncResolver */

/** @type {SyncResolver} */
const rnResolver = (request, options) => /** @type {string} */ (rnResolve(request, options));
/** @type {SyncResolver} */
const reanimatedResolver = (request, options) =>
  /** @type {string} */ (reanimatedResolve(request, options));

/** @type {SyncResolver} */
module.exports = (request, options) => {
  const scoped = [options.basedir, request].some((part) =>
    ["react-native-reanimated", "react-native-worklets"].some((name) => part.includes(name)),
  );
  if (scoped) {
    const jestDefault = options.defaultResolver;
    return reanimatedResolver(request, {
      ...options,
      defaultResolver: (innerRequest, innerOptions) =>
        rnResolver(innerRequest, {
          ...innerOptions,
          defaultResolver: jestDefault,
        }),
    });
  }
  return rnResolver(request, options);
};

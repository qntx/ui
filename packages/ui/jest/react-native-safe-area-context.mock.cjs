// react-native-safe-area-context reads native insets that do not exist under jest. The mock keeps
// the real provider contract — explicit initialMetrics win — while unwrapped suites get zero insets.
const React = require("react");
const { View } = require("react-native");

const zeroInsets = { top: 0, bottom: 0, left: 0, right: 0 };
const defaultFrame = { x: 0, y: 0, width: 402, height: 874 };
const SafeAreaInsetsContext = React.createContext(zeroInsets);
const SafeAreaFrameContext = React.createContext(defaultFrame);

function SafeAreaProvider({ initialMetrics, children, ...props }) {
  return React.createElement(
    SafeAreaInsetsContext.Provider,
    { value: initialMetrics?.insets ?? zeroInsets },
    React.createElement(
      SafeAreaFrameContext.Provider,
      { value: initialMetrics?.frame ?? defaultFrame },
      React.createElement(View, props, children),
    ),
  );
}

function SafeAreaView({ children, ...props }) {
  return React.createElement(View, props, children);
}

module.exports = {
  SafeAreaProvider,
  SafeAreaView,
  SafeAreaInsetsContext,
  SafeAreaFrameContext,
  useSafeAreaInsets: () => React.useContext(SafeAreaInsetsContext) ?? zeroInsets,
  useSafeAreaFrame: () => React.useContext(SafeAreaFrameContext) ?? defaultFrame,
  initialWindowMetrics: { frame: defaultFrame, insets: zeroInsets },
};

/**
 * Animations aren't under test, and Reanimated's own mock needs a browser DOM, so
 * animated components render as their plain React Native equivalents.
 */
const React = require('react');
const ReactNative = require('react-native');

function useSharedValue(initial) {
  const [shared] = React.useState(() => {
    let value = initial;
    return {
      get: () => value,
      set: (next) => {
        value = next;
      },
    };
  });
  return shared;
}

const transition = { duration: () => transition };

const Animated = {
  get View() {
    return ReactNative.View;
  },
  get Text() {
    return ReactNative.Text;
  },
  get ScrollView() {
    return ReactNative.ScrollView;
  },
  get FlatList() {
    return ReactNative.FlatList;
  },
  createAnimatedComponent: (Component) => Component,
};

module.exports = {
  __esModule: true,
  default: Animated,
  createAnimatedComponent: Animated.createAnimatedComponent,
  useSharedValue,
  useAnimatedStyle: () => ({}),
  withTiming: (value) => value,
  LinearTransition: transition,
};

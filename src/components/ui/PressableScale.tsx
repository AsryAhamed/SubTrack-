import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
};

/** A press that settles into the surface. Reanimated honours Reduce Motion. */
export function PressableScale({ style, scaleTo = 0.97, onPressIn, onPressOut, ...rest }: Props) {
  const pressed = useSharedValue(0);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.get() * (1 - scaleTo) }],
    opacity: 1 - pressed.get() * 0.12,
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      onPressIn={(event) => {
        pressed.set(withTiming(1, { duration: 90 }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.set(withTiming(0, { duration: 180 }));
        onPressOut?.(event);
      }}
      style={[style, animated]}
      {...rest}
    />
  );
}

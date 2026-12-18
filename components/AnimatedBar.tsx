import { useEffect, useRef } from "react";
import { Animated, type StyleProp, type ViewStyle } from "react-native";
import { spring, useReducedMotion } from "../lib/motion";

type Props = { value: number; trackStyle: StyleProp<ViewStyle>; fillStyle: StyleProp<ViewStyle> };

/** A progress bar whose fill springs to its new value. `value` runs from 0 to 1. */
export default function AnimatedBar({ value, trackStyle, fillStyle }: Props) {
  const reduced = useReducedMotion();
  const clamped = Math.min(1, Math.max(0, value));
  const fill = useRef(new Animated.Value(clamped)).current;
  useEffect(() => {
    if (reduced) { fill.setValue(clamped); return; }
    Animated.spring(fill, { toValue: clamped, useNativeDriver: false, ...spring.smooth }).start();
  }, [fill, clamped, reduced]);
  return (
    <Animated.View style={trackStyle} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}>
      <Animated.View style={[fillStyle, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"], extrapolate: "clamp" }) }]} />
    </Animated.View>
  );
}

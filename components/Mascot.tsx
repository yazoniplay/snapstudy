import { useEffect, useRef } from "react";
import { Animated, type StyleProp, type ViewStyle } from "react-native";
import { springConfig, useReducedMotion } from "../lib/motion";

const POSES = {
  reading: require("../assets/mascot/reading.png"),
  wink: require("../assets/mascot/wink.png"),
  cheer: require("../assets/mascot/cheer.png"),
  excited: require("../assets/mascot/excited.png"),
  love: require("../assets/mascot/love.png"),
  blush: require("../assets/mascot/blush.png"),
  glasses: require("../assets/mascot/glasses.png"),
  sad: require("../assets/mascot/sad.png"),
  confused: require("../assets/mascot/confused.png"),
} as const;

export type MascotPose = keyof typeof POSES;

const LAUNCH = springConfig(0.42, 0.55);

/** The SnapStudy mascot. It springs up from below, and hops once more when celebrating. */
export default function Mascot({ pose, size = 120, celebrate = false, style }: { pose: MascotPose; size?: number; celebrate?: boolean; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const rise = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) { rise.setValue(1); hop.setValue(0); return; }
    rise.setValue(0);
    hop.setValue(0);
    const jump = Animated.sequence([
      Animated.spring(rise, { toValue: 1, useNativeDriver: true, ...LAUNCH }),
      ...(celebrate ? [
        Animated.timing(hop, { toValue: 1, duration: 140, useNativeDriver: true }),
        Animated.spring(hop, { toValue: 0, useNativeDriver: true, ...LAUNCH }),
      ] : []),
    ]);
    jump.start();
    return () => jump.stop();
  }, [pose, celebrate, reduced, rise, hop]);

  return (
    <Animated.View style={[{ width: size, height: size }, style, {
      opacity: rise.interpolate({ inputRange: [0, 0.25], outputRange: [0, 1], extrapolate: "clamp" }),
      transform: [
        { translateY: Animated.add(rise.interpolate({ inputRange: [0, 1], outputRange: [size * 0.8, 0] }), hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.16] })) },
        // Stretches while in the air and settles back to its own shape.
        { scaleY: rise.interpolate({ inputRange: [0, 0.6, 1, 1.15], outputRange: [0.7, 1.08, 1, 0.94] }) },
        { scaleX: rise.interpolate({ inputRange: [0, 0.6, 1, 1.15], outputRange: [1.18, 0.95, 1, 1.05] }) },
      ],
    }]}>
      <Animated.Image source={POSES[pose]} style={{ width: size, height: size }} resizeMode="contain" accessibilityIgnoresInvertColors />
    </Animated.View>
  );
}

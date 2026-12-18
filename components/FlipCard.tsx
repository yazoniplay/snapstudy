import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import SpringPressable from "./SpringPressable";
import { springTo, useReducedMotion } from "../lib/motion";

type Props = {
  front: ReactNode;
  back: ReactNode;
  flipped: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  /** Changes when a different card is shown, so the new card starts on its front. */
  resetKey?: string | number;
  faceStyle?: StyleProp<ViewStyle>;
  /** Vertical and horizontal padding the face adds around its content. */
  padding?: number;
  minHeight?: number;
};

/**
 * A card that turns over on a spring. Both faces are always mounted so the turn shows real content on each side;
 * the card is as tall as its taller face so nothing clips.
 */
export default function FlipCard({ front, back, flipped, onPress, accessibilityLabel, resetKey, faceStyle, padding = 25, minHeight = 300 }: Props) {
  const reduced = useReducedMotion();
  const flip = useRef(new Animated.Value(flipped ? 1 : 0)).current;
  const previousKey = useRef(resetKey);
  const [frontHeight, setFrontHeight] = useState(0);
  const [backHeight, setBackHeight] = useState(0);

  useEffect(() => {
    const target = flipped ? 1 : 0;
    if (previousKey.current !== resetKey) {
      previousKey.current = resetKey;
      flip.stopAnimation();
      flip.setValue(target);
      return;
    }
    if (reduced) { flip.setValue(target); return; }
    springTo(flip, target, "bouncy").start();
  }, [flip, flipped, reduced, resetKey]);

  const height = Math.max(minHeight, frontHeight + padding * 2, backHeight + padding * 2);
  const turn = (from: string, to: string) => ({
    transform: [{ perspective: 1400 }, { rotateY: flip.interpolate({ inputRange: [0, 1], outputRange: [from, to] }) }],
  });
  // Fade each face across the midpoint as well, so platforms that ignore backfaceVisibility still look right.
  const frontOpacity = flip.interpolate({ inputRange: [0, 0.49, 0.51, 1], outputRange: [1, 1, 0, 0] });
  const backOpacity = flip.interpolate({ inputRange: [0, 0.49, 0.51, 1], outputRange: [0, 0, 1, 1] });

  return (
    <SpringPressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} pressScale={0.985} style={{ height }}>
      <Animated.View
        style={[faceStyle, s.face, { height, opacity: frontOpacity }, turn("0deg", "180deg")]}
        accessibilityElementsHidden={flipped}
        importantForAccessibility={flipped ? "no-hide-descendants" : "auto"}
        pointerEvents="none"
      >
        <View style={s.content} onLayout={event => setFrontHeight(event.nativeEvent.layout.height)}>{front}</View>
      </Animated.View>
      <Animated.View
        style={[faceStyle, s.face, { height, opacity: backOpacity }, turn("180deg", "360deg")]}
        accessibilityElementsHidden={!flipped}
        importantForAccessibility={flipped ? "auto" : "no-hide-descendants"}
        pointerEvents="none"
      >
        <View style={s.content} onLayout={event => setBackHeight(event.nativeEvent.layout.height)}>{back}</View>
      </Animated.View>
    </SpringPressable>
  );
}

const s = StyleSheet.create({
  face: { position: "absolute", top: 0, left: 0, right: 0, backfaceVisibility: "hidden", justifyContent: "center", alignItems: "center" },
  content: { alignItems: "center", alignSelf: "stretch" },
});

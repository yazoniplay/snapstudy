import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import SpringPressable from "./SpringPressable";
import { springTo, useReducedMotion } from "../lib/motion";

export type OptionState = "idle" | "correct" | "wrong" | "missed" | "dim";

type Props = {
  children: ReactNode;
  state: OptionState;
  disabled: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  style: StyleProp<ViewStyle>;
};

const GOOD = "#34A56A";
const BAD = "#E05A5A";

/** An answer choice. The right one pops, a wrong pick shakes, the rest fade back. */
export default function QuizOption({ children, state, disabled, onPress, accessibilityLabel, style }: Props) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const dim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduced) { dim.setValue(state === "dim" ? 0.5 : 1); return; }
    Animated.timing(dim, { toValue: state === "dim" ? 0.5 : 1, duration: 200, useNativeDriver: true }).start();
    if (state === "correct" || state === "missed") {
      const delay = state === "missed" ? 380 : 0;
      Animated.sequence([
        Animated.delay(delay),
        springTo(scale, 1.035, "snappy"),
        springTo(scale, 1, "bouncy"),
      ]).start();
    } else if (state === "wrong") {
      shake.setValue(0);
      const step = (to: number) => Animated.timing(shake, { toValue: to, duration: 55, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
      Animated.sequence([step(-9), step(9), step(-6), step(6), step(0)]).start();
    }
  }, [state, reduced, scale, shake, dim]);

  const icon = state === "correct" || state === "missed" ? "checkmark-circle" : state === "wrong" ? "close-circle" : null;
  return (
    <Animated.View style={{ opacity: dim, transform: [{ translateX: shake }, { scale }] }}>
      <SpringPressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} disabled={disabled} onPress={onPress} pressScale={0.985} style={style}>
        <View style={s.row}>
          <View style={s.label}>{children}</View>
          {icon && <Ionicons name={icon} size={22} color={state === "wrong" ? BAD : GOOD} />}
        </View>
      </SpringPressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  label: { flex: 1 },
});

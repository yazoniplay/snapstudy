import { useRef, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, type AccessibilityState, type StyleProp, type ViewStyle } from "react-native";
import { springTo, useReducedMotion } from "../lib/motion";

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityRole?: "button" | "switch";
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
  onHoverIn?: () => void;
  onHoverOut?: () => void;
  /** Raise slightly on pointer hover (web and desktop). */
  hoverLift?: boolean;
  /** Scale while pressed. Smaller values feel heavier. */
  pressScale?: number;
};

/**
 * Pressable that shrinks under the finger and springs back on release.
 * Layout props are copied to the animated wrapper so flex rows and grids keep working.
 */
export default function SpringPressable({
  children, style, onPress, disabled, accessibilityRole, accessibilityLabel, accessibilityState,
  onHoverIn, onHoverOut, hoverLift = false, pressScale = 0.96,
}: Props) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const hoverY = useRef(new Animated.Value(0)).current;
  const layout = StyleSheet.flatten(style) || {};
  const press = (pressed: boolean) => { if (!reduced) springTo(scale, pressed ? pressScale : 1, "snappy").start(); };
  const hover = (hovered: boolean) => { if (hoverLift && !reduced) springTo(hoverY, hovered ? -2 : 0, "snappy").start(); };
  return (
    <Animated.View
      style={[
        {
          flex: layout.flex, flexGrow: layout.flexGrow, flexShrink: layout.flexShrink, flexBasis: layout.flexBasis,
          width: layout.width, minWidth: layout.minWidth, maxWidth: layout.maxWidth, alignSelf: layout.alignSelf,
          height: layout.height, minHeight: layout.minHeight, maxHeight: layout.maxHeight,
        },
        { transform: [{ scale }, { translateY: hoverY }] },
      ]}
    >
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={accessibilityState}
        onPressIn={() => press(true)}
        onPressOut={() => press(false)}
        onHoverIn={() => { hover(true); onHoverIn?.(); }}
        onHoverOut={() => { hover(false); onHoverOut?.(); }}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

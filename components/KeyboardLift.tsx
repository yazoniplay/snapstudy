import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { Animated, Keyboard, Platform, ScrollView, type KeyboardEvent, type StyleProp, type View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { springTo, useReducedMotion } from "../lib/motion";

const SHOW_EVENT = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
const HIDE_EVENT = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

/** How far the keyboard covers the bottom of a view. Falls back to the keyboard height if the view could not be measured. */
export function keyboardOverlap(viewY: number, viewHeight: number, keyboardTop: number, keyboardHeight: number) {
  if (viewHeight <= 0) return keyboardHeight;
  return Math.max(0, viewY + viewHeight - keyboardTop);
}

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Called when the keyboard starts to open, for example to scroll a message list to its end. */
  onKeyboardShow?: () => void;
};

/**
 * Lifts its content above the on-screen keyboard with a spring.
 *
 * The lift is the overlap between this view and the keyboard, measured on screen,
 * so it works with edge-to-edge windows and does nothing when the system already
 * resized the window. The view shrinks (padding) rather than slides, so lists keep
 * their scroll position and bottom-docked inputs stay visible.
 */
export default function KeyboardLift({ children, style, onKeyboardShow }: Props) {
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const container = useRef<View>(null);
  const lift = useRef(new Animated.Value(0)).current;
  const onShowRef = useRef(onKeyboardShow);
  onShowRef.current = onKeyboardShow;

  useEffect(() => {
    if (Platform.OS === "web") return;
    const move = (target: number, preset: "bouncy" | "smooth") => {
      if (reduced) { lift.setValue(target); return; }
      // Padding is a layout property, so this spring must run on the JS driver.
      springTo(lift, target, preset, { useNativeDriver: false }).start();
    };
    const show = Keyboard.addListener(SHOW_EVENT, (event: KeyboardEvent) => {
      const keyboardTop = event.endCoordinates.screenY;
      const fallback = event.endCoordinates.height;
      const node = container.current;
      if (!node) { move(fallback, "bouncy"); onShowRef.current?.(); return; }
      node.measureInWindow((_x, y, _width, height) => {
        const overlap = keyboardOverlap(y, height, keyboardTop, fallback);
        // Android can leave the gesture-navigation strip below the IME. Keep
        // the composer above that strip as well as above the keyboard itself.
        const navigationClearance = Platform.OS === "android" ? Math.max(insets.bottom, 24) : 0;
        move(overlap + navigationClearance, "bouncy");
        onShowRef.current?.();
      });
    });
    const hide = Keyboard.addListener(HIDE_EVENT, () => move(0, "smooth"));
    return () => { show.remove(); hide.remove(); };
  }, [insets.bottom, lift, reduced]);

  return <Animated.View ref={container} style={[style, { paddingBottom: lift }]}>{children}</Animated.View>;
}

/** Keeps the newest message in view when the keyboard opens. */
export function useScrollToEndOnKeyboard(scrollRef: RefObject<ScrollView | null>) {
  useEffect(() => {
    if (Platform.OS === "web") return;
    const subscription = Keyboard.addListener(SHOW_EVENT, () => {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    });
    return () => subscription.remove();
  }, [scrollRef]);
}

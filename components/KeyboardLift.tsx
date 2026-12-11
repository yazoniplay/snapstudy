import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { Animated, Keyboard, Platform, ScrollView, TextInput, type KeyboardEvent, type StyleProp, type View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { springTo, useReducedMotion } from "../lib/motion";

const SHOW_EVENT = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
const HIDE_EVENT = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

/** How far the keyboard covers the bottom of a view. Falls back to the keyboard height if the view could not be measured. */
export function keyboardOverlap(viewY: number, viewHeight: number, keyboardTop: number, keyboardHeight: number) {
  if (viewHeight <= 0) return keyboardHeight;
  return Math.max(0, viewY + viewHeight - keyboardTop);
}

/** Space kept between the focused input and the top of the keyboard. */
const INPUT_GAP = 14;
const MAX_SETTLE_PASSES = 2;

/**
 * How much further to lift so the focused input clears the keyboard. Android reports the keyboard's
 * screenY without the system navigation bar, so the real top is `navInset` above it. Returns 0 when
 * the input is already clear.
 */
export function inputResidual(inputBottom: number, keyboardTop: number, navInset: number, gap = INPUT_GAP) {
  const clearTop = keyboardTop - Math.max(0, navInset) - gap;
  return Math.max(0, Math.round(inputBottom - clearTop));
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
  const current = useRef(0);
  const onShowRef = useRef(onKeyboardShow);
  onShowRef.current = onKeyboardShow;

  useEffect(() => {
    if (Platform.OS === "web") return;
    const move = (target: number, preset: "bouncy" | "smooth", done?: () => void) => {
      current.current = target;
      if (reduced) { lift.setValue(target); done?.(); return; }
      // Padding is a layout property, so this spring must run on the JS driver.
      springTo(lift, target, preset, { useNativeDriver: false }).start(() => done?.());
    };
    // The formula above assumes how the window and keyboard are reported. Rather than trust it,
    // look at where the focused input actually ended up and lift the remainder if it is still covered.
    const settle = (keyboardTop: number, maxLift: number, pass = 0) => {
      const input = TextInput.State.currentlyFocusedInput?.();
      if (!input || pass >= MAX_SETTLE_PASSES) return;
      input.measureInWindow((_x, y, _width, height) => {
        const extra = inputResidual(y + height, keyboardTop, Platform.OS === "android" ? insets.bottom : 0);
        const target = Math.min(current.current + extra, maxLift);
        if (extra < 2 || target <= current.current) return;
        move(target, "smooth", () => settle(keyboardTop, maxLift, pass + 1));
      });
    };
    const show = Keyboard.addListener(SHOW_EVENT, (event: KeyboardEvent) => {
      const keyboardTop = event.endCoordinates.screenY;
      const fallback = event.endCoordinates.height;
      // Never lift further than the keyboard plus the navigation bar and a little slack.
      const maxLift = fallback + Math.max(insets.bottom, 24) + 48;
      const node = container.current;
      if (!node) { move(fallback, "bouncy"); onShowRef.current?.(); return; }
      node.measureInWindow((_x, y, _width, height) => {
        const overlap = keyboardOverlap(y, height, keyboardTop, fallback);
        // Android can leave the gesture-navigation strip below the IME. Keep
        // the composer above that strip as well as above the keyboard itself.
        const navigationClearance = Platform.OS === "android" ? Math.max(insets.bottom, 24) : 0;
        move(overlap + navigationClearance, "bouncy", () => settle(keyboardTop, maxLift));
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

import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated } from "react-native";

/**
 * Spring physics modelled on Apple's (response, dampingFraction) parameters.
 * response = time in seconds for one oscillation cycle (lower is snappier).
 * dampingFraction = 1 settles with no overshoot, below 1 overshoots and bounces.
 * React Native expects stiffness/damping/mass, so convert with unit mass.
 */
export function springConfig(response: number, dampingFraction: number) {
  const stiffness = Math.pow((2 * Math.PI) / response, 2);
  const damping = (4 * Math.PI * dampingFraction) / response;
  return { stiffness, damping, mass: 1 };
}

export const spring = {
  /** Taps, toggles and small state changes. Fast, barely any overshoot. */
  snappy: springConfig(0.32, 0.86),
  /** Screens, sheets and layout changes. Settles cleanly with no bounce. */
  smooth: springConfig(0.48, 1),
  /** Entrances that should feel alive: logos, rewards, first appearance. */
  bouncy: springConfig(0.55, 0.68),
} as const;

export type SpringName = keyof typeof spring;

/** Animate a value to a target with a named spring. Always uses the native driver. */
export function springTo(value: Animated.Value, toValue: number, preset: SpringName = "snappy", extra: Partial<Animated.SpringAnimationConfig> = {}) {
  return Animated.spring(value, { toValue, useNativeDriver: true, ...spring[preset], ...extra });
}

/** True when the system asks for reduced motion. Animations should then be skipped or shortened. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduced(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    return () => { active = false; subscription.remove(); };
  }, []);
  return reduced;
}

import { useEffect, useRef } from "react";
import { Animated, Easing, Image, StyleSheet, View } from "react-native";
import { springTo, useReducedMotion } from "../lib/motion";

const ART = {
  lit: [require("../assets/streak/lit-outer.png"), require("../assets/streak/lit-inner.png"), require("../assets/streak/lit-core.png")],
  unlit: [require("../assets/streak/unlit-outer.png"), require("../assets/streak/unlit-inner.png"), require("../assets/streak/unlit-core.png")],
} as const;
const GLOW = require("../assets/streak/glow.png");
const EMBERS = [{ x: -0.3, delay: 0, size: 0.055 }, { x: 0.28, delay: 520, size: 0.04 }, { x: -0.08, delay: 980, size: 0.032 }];

type Props = {
  size?: number;
  lit: boolean;
  /** Inline use in chips and the week strip: the flame still burns, without glow, sparks or entrance. */
  compact?: boolean;
};

function wave(value: Animated.Value, duration: number) {
  const to = (toValue: number) => Animated.timing(value, { toValue, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
  return Animated.loop(Animated.sequence([to(1), to(0)]));
}

/**
 * The streak flame. Three art layers move at different speeds, so it burns instead of just pulsing.
 * Each layer scales from the flame's base. Unlit and reduced-motion flames stay still.
 */
export default function StreakFlame({ size = 112, lit, compact = false }: Props) {
  const reduced = useReducedMotion();
  const enter = useRef(new Animated.Value(reduced || compact ? 1 : 0)).current;
  const layers = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;
  const embers = useRef(EMBERS.map(() => new Animated.Value(0))).current;
  const alive = lit && !reduced;

  useEffect(() => {
    if (reduced || compact) { enter.setValue(1); return; }
    enter.setValue(0);
    springTo(enter, 1, "bouncy").start();
  }, [enter, reduced, lit, compact]);

  useEffect(() => {
    if (!alive) { layers.forEach(value => value.setValue(0)); embers.forEach(value => value.setValue(0)); return; }
    const loops = [wave(layers[0], 900), wave(layers[1], 560), wave(layers[2], 390)];
    const sparks = (compact ? [] : embers).map((value, index) => Animated.loop(Animated.sequence([
      Animated.delay(EMBERS[index].delay),
      Animated.timing(value, { toValue: 1, duration: 1300, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(value, { toValue: 0, duration: 0, useNativeDriver: true }),
    ])));
    [...loops, ...sparks].forEach(animation => animation.start());
    return () => [...loops, ...sparks].forEach(animation => animation.stop());
  }, [alive, layers, embers, compact]);

  // Keep the base planted: after scaling, shift down by what the bottom edge would have moved.
  const burn = (value: Animated.Value, grow: number, lean: number) => {
    const base = size * 0.45;
    return [
      { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, -base * grow] }) },
      { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [-lean, lean] }) },
      { scaleY: value.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + grow] }) },
      { scaleX: value.interpolate({ inputRange: [0, 1], outputRange: [1, 1 - grow * 0.6] }) },
    ];
  };
  // Small flames need bigger movements to be visible at all.
  const boost = compact ? 2 : 1;
  const motions = [burn(layers[0], 0.045 * boost, size * 0.006 * boost), burn(layers[1], 0.1 * boost, size * 0.014 * boost), burn(layers[2], 0.14 * boost, size * 0.01 * boost)];

  return (
    <Animated.View
      style={{ width: size, height: size, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}
      accessible
      accessibilityLabel={lit ? "Streak flame, burning" : "Streak flame, not lit"}
    >
      {lit && !compact && (
        <Animated.Image
          source={GLOW}
          style={{ position: "absolute", left: -size * 0.3, top: -size * 0.22, width: size * 1.6, height: size * 1.6, opacity: layers[0].interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.9] }) }}
        />
      )}
      {(lit ? ART.lit : ART.unlit).map((source, index) => (
        <Animated.View key={index} style={[StyleSheet.absoluteFill, { transform: motions[index] }]}>
          <Image source={source} style={{ width: size, height: size }} />
        </Animated.View>
      ))}
      {lit && !compact && embers.map((value, index) => (
        <View key={index} pointerEvents="none" style={{ position: "absolute", left: size * (0.5 + EMBERS[index].x), top: size * 0.42 }}>
          <Animated.View
            style={{
              width: size * EMBERS[index].size, height: size * EMBERS[index].size, borderRadius: size,
              backgroundColor: "#BDF0FF",
              opacity: value.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
              transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.5] }) }],
            }}
          />
        </View>
      ))}
    </Animated.View>
  );
}

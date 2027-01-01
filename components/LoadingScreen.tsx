import { useEffect, useRef } from "react";
import { Animated, SafeAreaView, StyleSheet, View } from "react-native";
import { LocalizedText as Text } from "./LocalizedText";
import SnapStudyMark from "./SnapStudyMark";
import { useTheme } from "../lib/theme";
import { springTo, useReducedMotion } from "../lib/motion";

const DOT_COUNT = 3;
const DOT_STAGGER_MS = 140;

/**
 * Startup screen: the mark springs in, the name follows, and three dots
 * pass a small wave while the session loads. Nothing else competes for attention.
 */
export default function LoadingScreen() {
  const { colors: c } = useTheme();
  const reduced = useReducedMotion();
  const mark = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const name = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const dots = useRef(Array.from({ length: DOT_COUNT }, () => new Animated.Value(0))).current;
  const edgeGlow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) { edgeGlow.setValue(0.35); return; }
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(edgeGlow, { toValue: 1, duration: 1500, useNativeDriver: true }),
      Animated.timing(edgeGlow, { toValue: 0.22, duration: 1500, useNativeDriver: true }),
    ]));
    pulse.start();
    return () => pulse.stop();
  }, [edgeGlow, reduced]);

  useEffect(() => {
    if (reduced) { mark.setValue(1); name.setValue(1); return; }
    const entrance = Animated.sequence([
      springTo(mark, 1, "bouncy"),
      Animated.delay(60),
      springTo(name, 1, "smooth"),
    ]);
    entrance.start();
    const waves = dots.map((dot, index) => Animated.loop(Animated.sequence([
      Animated.delay(index * DOT_STAGGER_MS),
      springTo(dot, 1, "snappy"),
      springTo(dot, 0, "snappy"),
      Animated.delay((DOT_COUNT - 1 - index) * DOT_STAGGER_MS + 380),
    ])));
    // The wave starts once the name has settled so the entrance stays the one clear moment.
    const waveTimer = setTimeout(() => waves.forEach(wave => wave.start()), 650);
    return () => { clearTimeout(waveTimer); entrance.stop(); waves.forEach(wave => wave.stop()); };
  }, [reduced, mark, name, dots]);

  const markScale = mark.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });
  const nameLift = name.interpolate({ inputRange: [0, 1], outputRange: [10, 0] });

  return (
    <SafeAreaView
      style={[s.safe, { backgroundColor: c.bg }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading SnapStudy"
    >
      <Animated.View pointerEvents="none" style={[s.edgeGlow, { borderColor: c.accent, shadowColor: c.accent, opacity: edgeGlow }]} />
      <View style={s.center}>
        <Animated.View style={{ opacity: mark, transform: [{ scale: markScale }] }}>
          <SnapStudyMark size={96} />
        </Animated.View>
        <Animated.View style={{ opacity: name, transform: [{ translateY: nameLift }] }}>
          <Text style={[s.brand, { color: c.text }]}>SnapStudy</Text>
        </Animated.View>
      </View>
      <View style={s.dots}>
        {dots.map((dot, index) => (
          <Animated.View
            key={index}
            style={[
              s.dot,
              { backgroundColor: c.accent, opacity: reduced ? 0.6 : dot.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) },
              !reduced && { transform: [{ translateY: dot.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) }] },
            ]}
          />
        ))}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, alignItems: "center", justifyContent: "center" },
  edgeGlow: { position: "absolute", top: 5, right: 5, bottom: 5, left: 5, borderWidth: 2, borderRadius: 28, shadowOpacity: 0.9, shadowRadius: 22, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  center: { alignItems: "center", gap: 22 },
  brand: { fontSize: 28, fontWeight: "800", letterSpacing: -0.8 },
  dots: { position: "absolute", bottom: 96, flexDirection: "row", gap: 9, height: 20, alignItems: "flex-end" },
  dot: { width: 8, height: 8, borderRadius: 4 },
});

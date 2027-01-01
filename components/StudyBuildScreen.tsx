import { useEffect, useRef, useState } from "react";
import { Animated, SafeAreaView, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LocalizedText as Text } from "./LocalizedText";
import { useTheme } from "../lib/theme";
import { springTo, useReducedMotion } from "../lib/motion";

type Props = {
  steps: string[];
  /** Index of the step that is running now. */
  index: number;
  language: string;
  hint: string;
};

const STEP_ICONS = ["document-text-outline", "bulb-outline", "albums-outline", "checkmark-done-outline"] as const;
const LINE_WIDTHS = ["100%", "84%", "62%"] as const;
const copy = {
  en: { title: "Building your study set", step: (n: number, total: number) => `Step ${n} of ${total}` },
  sv: { title: "Bygger ditt studiepaket", step: (n: number, total: number) => `Steg ${n} av ${total}` },
  ar: { title: "نبني مجموعتك الدراسية", step: (n: number, total: number) => `الخطوة ${n} من ${total}` },
} as const;

/**
 * Shown while a study set is generated. Each stage is dealt as a flashcard:
 * the card flips to the next stage, its text lines fill in, and the progress bar advances.
 */
export default function StudyBuildScreen({ steps, index, language, hint }: Props) {
  const { colors: c } = useTheme();
  const reduced = useReducedMotion();
  const words = language === "sv" ? copy.sv : language === "ar" ? copy.ar : copy.en;
  const total = Math.max(1, steps.length);
  const [shown, setShown] = useState(index);

  const appear = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const flip = useRef(new Animated.Value(1)).current;
  const progress = useRef(new Animated.Value((index + 1) / total)).current;
  const lines = useRef(LINE_WIDTHS.map(() => new Animated.Value(reduced ? 1 : 0))).current;
  const beat = useRef(new Animated.Value(0)).current;
  const edgeGlow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) { edgeGlow.setValue(0.35); return; }
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(edgeGlow, { toValue: 1, duration: 1350, useNativeDriver: true }),
      Animated.timing(edgeGlow, { toValue: 0.2, duration: 1350, useNativeDriver: true }),
    ]));
    pulse.start();
    return () => pulse.stop();
  }, [edgeGlow, reduced]);

  useEffect(() => { if (!reduced) springTo(appear, 1, "smooth").start(); }, [appear, reduced]);

  useEffect(() => {
    springTo(progress, (index + 1) / total, "smooth", { useNativeDriver: true }).start();
  }, [index, total, progress]);

  // Flip the card to the next stage: squash to an edge, swap the text, spring back open.
  useEffect(() => {
    if (index === shown) return;
    if (reduced) { setShown(index); return; }
    Animated.timing(flip, { toValue: 0, duration: 110, useNativeDriver: true }).start(() => {
      setShown(index);
      springTo(flip, 1, "bouncy").start();
    });
  }, [index, shown, reduced, flip]);

  // Text lines fill in one after another whenever a stage appears.
  useEffect(() => {
    if (reduced) return;
    lines.forEach(line => line.setValue(0));
    const fills = Animated.stagger(120, lines.map(line => springTo(line, 1, "smooth")));
    fills.start();
    return () => fills.stop();
  }, [shown, reduced, lines]);

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(Animated.sequence([springTo(beat, 1, "snappy"), springTo(beat, 0, "snappy"), Animated.delay(500)]));
    loop.start();
    return () => loop.stop();
  }, [beat, reduced]);

  const rise = appear.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: c.bg }]} accessible accessibilityRole="progressbar" accessibilityLabel={`${words.title}. ${steps[index] ?? ""}`}>
      <Animated.View pointerEvents="none" style={[s.edgeGlow, { borderColor: c.accent, shadowColor: c.accent, opacity: edgeGlow }]} />
      <Animated.View style={[s.content, { opacity: appear, transform: [{ translateY: rise }] }]}>
        <Text style={[s.title, { color: c.text }]}>{words.title}</Text>

        <View style={s.deck}>
          <View style={[s.card, s.cardBack2, { backgroundColor: c.surface, borderColor: c.border }]} />
          <View style={[s.card, s.cardBack1, { backgroundColor: c.surface, borderColor: c.border }]} />
          <Animated.View style={[s.card, s.cardFront, { backgroundColor: c.surface, borderColor: c.border, transform: [{ scaleX: flip }, { scale: flip.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }]}>
            <View style={s.cardHead}>
              <View style={[s.iconTile, { backgroundColor: c.accentSoft }]}>
                <Ionicons name={STEP_ICONS[shown % STEP_ICONS.length]} size={20} color={c.accent} />
              </View>
              <Text style={[s.stepLabel, { color: c.muted }]}>{words.step(Math.min(shown + 1, total), total)}</Text>
            </View>
            <Text numberOfLines={2} style={[s.stepTitle, { color: c.text }]}>{steps[shown]}</Text>
            <View style={s.lines}>
              {LINE_WIDTHS.map((width, i) => (
                <Animated.View
                  key={width}
                  style={[s.line, { width, backgroundColor: c.border, transformOrigin: "left center", transform: [{ scaleX: lines[i] }] }]}
                />
              ))}
            </View>
          </Animated.View>
        </View>

        <View style={[s.track, { backgroundColor: c.border }]}>
          <Animated.View style={[s.fill, { backgroundColor: c.accent, transformOrigin: "left center", transform: [{ scaleX: progress }] }]} />
        </View>

        <View style={s.steps}>
          {steps.map((step, i) => {
            const done = i < index;
            const current = i === index;
            return (
              <View key={step} style={s.stepRow}>
                {done ? (
                  <Ionicons name="checkmark-circle" size={18} color={c.accent} />
                ) : current ? (
                  <Animated.View style={[s.currentDot, { borderColor: c.accent, transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }] }]}>
                    <View style={[s.currentCore, { backgroundColor: c.accent }]} />
                  </Animated.View>
                ) : (
                  <View style={[s.futureDot, { borderColor: c.border }]} />
                )}
                <Text style={[s.stepText, { color: done || current ? c.text : c.subtle, fontWeight: current ? "700" : "500" }]}>{step}</Text>
              </View>
            );
          })}
        </View>

        <Text style={[s.hint, { color: c.subtle }]}>{hint}</Text>
      </Animated.View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
  edgeGlow: { position: "absolute", top: 5, right: 5, bottom: 5, left: 5, borderWidth: 2, borderRadius: 28, shadowOpacity: 0.9, shadowRadius: 22, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  content: { width: "100%", maxWidth: 360, alignItems: "stretch" },
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.5, textAlign: "center" },
  deck: { height: 196, marginTop: 28, marginBottom: 26 },
  card: { position: "absolute", left: 0, right: 0, borderRadius: 22, borderWidth: 1 },
  cardBack2: { top: 0, height: 170, marginHorizontal: 26, opacity: 0.55 },
  cardBack1: { top: 10, height: 170, marginHorizontal: 13, opacity: 0.8 },
  cardFront: {
    top: 22, height: 174, padding: 18, justifyContent: "space-between",
    shadowColor: "#0B3550", shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 5,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconTile: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  stepLabel: { fontSize: 12, fontWeight: "600" },
  stepTitle: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3, lineHeight: 23 },
  lines: { gap: 7 },
  line: { height: 7, borderRadius: 4 },
  track: { height: 5, borderRadius: 3, overflow: "hidden" },
  fill: { width: "100%", height: "100%", borderRadius: 3 },
  steps: { marginTop: 20, gap: 11 },
  stepRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepText: { fontSize: 13, flex: 1 },
  currentDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  currentCore: { width: 7, height: 7, borderRadius: 4 },
  futureDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5 },
  hint: { marginTop: 24, fontSize: 12, textAlign: "center" },
});

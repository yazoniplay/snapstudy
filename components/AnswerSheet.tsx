import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, ScrollView, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LocalizedText as Text } from "./LocalizedText";
import Mascot, { type MascotPose } from "./Mascot";
import SpringPressable from "./SpringPressable";
import { springTo, useReducedMotion } from "../lib/motion";
import { playSound } from "../lib/sounds";
import { useTheme } from "../lib/theme";
import { useLanguage } from "../lib/language";
import { tr } from "../lib/i18n/translate";

const GOOD = "#34A56A";
const BAD = "#E05A5A";
const HAPPY: MascotPose[] = ["cheer", "wink", "love", "blush"];
const GENTLE: MascotPose[] = ["confused", "sad"];
const PRAISE = ["Nice one!", "Correct!", "You've got it!", "Great job!"];

type Props = {
  correct: boolean;
  /** Which question this is, so the mascot changes pose from one answer to the next. */
  turn: number;
  /** Right answers in a row, including this one. */
  inARow: number;
  /** The explanation for the answer. */
  children?: ReactNode;
  actionLabel: string;
  onContinue: () => void;
};

/** Slides up after a quiz answer, with the mascot springing out on top of it. */
export default function AnswerSheet({ correct, turn, inARow, children, actionLabel, onContinue }: Props) {
  useLanguage(); // redraw when the language changes
  const { colors: c } = useTheme();
  const [explanationOpen, setExplanationOpen] = useState(false);
  const reduced = useReducedMotion();
  const slide = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const onStreak = correct && inARow >= 3;
  const pose = onStreak ? (inARow % 2 ? "excited" : "glasses") : correct ? HAPPY[turn % HAPPY.length] : GENTLE[turn % GENTLE.length];
  const tone = correct ? GOOD : BAD;

  useEffect(() => {
    if (!reduced) springTo(slide, 1, "smooth").start();
  }, [slide, reduced]);

  // A wrong pick already has its own sound on the option itself.
  useEffect(() => { if (correct) void playSound("pageForward"); }, [correct]);

  return (
    <Animated.View accessibilityLiveRegion="polite" style={[s.sheet, { backgroundColor: c.surface, borderColor: tone, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [360, 0] }) }] }]}>
      <Mascot pose={pose} size={112} celebrate={correct} style={s.mascot} />
      <View style={s.head}>
        <Ionicons name={correct ? "checkmark-circle" : "close-circle"} size={26} color={tone} />
        <Text style={[s.title, { color: tone }]}>{correct ? (onStreak ? tr("{n} in a row!", { n: inARow }) : PRAISE[turn % PRAISE.length]) : "Not quite"}</Text>
      </View>
      {children ? <><SpringPressable accessibilityRole="button" accessibilityLabel={tr("Explain my answer")} onPress={() => setExplanationOpen(value => !value)} style={[s.explainButton, { borderColor: c.border, backgroundColor: c.input }]}><Ionicons name="bulb-outline" size={16} color={c.accent} /><Text style={[s.explainButtonText, { color: c.text }]}>{tr("Explain my answer")}</Text><Ionicons name={explanationOpen ? "chevron-up" : "chevron-down"} size={16} color={c.muted} /></SpringPressable>{explanationOpen ? <View style={s.explanation}><View style={s.explanationHeading}><Ionicons name="school-outline" size={16} color={c.text} /><Text style={[s.explanationTitle, { color: c.text }]}>{tr("Why this answer?")}</Text></View><ScrollView style={s.body} showsVerticalScrollIndicator={false}>{children}</ScrollView></View> : null}</> : null}
      <SpringPressable accessibilityRole="button" accessibilityLabel={actionLabel} onPress={onContinue} style={[s.button, { backgroundColor: tone }]}>
        <Text style={s.buttonText}>{actionLabel}</Text>
      </SpringPressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  // The bottom padding keeps the button clear of the floating Home control.
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopWidth: 2, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 74, gap: 10 },
  mascot: { position: "absolute", right: 12, top: -92 },
  head: { flexDirection: "row", alignItems: "center", gap: 9, paddingRight: 112 },
  title: { fontSize: 21, fontWeight: "900", flexShrink: 1 },
  explainButton: { minHeight: 42, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 8 },
  explainButtonText: { flex: 1, fontSize: 12, fontWeight: "900" },
  explanation: { gap: 7 },
  explanationHeading: { flexDirection: "row", alignItems: "center", gap: 7 },
  explanationTitle: { fontSize: 13, fontWeight: "900" },
  body: { maxHeight: 130 },
  button: { minHeight: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", marginTop: 4 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
});

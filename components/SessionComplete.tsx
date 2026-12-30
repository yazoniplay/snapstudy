import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LocalizedText as Text } from "./LocalizedText";
import SpringPressable from "./SpringPressable";
import StreakCard from "./StreakCard";
import { useReminders } from "../lib/reminders";
import { useLanguage } from "../lib/language";
import { getStreak, loadGamification, type GamificationState } from "../lib/gamification";
import { springTo, useReducedMotion } from "../lib/motion";
import { useTheme } from "../lib/theme";
import PlusUpsell from "./PlusUpsell";

type Props = {
  title: string;
  /** Big result such as "8/10". Omit for sessions without a score. */
  result?: string;
  summary: string;
  xp?: number;
  onDone: () => void;
  onAgain: () => void;
  againLabel: string;
};

/** End-of-session screen: the result, the streak it just kept alive, and a way out. */
export default function SessionComplete({ title, result, summary, xp, onDone, onAgain, againLabel }: Props) {
  const { colors: c } = useTheme();
  const reduced = useReducedMotion();
  const { language } = useLanguage();
  const reminders = useReminders(language);
  const [state, setState] = useState<GamificationState | null>(null);
  const enter = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (!reduced) springTo(enter, 1, "bouncy").start();
  }, [enter, reduced]);

  // The session's XP is saved just before this screen opens, so read again shortly after to catch late writes.
  useEffect(() => {
    let active = true;
    const read = () => loadGamification().then(value => { if (active) setState(value); }).catch(() => {});
    void read();
    const timer = setTimeout(read, 900);
    return () => { active = false; clearTimeout(timer); };
  }, []);

  const streak = state ? getStreak(state) : null;
  const extended = !!streak && streak.activeToday && streak.current > 0;

  return (
    <View style={s.wrap}>
      <Animated.View style={[s.hero, { backgroundColor: c.surface, borderColor: c.border, opacity: enter, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}>
        <View style={[s.badge, { backgroundColor: c.accentSoft }]}><Ionicons name="checkmark" size={26} color={c.accent} /></View>
        <Text style={[s.title, { color: c.text }]}>{title}</Text>
        {result ? <Text style={[s.result, { color: c.text }]}>{result}</Text> : null}
        <Text style={[s.summary, { color: c.muted }]}>{summary}</Text>
        {xp ? <Text style={[s.xp, { color: c.accent }]}>+{xp} XP</Text> : null}
      </Animated.View>

      {extended && <Text style={[s.streakLine, { color: c.text }]}>{streak.current === 1 ? "Streak started. Come back tomorrow." : `${streak.current} day streak. Nice work.`}</Text>}
      <StreakCard state={state ?? undefined} />
      <PlusUpsell />

      {reminders.supported && !reminders.on && (
        <SpringPressable accessibilityRole="button" accessibilityLabel="Remind me to keep my streak" onPress={() => reminders.change(true)} style={[s.secondary, { borderColor: c.accent }]}>
          <Text style={[s.secondaryText, { color: c.text }]}>{reminders.blocked ? "Allow notifications in phone settings" : "Remind me at 19:00"}</Text>
        </SpringPressable>
      )}

      <SpringPressable accessibilityRole="button" accessibilityLabel="Finish studying" onPress={onDone} style={[s.primary, { backgroundColor: c.accent }]}>
        <Text style={[s.primaryText, { color: c.onAccent }]}>Done</Text>
      </SpringPressable>
      <SpringPressable accessibilityRole="button" accessibilityLabel={againLabel} onPress={onAgain} style={[s.secondary, { borderColor: c.border }]}>
        <Text style={[s.secondaryText, { color: c.text }]}>{againLabel}</Text>
      </SpringPressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 14 },
  hero: { borderRadius: 22, borderWidth: 1, padding: 22, alignItems: "center", gap: 8 },
  badge: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  title: { fontSize: 22, fontWeight: "800", textAlign: "center" },
  result: { fontSize: 44, fontWeight: "800", letterSpacing: -1 },
  summary: { fontSize: 14, textAlign: "center" },
  xp: { fontSize: 15, fontWeight: "800" },
  streakLine: { fontSize: 16, fontWeight: "700", textAlign: "center" },
  primary: { paddingVertical: 15, borderRadius: 16, alignItems: "center" },
  primaryText: { fontSize: 16, fontWeight: "800" },
  secondary: { paddingVertical: 14, borderRadius: 16, alignItems: "center", borderWidth: 1 },
  secondaryText: { fontSize: 15, fontWeight: "700" },
});

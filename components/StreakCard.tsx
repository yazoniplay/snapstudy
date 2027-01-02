import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Image, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { LocalizedText as Text } from "./LocalizedText";
import SpringPressable from "./SpringPressable";
import StreakFlame from "./StreakFlame";
import { getActivityDays, getStreak, loadGamification, localDate, type GamificationState } from "../lib/gamification";
import { springTo, useReducedMotion } from "../lib/motion";
import { msUntilMidnight, nextMilestone, timeLeftLabel, weekStrip, type DayStatus } from "../lib/streak-view";
import { useTheme } from "../lib/theme";
import { useLanguage } from "../lib/language";
import { tr } from "../lib/i18n/translate";

const BLUE = "#1C8FF5";
const NIGHT = "#0B2A5B";
const DAY_FROZEN = require("../assets/streak/day-frozen.png");
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

type Props = {
  state?: GamificationState;
};

export default function StreakCard({ state: provided }: Props) {
  useLanguage(); // redraw when the language changes
  const { colors: c } = useTheme();
  const reduced = useReducedMotion();
  const [loaded, setLoaded] = useState<GamificationState | null>(null);
  const [now, setNow] = useState(() => new Date());
  const state = provided ?? loaded;

  useEffect(() => {
    if (provided) return;
    let active = true;
    loadGamification().then(value => { if (active) setLoaded(value); }).catch(() => {});
    return () => { active = false; };
  }, [provided]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const today = localDate(now);
  const streak = useMemo(() => state ? getStreak(state) : null, [state]);
  const days = useMemo(() => state ? weekStrip(getActivityDays(state), state.streakFreezeDates || [], today) : [], [state, today]);
  const current = streak?.current ?? 0;
  const doneToday = !!streak?.activeToday;
  const milestone = nextMilestone(current);

  const numberReveal = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const labelReveal = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const buttonReveal = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      numberReveal.setValue(1); labelReveal.setValue(1); buttonReveal.setValue(1);
      return;
    }
    numberReveal.setValue(0); labelReveal.setValue(0); buttonReveal.setValue(0);
    const entrance = Animated.sequence([
      Animated.delay(360),
      Animated.spring(numberReveal, { toValue: 1, useNativeDriver: true, damping: 10, stiffness: 125, mass: 0.8 }),
      Animated.timing(labelReveal, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(buttonReveal, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    entrance.start();
    return () => entrance.stop();
  }, [current, numberReveal, labelReveal, buttonReveal, reduced]);

  if (!state || !streak) {
    return <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border, minHeight: 250 }]} accessibilityLabel="Loading streak" />;
  }

  const headline = current === 0
    ? "Start your streak today!"
    : doneToday ? "You're on a roll!" : "Keep your streak alive!";
  const detail = current === 0
    ? "Complete a study session to light your first flame."
    : doneToday ? "You've practised today. Come back tomorrow!" : tr("{time} left to keep your streak.", { time: timeLeftLabel(msUntilMidnight(now)) });

  return (
    <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border }]} accessibilityLabel={tr("Study streak, {n} days", { n: current })}>
      <View style={s.hero}>
        <StreakFlame size={128} lit={current > 0} />
        <Animated.View style={{ opacity: numberReveal, transform: [{ scale: numberReveal.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }, { translateY: numberReveal.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>
          <Text style={s.streakNumber}>{current}</Text>
        </Animated.View>
        <Animated.View style={{ opacity: labelReveal, transform: [{ translateY: labelReveal.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
          <Text style={s.streakLabel}>DAY STREAK!</Text>
        </Animated.View>
        <Text style={s.heroCaption}>{doneToday ? "You're building a great habit." : current > 0 ? "Practice every day to keep it going!" : "One small session is all it takes."}</Text>
        <View style={s.bestBadge}>
          <Ionicons name="trophy" size={13} color="#06305C" />
          <Text style={s.bestText}>{tr("BEST: {n} DAYS",{n:Math.max(streak.best, current)})}</Text>
        </View>
      </View>

      <View style={s.calendar}>
        <View style={s.calendarHeader}>
          <Text style={[s.calendarTitle, { color: c.text }]}>YOUR WEEK</Text>
          <Text style={[s.calendarSub, { color: c.muted }]}>Keep showing up</Text>
        </View>
        <View style={s.week}>
          {days.map((day, index) => <DayDot key={day.date} status={day.status} label={WEEKDAYS[index]} reduced={reduced} delay={index * 105} />)}
        </View>
      </View>

      <View style={s.encouragement}>
        <View style={s.encouragementCopy}>
          <Text style={[s.encouragementTitle, { color: c.text }]}>{headline}</Text>
          <Text style={[s.encouragementDetail, { color: c.muted }]}>{detail}</Text>
        </View>
      </View>
      {!doneToday && (
        <Animated.View style={{ opacity: buttonReveal, transform: [{ translateY: buttonReveal.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }}>
        <SpringPressable accessibilityRole="button" accessibilityLabel="Start studying" onPress={() => router.push("/")} style={s.studyButton}>
          <Text style={s.studyButtonText}>LET&apos;S STUDY</Text>
          <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
        </SpringPressable>
        </Animated.View>
      )}

      {milestone && (
        <View style={[s.challenge, { backgroundColor: c.input, borderColor: c.border }]}>
          <View style={s.challengeTop}>
            <View style={s.challengeLabel}>
              <Ionicons name="trophy-outline" size={16} color={BLUE} />
              <Text style={[s.challengeTitle, { color: c.text }]}>{milestone.title}</Text>
            </View>
            <Text style={[s.challengeRemaining, { color: c.muted }]}>{tr("{n} to go",{n:milestone.remaining})}</Text>
          </View>
          <View style={[s.track, { backgroundColor: c.border }]}>
            <View style={[s.trackFill, { width: `${Math.round((milestone.progress ?? 0) * 100)}%` }]} />
          </View>
        </View>
      )}

      <View style={[s.freezeRow, { borderTopColor: c.border }]}>
        <View style={s.freezeIcon}><Ionicons name="snow" size={19} color={BLUE} /></View>
        <View style={s.freezeCopy}>
          <Text style={[s.freezeTitle, { color: c.text }]}>{state.streakFreezes === 1 ? tr("1 STREAK FREEZE") : tr("{n} STREAK FREEZES",{n:state.streakFreezes})}</Text>
          <Text style={[s.freezeDetail, { color: c.muted }]}>Used for you when you miss a day.</Text>
        </View>
      </View>
    </View>
  );
}


function DayDot({ status, label, reduced, delay }: { status: DayStatus; label: string; reduced: boolean; delay: number }) {
  const { colors: c } = useTheme();
  const scale = useRef(new Animated.Value(reduced ? 1 : 0.82)).current;
  useEffect(() => {
    if (reduced) { scale.setValue(1); return; }
    const entrance = Animated.sequence([
      Animated.delay(1120 + delay),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, damping: 8, stiffness: 150, mass: 0.65 }),
    ]);
    entrance.start();
    return () => entrance.stop();
  }, [scale, reduced, status, delay]);

  const done = status === "done";
  const frozen = status === "frozen";
  const spoken = { done: "studied", frozen: "protected by a freeze", today: "not studied yet", missed: "missed", upcoming: "upcoming" }[status];
  return (
    <View style={s.dayCol} accessible accessibilityLabel={`${label}, ${spoken}`}>
      <Animated.View style={[s.dayCircle, {
        backgroundColor: done ? "#1C8FF533" : frozen ? BLUE : status === "today" ? "#1C8FF522" : c.input,
        borderColor: done ? BLUE : frozen ? BLUE : status === "today" ? BLUE : c.border,
        transform: [{ scale }],
      }]}>
        {done && <StreakFlame size={28} lit compact />}
        {frozen && <Image source={DAY_FROZEN} style={s.dayArt} />}
        {status === "today" && <View style={s.todayDot} />}
        {status === "missed" && <Ionicons name="close" size={14} color={c.subtle} />}
      </Animated.View>
      <Text style={[s.dayLabel, { color: status === "today" ? c.text : c.muted }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 22, borderWidth: 1, overflow: "hidden", gap: 0 },
  hero: { alignItems: "center", justifyContent: "center", backgroundColor: NIGHT, paddingTop: 30, paddingBottom: 19, paddingHorizontal: 18 },
  streakNumber: { color: "#FFFFFF", fontSize: 56, lineHeight: 62, fontWeight: "900", letterSpacing: -1.5, marginTop: 1 },
  streakLabel: { color: "#FFFFFF", fontSize: 19, lineHeight: 24, fontWeight: "900", letterSpacing: 0.6 },
  heroCaption: { color: "#BFE3FF", fontSize: 12, fontWeight: "700", marginTop: 7, textAlign: "center" },
  bestBadge: { marginTop: 12, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: "#9BE4FF" },
  bestText: { color: "#06305C", fontSize: 10, fontWeight: "900", letterSpacing: 0.45 },
  calendar: { paddingHorizontal: 18, paddingTop: 17, paddingBottom: 14, gap: 13 },
  calendarHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  calendarTitle: { fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  calendarSub: { fontSize: 11, fontWeight: "600" },
  week: { flexDirection: "row", justifyContent: "space-between" },
  dayCol: { flex: 1, alignItems: "center", gap: 7 },
  dayCircle: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  dayArt: { width: 36, height: 36 },
  todayDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: BLUE },
  dayLabel: { fontSize: 11, fontWeight: "800" },
  encouragement: { paddingHorizontal: 18, paddingTop: 1, paddingBottom: 12 },
  encouragementCopy: { gap: 3 },
  encouragementTitle: { fontSize: 15, fontWeight: "900" },
  encouragementDetail: { fontSize: 12, lineHeight: 17, fontWeight: "600" },
  studyButton: { marginHorizontal: 18, marginBottom: 15, minHeight: 48, borderRadius: 14, backgroundColor: BLUE, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, borderBottomWidth: 4, borderBottomColor: "#1257B8" },
  studyButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "900", letterSpacing: 0.6 },
  challenge: { marginHorizontal: 18, marginBottom: 14, borderRadius: 13, borderWidth: 1, padding: 11, gap: 8 },
  challengeTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  challengeLabel: { flexDirection: "row", alignItems: "center", gap: 7 },
  challengeTitle: { fontSize: 12, fontWeight: "800" },
  challengeRemaining: { fontSize: 11, fontWeight: "700" },
  track: { height: 6, borderRadius: 4, overflow: "hidden" },
  trackFill: { height: 6, borderRadius: 4, backgroundColor: BLUE },
  freezeRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 18, paddingVertical: 13, flexDirection: "row", alignItems: "center", gap: 10 },
  freezeIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: "#E4F6FF", alignItems: "center", justifyContent: "center" },
  freezeCopy: { flex: 1, gap: 2 },
  freezeTitle: { fontSize: 11, fontWeight: "900", letterSpacing: 0.25 },
  freezeDetail: { fontSize: 10, lineHeight: 14, fontWeight: "600" },
});

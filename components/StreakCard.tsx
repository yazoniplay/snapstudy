import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { LocalizedText as Text } from "./LocalizedText";
import SpringPressable from "./SpringPressable";
import { applyStreakFreeze, getActivityDays, getStreak, loadGamification, localDate, type GamificationState } from "../lib/gamification";
import { springTo, useReducedMotion } from "../lib/motion";
import { canUseFreeze, msUntilMidnight, nextMilestone, timeLeftLabel, weekStrip, type DayStatus } from "../lib/streak-view";
import { useTheme } from "../lib/theme";

const ORANGE = "#FF9600";
const ORANGE_LIGHT = "#FFC83D";
const BLUE = "#1CB0F6";
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

type Props = {
  state?: GamificationState;
  onChange?: (state: GamificationState) => void;
};

export default function StreakCard({ state: provided, onChange }: Props) {
  const { colors: c } = useTheme();
  const reduced = useReducedMotion();
  const [loaded, setLoaded] = useState<GamificationState | null>(null);
  const [notice, setNotice] = useState("");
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
  const freezeReady = !!state && canUseFreeze(state, today);

  const flameScale = useRef(new Animated.Value(reduced ? 1 : 0.78)).current;
  const flameGlow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) { flameScale.setValue(1); flameGlow.setValue(0); return; }
    const pop = Animated.spring(flameScale, { toValue: 1, useNativeDriver: true, ...{ damping: 9, stiffness: 150, mass: 0.7 } });
    pop.start();
    if (current > 0) {
      const loop = Animated.loop(Animated.sequence([
        Animated.timing(flameGlow, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(flameGlow, { toValue: 0, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]));
      loop.start();
      return () => loop.stop();
    }
  }, [current, flameGlow, flameScale, reduced]);

  const protectYesterday = useCallback(async () => {
    const result = await applyStreakFreeze();
    setNotice(result.message);
    if (result.used) { setLoaded(result.state); onChange?.(result.state); }
  }, [onChange]);

  if (!state || !streak) {
    return <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border, minHeight: 250 }]} accessibilityLabel="Loading streak" />;
  }

  const headline = current === 0
    ? "Start your streak today!"
    : doneToday ? "You're on a roll!" : "Keep your streak alive!";
  const detail = current === 0
    ? "Complete a study session to light your first flame."
    : doneToday ? "You've practised today. Come back tomorrow!" : timeLeftLabel(msUntilMidnight(now)) + " left to keep your streak.";

  return (
    <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border }]} accessibilityLabel={`Study streak, ${current} days`}>
      <View style={s.hero}>
        <Animated.View style={[s.flameHalo, { opacity: flameGlow.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.28] }), transform: [{ scale: flameGlow.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.12] }) }] }]} />
        <Animated.View style={{ transform: [{ scale: flameScale }] }}>
          <Ionicons name={current > 0 ? "flame" : "flame-outline"} size={72} color={current > 0 ? "#FFFFFF" : "#FFE2A6"} />
        </Animated.View>
        <Text style={s.streakNumber}>{current}</Text>
        <Text style={s.streakLabel}>{current === 1 ? "DAY STREAK!" : "DAY STREAK!"}</Text>
        <Text style={s.heroCaption}>{doneToday ? "You're building a great habit." : current > 0 ? "Practice every day to keep it going!" : "One small session is all it takes."}</Text>
        <View style={s.bestBadge}>
          <Ionicons name="trophy" size={13} color="#7A3D00" />
          <Text style={s.bestText}>BEST: {Math.max(streak.best, current)} DAYS</Text>
        </View>
      </View>

      <View style={s.calendar}>
        <View style={s.calendarHeader}>
          <Text style={[s.calendarTitle, { color: c.text }]}>YOUR WEEK</Text>
          <Text style={[s.calendarSub, { color: c.muted }]}>Keep showing up</Text>
        </View>
        <View style={s.week}>
          {days.map((day, index) => <DayDot key={day.date} status={day.status} label={WEEKDAYS[index]} reduced={reduced} />)}
        </View>
      </View>

      <View style={s.encouragement}>
        <View style={s.encouragementCopy}>
          <Text style={[s.encouragementTitle, { color: c.text }]}>{headline}</Text>
          <Text style={[s.encouragementDetail, { color: c.muted }]}>{detail}</Text>
        </View>
      </View>
      {!doneToday && (
        <SpringPressable accessibilityRole="button" accessibilityLabel="Start studying" onPress={() => router.push("/")} style={s.studyButton}>
          <Text style={s.studyButtonText}>LET'S STUDY</Text>
          <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
        </SpringPressable>
      )}

      {milestone && (
        <View style={[s.challenge, { backgroundColor: c.input, borderColor: c.border }]}>
          <View style={s.challengeTop}>
            <View style={s.challengeLabel}>
              <Ionicons name="trophy-outline" size={16} color={ORANGE} />
              <Text style={[s.challengeTitle, { color: c.text }]}>{milestone.title}</Text>
            </View>
            <Text style={[s.challengeRemaining, { color: c.muted }]}>{milestone.remaining} to go</Text>
          </View>
          <View style={[s.track, { backgroundColor: c.border }]}>
            <View style={[s.trackFill, { width: `${Math.round((milestone.progress ?? 0) * 100)}%` }]} />
          </View>
        </View>
      )}

      <View style={[s.freezeRow, { borderTopColor: c.border }]}>
        <View style={s.freezeIcon}><Ionicons name="snow" size={19} color={BLUE} /></View>
        <View style={s.freezeCopy}>
          <Text style={[s.freezeTitle, { color: c.text }]}>{state.streakFreezes} STREAK {state.streakFreezes === 1 ? "FREEZE" : "FREEZES"}</Text>
          <Text style={[s.freezeDetail, { color: c.muted }]}>{notice || (freezeReady ? "Use one to protect your streak." : "A freeze protects one missed day.")}</Text>
        </View>
        {freezeReady && (
          <SpringPressable accessibilityRole="button" accessibilityLabel="Use streak freeze" onPress={protectYesterday} style={s.freezeButton}>
            <Text style={s.freezeButtonText}>USE</Text>
          </SpringPressable>
        )}
      </View>
    </View>
  );
}

function DayDot({ status, label, reduced }: { status: DayStatus; label: string; reduced: boolean }) {
  const { colors: c } = useTheme();
  const scale = useRef(new Animated.Value(reduced ? 1 : 0.82)).current;
  useEffect(() => {
    if (reduced) { scale.setValue(1); return; }
    springTo(scale, 1, "bouncy").start();
  }, [scale, reduced, status]);

  const done = status === "done";
  const frozen = status === "frozen";
  const spoken = { done: "studied", frozen: "protected by a freeze", today: "not studied yet", missed: "missed", upcoming: "upcoming" }[status];
  return (
    <View style={s.dayCol} accessible accessibilityLabel={`${label}, ${spoken}`}>
      <Animated.View style={[s.dayCircle, {
        backgroundColor: done ? ORANGE : frozen ? BLUE : status === "today" ? "#FFF0D5" : c.input,
        borderColor: done ? ORANGE : frozen ? BLUE : status === "today" ? ORANGE : c.border,
        transform: [{ scale }],
      }]}>
        {done && <Ionicons name="checkmark" size={17} color="#FFFFFF" />}
        {frozen && <Ionicons name="snow" size={15} color="#FFFFFF" />}
        {status === "today" && <View style={s.todayDot} />}
        {status === "missed" && <Ionicons name="close" size={14} color={c.subtle} />}
      </Animated.View>
      <Text style={[s.dayLabel, { color: status === "today" ? c.text : c.muted }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 22, borderWidth: 1, overflow: "hidden", gap: 0 },
  hero: { alignItems: "center", justifyContent: "center", backgroundColor: ORANGE, paddingTop: 21, paddingBottom: 19, paddingHorizontal: 18 },
  flameHalo: { position: "absolute", top: 28, width: 100, height: 100, borderRadius: 50, backgroundColor: ORANGE_LIGHT },
  streakNumber: { color: "#FFFFFF", fontSize: 56, lineHeight: 62, fontWeight: "900", letterSpacing: -1.5, marginTop: 1 },
  streakLabel: { color: "#FFFFFF", fontSize: 19, lineHeight: 24, fontWeight: "900", letterSpacing: 0.6 },
  heroCaption: { color: "#FFF7E8", fontSize: 12, fontWeight: "700", marginTop: 7, textAlign: "center" },
  bestBadge: { marginTop: 12, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: "#FFD36A" },
  bestText: { color: "#7A3D00", fontSize: 10, fontWeight: "900", letterSpacing: 0.45 },
  calendar: { paddingHorizontal: 18, paddingTop: 17, paddingBottom: 14, gap: 13 },
  calendarHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  calendarTitle: { fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  calendarSub: { fontSize: 11, fontWeight: "600" },
  week: { flexDirection: "row", justifyContent: "space-between" },
  dayCol: { flex: 1, alignItems: "center", gap: 7 },
  dayCircle: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  todayDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: ORANGE },
  dayLabel: { fontSize: 11, fontWeight: "800" },
  encouragement: { paddingHorizontal: 18, paddingTop: 1, paddingBottom: 12 },
  encouragementCopy: { gap: 3 },
  encouragementTitle: { fontSize: 15, fontWeight: "900" },
  encouragementDetail: { fontSize: 12, lineHeight: 17, fontWeight: "600" },
  studyButton: { marginHorizontal: 18, marginBottom: 15, minHeight: 48, borderRadius: 14, backgroundColor: BLUE, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, borderBottomWidth: 4, borderBottomColor: "#1487C2" },
  studyButtonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "900", letterSpacing: 0.6 },
  challenge: { marginHorizontal: 18, marginBottom: 14, borderRadius: 13, borderWidth: 1, padding: 11, gap: 8 },
  challengeTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  challengeLabel: { flexDirection: "row", alignItems: "center", gap: 7 },
  challengeTitle: { fontSize: 12, fontWeight: "800" },
  challengeRemaining: { fontSize: 11, fontWeight: "700" },
  track: { height: 6, borderRadius: 4, overflow: "hidden" },
  trackFill: { height: 6, borderRadius: 4, backgroundColor: ORANGE },
  freezeRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 18, paddingVertical: 13, flexDirection: "row", alignItems: "center", gap: 10 },
  freezeIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: "#E4F6FF", alignItems: "center", justifyContent: "center" },
  freezeCopy: { flex: 1, gap: 2 },
  freezeTitle: { fontSize: 11, fontWeight: "900", letterSpacing: 0.25 },
  freezeDetail: { fontSize: 10, lineHeight: 14, fontWeight: "600" },
  freezeButton: { backgroundColor: "#DDF3FF", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  freezeButtonText: { color: "#0876A8", fontSize: 11, fontWeight: "900" },
});

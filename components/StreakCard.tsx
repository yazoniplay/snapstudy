import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { LocalizedText as Text } from "./LocalizedText";
import SpringPressable from "./SpringPressable";
import { applyStreakFreeze, getActivityDays, getStreak, loadGamification, localDate, type GamificationState } from "../lib/gamification";
import { spring, springTo, useReducedMotion } from "../lib/motion";
import { canUseFreeze, flameTier, msUntilMidnight, nextMilestone, timeLeftLabel, weekStrip, type DayStatus } from "../lib/streak-view";
import { useTheme } from "../lib/theme";

/** Flame colour by tier: ember, orange, red, then a deep red for long streaks. */
const FLAME = ["#9CA3AF", "#F59E0B", "#F97316", "#EF4444", "#DC2626"] as const;
const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

type Props = {
  /** Provide a state to render without loading (tests, previews). */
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
  const streak = useMemo(() => (state ? getStreak(state) : null), [state]);
  const days = useMemo(() => {
    if (!state) return [];
    return weekStrip(getActivityDays(state), state.streakFreezeDates || [], today);
  }, [state, today]);

  const current = streak?.current ?? 0;
  const tier = flameTier(current);
  const doneToday = !!streak?.activeToday;
  const milestone = nextMilestone(current);
  const color = FLAME[tier];
  const freezeReady = !!state && canUseFreeze(state, today);

  // Flame breathes and flickers while the streak is alive; it stays still for reduced motion.
  const breathe = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced || tier === 0) { breathe.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: 1100 - tier * 90, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breathe, { toValue: 0, duration: 1100 - tier * 90, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [breathe, reduced, tier]);
  useEffect(() => {
    if (reduced) { pop.setValue(1); return; }
    pop.setValue(0);
    springTo(pop, 1, "bouncy").start();
  }, [pop, reduced, current]);

  // The milestone bar fills with a spring when the data arrives.
  const fill = useRef(new Animated.Value(0)).current;
  const progress = milestone?.progress ?? 1;
  useEffect(() => {
    if (reduced) { fill.setValue(progress); return; }
    Animated.spring(fill, { toValue: progress, useNativeDriver: false, ...spring.smooth }).start();
  }, [fill, progress, reduced]);

  const protectYesterday = useCallback(async () => {
    const result = await applyStreakFreeze();
    setNotice(result.message);
    if (result.used) { setLoaded(result.state); onChange?.(result.state); }
  }, [onChange]);

  const flameScale = Animated.multiply(pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }), breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }));
  const glowOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.34] });
  const flameTilt = breathe.interpolate({ inputRange: [0, 1], outputRange: ["-2deg", "2deg"] });

  if (!state || !streak) {
    return <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border, minHeight: 220 }]} accessibilityLabel="Loading streak" />;
  }

  const headline = current === 0
    ? "Start a streak today"
    : doneToday ? "Streak safe for today" : `Study today to keep your ${current}-day streak`;
  const detail = current === 0
    ? "Finish one flashcard, quiz or focus session to begin."
    : doneToday ? "Come back tomorrow to make it " + (current + 1) + "." : timeLeftLabel(msUntilMidnight(now)) + " left today.";

  return (
    <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border }]} accessibilityLabel={`Study streak, ${current} days`}>
      <View style={s.top}>
        <View style={s.flameWrap}>
          <Animated.View style={[s.glow, { backgroundColor: color, opacity: tier === 0 ? 0.08 : glowOpacity }]} />
          <Animated.View style={{ transform: [{ scale: flameScale }, { rotate: flameTilt }] }}>
            <Ionicons name={tier === 0 ? "flame-outline" : "flame"} size={64} color={color} />
          </Animated.View>
        </View>
        <View style={s.count}>
          <Text style={[s.number, { color: c.text }]}>{current}</Text>
          <Text style={[s.unit, { color: c.muted }]}>day streak</Text>
        </View>
        <View style={[s.best, { backgroundColor: c.accentSoft }]}>
          <Ionicons name="trophy-outline" size={13} color={c.accent} />
          <Text style={[s.bestText, { color: c.text }]}>Best {Math.max(streak.best, current)}</Text>
        </View>
      </View>

      <View style={s.week}>
        {days.map((day, index) => <DayDot key={day.date} status={day.status} label={WEEKDAYS[index]} color={color} reduced={reduced} index={index} />)}
      </View>

      <View style={[s.nudge, { backgroundColor: doneToday ? c.accentSoft : current > 0 ? "#F973161F" : c.input, borderColor: c.border }]}>
        <View style={s.nudgeCopy}>
          <Text style={[s.nudgeTitle, { color: c.text }]}>{headline}</Text>
          <Text style={[s.nudgeDetail, { color: c.muted }]}>{detail}</Text>
        </View>
        {!doneToday && (
          <SpringPressable accessibilityRole="button" accessibilityLabel="Start studying" onPress={() => router.push("/")} style={[s.cta, { backgroundColor: c.accent }]}>
            <Text style={[s.ctaText, { color: c.onAccent }]}>Study now</Text>
          </SpringPressable>
        )}
      </View>

      {milestone && (
        <View style={s.milestone}>
          <View style={s.milestoneRow}>
            <Text style={[s.milestoneTitle, { color: c.text }]}>{milestone.title}</Text>
            <Text style={[s.milestoneMeta, { color: c.muted }]}>{milestone.remaining} {milestone.remaining === 1 ? "day" : "days"} to go</Text>
          </View>
          <View style={[s.track, { backgroundColor: c.input }]}>
            <Animated.View style={[s.fill, { backgroundColor: color === FLAME[0] ? c.accent : color, width: fill.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }]} />
          </View>
        </View>
      )}

      <View style={[s.freeze, { borderColor: c.border }]}>
        <Ionicons name="snow-outline" size={18} color={c.accent} />
        <View style={s.freezeCopy}>
          <Text style={[s.freezeTitle, { color: c.text }]}>{state.streakFreezes} streak {state.streakFreezes === 1 ? "freeze" : "freezes"}</Text>
          <Text style={[s.nudgeDetail, { color: c.muted }]}>{notice || (freezeReady ? "Yesterday was missed. Use a freeze to keep your streak." : "A freeze covers one missed day.")}</Text>
        </View>
        {freezeReady && (
          <SpringPressable accessibilityRole="button" accessibilityLabel="Protect yesterday with a streak freeze" onPress={protectYesterday} style={[s.cta, { backgroundColor: c.accentSoft }]}>
            <Text style={[s.ctaText, { color: c.text }]}>Protect yesterday</Text>
          </SpringPressable>
        )}
      </View>
    </View>
  );
}

function DayDot({ status, label, color, reduced, index }: { status: DayStatus; label: string; color: string; reduced: boolean; index: number }) {
  const { colors: c } = useTheme();
  const scale = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) { scale.setValue(1); return; }
    const timer = setTimeout(() => springTo(scale, 1, "bouncy").start(), 60 * index);
    return () => clearTimeout(timer);
  }, [scale, reduced, index]);
  useEffect(() => {
    if (status !== "today" || reduced) { pulse.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse, reduced, status]);

  const done = status === "done";
  const frozen = status === "frozen";
  const spoken = { done: "studied", frozen: "protected by a freeze", today: "not studied yet", missed: "missed", upcoming: "upcoming" }[status];
  return (
    <View style={s.dayCol} accessible accessibilityLabel={`${label}, ${spoken}`}>
      <Animated.View
        style={[
          s.dot,
          { backgroundColor: done ? color : frozen ? "#38BDF8" : "transparent", borderColor: done ? color : frozen ? "#38BDF8" : status === "today" ? color : c.border, borderStyle: status === "upcoming" ? "dashed" : "solid" },
          { transform: [{ scale: Animated.multiply(scale, pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] })) }] },
        ]}
      >
        {done && <Ionicons name="checkmark" size={16} color="#fff" />}
        {frozen && <Ionicons name="snow" size={15} color="#fff" />}
        {status === "missed" && <Ionicons name="close" size={14} color={c.subtle} />}
      </Animated.View>
      <Text style={[s.dayLabel, { color: status === "today" ? c.text : c.muted, fontWeight: status === "today" ? "800" : "600" }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 22, borderWidth: 1, padding: 18, gap: 16 },
  top: { flexDirection: "row", alignItems: "center", gap: 14 },
  flameWrap: { width: 78, height: 78, alignItems: "center", justifyContent: "center" },
  glow: { position: "absolute", width: 78, height: 78, borderRadius: 39 },
  count: { flex: 1 },
  number: { fontSize: 46, lineHeight: 50, fontWeight: "800", letterSpacing: -1 },
  unit: { fontSize: 14, fontWeight: "600" },
  best: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  bestText: { fontSize: 12, fontWeight: "700" },
  week: { flexDirection: "row", justifyContent: "space-between" },
  dayCol: { alignItems: "center", gap: 6, flex: 1 },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  dayLabel: { fontSize: 12 },
  nudge: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, borderWidth: 1 },
  nudgeCopy: { flex: 1, gap: 2 },
  nudgeTitle: { fontSize: 15, fontWeight: "700" },
  nudgeDetail: { fontSize: 13, lineHeight: 18 },
  cta: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  ctaText: { fontSize: 13, fontWeight: "700" },
  milestone: { gap: 8 },
  milestoneRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  milestoneTitle: { fontSize: 14, fontWeight: "700" },
  milestoneMeta: { fontSize: 12, fontWeight: "600" },
  track: { height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4 },
  freeze: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  freezeCopy: { flex: 1, gap: 2 },
  freezeTitle: { fontSize: 14, fontWeight: "700" },
});

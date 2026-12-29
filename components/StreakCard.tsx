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

  const flameScale = useRef(new Animated.Value(reduced ? 1 : 0.72)).current;
  const flameGlow = useRef(new Animated.Value(0)).current;
  const numberReveal = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const labelReveal = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const buttonReveal = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      flameScale.setValue(1); flameGlow.setValue(0);
      numberReveal.setValue(1); labelReveal.setValue(1); buttonReveal.setValue(1);
      return;
    }
    flameScale.setValue(0.72);
    numberReveal.setValue(0); labelReveal.setValue(0); buttonReveal.setValue(0);
    const entrance = Animated.sequence([
      Animated.delay(180),
      Animated.spring(flameScale, { toValue: 1, useNativeDriver: true, damping: 8, stiffness: 145, mass: 0.65 }),
      Animated.delay(180),
      Animated.parallel([
        Animated.spring(numberReveal, { toValue: 1, useNativeDriver: true, damping: 10, stiffness: 125, mass: 0.8 }),
        Animated.timing(flameGlow, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.delay(140),
      Animated.timing(labelReveal, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.delay(380),
      Animated.timing(buttonReveal, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    entrance.start();
    const idle = Animated.loop(Animated.sequence([
      Animated.timing(flameScale, { toValue: 1.035, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(flameScale, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    const glow = Animated.loop(Animated.sequence([
      Animated.timing(flameGlow, { toValue: 0.35, duration: 1050, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(flameGlow, { toValue: 0.08, duration: 1050, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    const startIdle = setTimeout(() => { idle.start(); glow.start(); }, 1450);
    return () => { clearTimeout(startIdle); entrance.stop(); idle.stop(); glow.stop(); };
  }, [current, flameGlow, flameScale, numberReveal, labelReveal, buttonReveal, reduced]);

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
          <AnimatedFlame reduced={reduced} />
        </Animated.View>
        <Animated.View style={{ opacity: numberReveal, transform: [{ scale: numberReveal.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }, { translateY: numberReveal.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>
          <Text style={s.streakNumber}>{current}</Text>
        </Animated.View>
        <Animated.View style={{ opacity: labelReveal, transform: [{ translateY: labelReveal.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
          <Text style={s.streakLabel}>DAY STREAK!</Text>
        </Animated.View>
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


function AnimatedFlame({ reduced }: { reduced: boolean }) {
  const flicker = useRef(new Animated.Value(0)).current;
  const sway = useRef(new Animated.Value(0)).current;
  const emberA = useRef(new Animated.Value(0)).current;
  const emberB = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) { flicker.setValue(0); sway.setValue(0); emberA.setValue(0); emberB.setValue(0); return; }
    const flickerLoop = Animated.loop(Animated.sequence([
      Animated.timing(flicker, { toValue: 1, duration: 360, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(flicker, { toValue: 0, duration: 420, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    const swayLoop = Animated.loop(Animated.sequence([
      Animated.timing(sway, { toValue: 1, duration: 620, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(sway, { toValue: -1, duration: 760, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(sway, { toValue: 0, duration: 540, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    const emberLoopA = Animated.loop(Animated.sequence([
      Animated.timing(emberA, { toValue: 1, duration: 1050, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(emberA, { toValue: 0, duration: 1, useNativeDriver: true }),
    ]));
    const emberLoopB = Animated.loop(Animated.sequence([
      Animated.delay(430),
      Animated.timing(emberB, { toValue: 1, duration: 1250, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(emberB, { toValue: 0, duration: 1, useNativeDriver: true }),
    ]));
    flickerLoop.start(); swayLoop.start(); emberLoopA.start(); emberLoopB.start();
    return () => { flickerLoop.stop(); swayLoop.stop(); emberLoopA.stop(); emberLoopB.stop(); };
  }, [flicker, sway, emberA, emberB, reduced]);
  const flameScale = flicker.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.07] });
  const flameRotate = sway.interpolate({ inputRange: [-1, 0, 1], outputRange: ["-5deg", "0deg", "4deg"] });
  return (
    <View style={s.flameStage} accessibilityLabel="Animated streak flame">
      <Animated.View style={[s.flameHalo, { top: 13, width: 88, height: 88, opacity: flicker.interpolate({ inputRange: [0, 1], outputRange: [0.2, 0.48] }), transform: [{ scale: flameScale }] }]} />
      <Animated.View style={{ width: 88, height: 96, alignItems: "center", justifyContent: "center", transform: [{ scale: flameScale }, { rotate: flameRotate }] }}>
        <View style={[s.flameBody, s.flameOuter]} />
        <View style={[s.flameBody, s.flameMid]} />
        <Animated.View style={[s.flameBody, s.flameInner, { transform: [{ rotate: "35deg" }, { scaleY: flameScale }] }]} />
        <View style={[s.flameBody, s.flameCore]} />
      </Animated.View>
      <Animated.View style={[s.ember, { left: 18, top: 51, opacity: emberA.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }), transform: [{ translateY: emberA.interpolate({ inputRange: [0, 1], outputRange: [4, -34] }) }, { translateX: emberA.interpolate({ inputRange: [0, 1], outputRange: [0, -9] }) }, { scale: emberA.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.15] }) }] }]} />
      <Animated.View style={[s.emberSmall, { right: 18, top: 59, opacity: emberB.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }), transform: [{ translateY: emberB.interpolate({ inputRange: [0, 1], outputRange: [3, -39] }) }, { translateX: emberB.interpolate({ inputRange: [0, 1], outputRange: [0, 10] }) }, { scale: emberB.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.2] }) }] }]} />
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
  flameStage: { width: 112, height: 112, alignItems: "center", justifyContent: "center" },
  flameBody: { position: "absolute", width: 56, height: 78, borderTopLeftRadius: 48, borderTopRightRadius: 10, borderBottomLeftRadius: 48, borderBottomRightRadius: 48, transform: [{ rotate: "34deg" }] },
  flameOuter: { backgroundColor: "#D93616", width: 66, height: 88, borderTopLeftRadius: 58, borderTopRightRadius: 12, borderBottomLeftRadius: 56, borderBottomRightRadius: 56, transform: [{ rotate: "35deg" }], top: -1 },
  flameMid: { backgroundColor: "#FF5A16", width: 49, height: 70, borderTopLeftRadius: 44, borderTopRightRadius: 9, borderBottomLeftRadius: 42, borderBottomRightRadius: 42, transform: [{ rotate: "35deg" }], top: 5 },
  flameInner: { backgroundColor: "#FFC02E", width: 33, height: 52, borderTopLeftRadius: 32, borderTopRightRadius: 8, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, transform: [{ rotate: "35deg" }], top: 12 },
  flameCore: { backgroundColor: "#FFF4B0", width: 18, height: 30, borderTopLeftRadius: 20, borderTopRightRadius: 5, borderBottomLeftRadius: 18, borderBottomRightRadius: 18, transform: [{ rotate: "35deg" }], top: 18 },
  ember: { position: "absolute", width: 6, height: 9, borderRadius: 6, backgroundColor: "#FFD45C" },
  emberSmall: { position: "absolute", width: 4, height: 6, borderRadius: 4, backgroundColor: "#FF6A24" },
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

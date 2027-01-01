import { memo, useEffect, useRef, type ReactNode } from "react";
import StreakFlame from "./StreakFlame";
import { Animated, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { LocalizedText as Text } from "./LocalizedText";
import SpringPressable from "./SpringPressable";
import { springTo, useReducedMotion } from "../lib/motion";
import type { ThemeColors } from "../lib/theme";
import PlusUpsell from "./PlusUpsell";
import Mascot from "./Mascot";

export type HomeSession = { id: string; topic: string; summary?: string; createdAt: number };
type IconName = keyof typeof Ionicons.glyphMap;

type Props = {
  c: ThemeColors;
  language: string;
  locale: string;
  sessions: HomeSession[];
  latestPreview: string;
  todaySessions: number;
  dailyGoal: number;
  streak: number;
  level: { level: number; progress: number; progressXp: number; neededXp: number };
  rankTitle: string;
  busy: boolean;
  onOpenSession: (id: string) => void;
  onCreate: () => void;
  onScan: () => void;
  onNotes: () => void;
  onPhotos: () => void;
  /** Shown instead of the recent list while the library is empty. */
  emptyLibrary: ReactNode;
};

type Tool = { icon: IconName; title: string; desc: string; route: string };

const words = {
  en: {
    goal: "Today's goal", reached: "Goal reached", left: (n: number) => `${n} ${n === 1 ? "session" : "sessions"} left`,
    streak: (n: number) => `${n} day streak`, level: "Level", xp: "XP",
    lastStudied: "Last studied", continueStudying: "Continue studying", sets: (n: number) => `${n} study ${n === 1 ? "set" : "sets"}`,
    firstTitle: "Create your first study set", firstDesc: "Add notes, text or photos and SnapStudy turns them into flashcards, a summary and a quiz.",
    addNotes: "Add notes", scan: "Scan notes", scanDesc: "Capture pages with the camera", paste: "Paste text", photos: "Choose photos",
    tools: "Study tools", practice: "Practice", plan: "Plan", understand: "Understand", recent: "Recent study sets", all: "View all",
    t: {
      flashcards: ["Flashcards", "Turn a topic into memory cards"], quiz: ["Quiz generator", "Check what you know"],
      adaptive: ["Adaptive practice", "Questions that target your gaps"], checker: ["Answer checker", "Get feedback on your answers"],
      exam: ["Exam prep", "Build a plan for your exam date"], planner: ["Study planner", "Break goals into steps"],
      revision: ["Smart revision", "A revision plan that adapts"], coach: ["Study coach", "Step-by-step explanations"],
      explain: ["Explain simply", "Make hard ideas click"], map: ["Knowledge map", "See how concepts connect"],
    },
  },
  sv: {
    goal: "Dagens mål", reached: "Målet är klart", left: (n: number) => `${n} ${n === 1 ? "pass" : "pass"} kvar`,
    streak: (n: number) => `${n} dagars streak`, level: "Nivå", xp: "XP",
    lastStudied: "Senast pluggat", continueStudying: "Fortsätt plugga", sets: (n: number) => `${n} studiepaket`,
    firstTitle: "Skapa ditt första studiepaket", firstDesc: "Lägg till anteckningar, text eller bilder så gör SnapStudy om dem till flashcards, sammanfattning och quiz.",
    addNotes: "Lägg till anteckningar", scan: "Skanna anteckningar", scanDesc: "Fota dina sidor med kameran", paste: "Klistra in text", photos: "Välj bilder",
    tools: "Studieverktyg", practice: "Öva", plan: "Planera", understand: "Förstå", recent: "Senaste studiepaket", all: "Visa alla",
    t: {
      flashcards: ["Flashcards", "Gör ett ämne till minneskort"], quiz: ["Quizgenerator", "Testa vad du kan"],
      adaptive: ["Adaptiv övning", "Frågor som tar dina luckor"], checker: ["Svarskontroll", "Få feedback på dina svar"],
      exam: ["Provförberedelse", "Plan fram till provdagen"], planner: ["Studieplan", "Dela upp målen i steg"],
      revision: ["Smart repetition", "En repetitionsplan som anpassas"], coach: ["Studiecoach", "Förklaringar steg för steg"],
      explain: ["Förklara enkelt", "Gör svåra idéer tydliga"], map: ["Kunskapskarta", "Se hur begrepp hänger ihop"],
    },
  },
} as const;

/** Fades and springs a section up. Index staggers the entrance so the page assembles top to bottom once. */
function Rise({ index, children }: { index: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { value.setValue(1); return; }
    const timer = setTimeout(() => springTo(value, 1, "smooth").start(), index * 70);
    return () => clearTimeout(timer);
  }, [index, reduced, value]);
  return <Animated.View style={{ opacity: value, transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>{children}</Animated.View>;
}

/** A bar that grows from the left to `amount` (0 to 1) with a spring. */
function Fill({ amount, color, track, height = 6, delay = 0 }: { amount: number; color: string; track: string; height?: number; delay?: number }) {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(reduced ? amount : 0)).current;
  useEffect(() => {
    if (reduced) { value.setValue(amount); return; }
    const timer = setTimeout(() => springTo(value, amount, "smooth").start(), 250 + delay);
    return () => clearTimeout(timer);
  }, [amount, delay, reduced, value]);
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: "hidden", flex: 1 }}>
      <Animated.View style={{ width: "100%", height: "100%", borderRadius: height / 2, backgroundColor: color, transformOrigin: "left center", transform: [{ scaleX: value }] }} />
    </View>
  );
}

function MobileHomeView(p: Props) {
  const { c } = p;
  const w = p.language === "sv" ? words.sv : words.en;
  const latest = p.sessions[0];
  const goal = Math.max(1, Math.min(5, p.dailyGoal));
  const done = Math.min(p.todaySessions, goal);
  const date = (time: number) => new Date(time).toLocaleDateString(p.locale, { month: "short", day: "numeric" });

  const groups: { title: string; tools: Tool[] }[] = [
    { title: w.practice, tools: [
      { icon: "albums-outline", title: w.t.flashcards[0], desc: w.t.flashcards[1], route: "/ai-flashcards" },
      { icon: "clipboard-outline", title: w.t.quiz[0], desc: w.t.quiz[1], route: "/ai-quiz" },
      { icon: "analytics-outline", title: w.t.adaptive[0], desc: w.t.adaptive[1], route: "/ai-lab?tool=adaptive" },
      { icon: "checkmark-done-outline", title: w.t.checker[0], desc: w.t.checker[1], route: "/ai-checker" },
    ] },
    { title: w.plan, tools: [
      { icon: "school-outline", title: w.t.exam[0], desc: w.t.exam[1], route: "/exam-prep" },
      { icon: "calendar-outline", title: w.t.planner[0], desc: w.t.planner[1], route: "/planner" },
      { icon: "repeat-outline", title: w.t.revision[0], desc: w.t.revision[1], route: "/ai-lab?tool=revision" },
    ] },
    { title: w.understand, tools: [
      { icon: "chatbubbles-outline", title: w.t.coach[0], desc: w.t.coach[1], route: "/ai-coach" },
      { icon: "bulb-outline", title: w.t.explain[0], desc: w.t.explain[1], route: "/ai-guide" },
      { icon: "git-network-outline", title: w.t.map[0], desc: w.t.map[1], route: "/ai-lab?tool=map" },
    ] },
  ];

  const card = { backgroundColor: c.surface, borderColor: c.border };

  return (
    <View style={s.root}>
      <Rise index={0}>
        <View style={{ position: "relative", marginTop: 48 }}>
          <View pointerEvents="none" style={{ position: "absolute", top: -54, left: 0, right: 0, zIndex: 2, alignItems: "center" }}>
            <Mascot pose="reading" size={108} />
          </View>
          <View style={[s.card, s.goalCard, card]}>
          <View style={s.goalTop}>
            <View style={{ flex: 1 }}>
              <Text style={[s.caption, { color: c.muted }]}>{w.goal}</Text>
              <View style={s.goalNumbers}>
                <Text style={[s.goalBig, { color: c.text }]}>{done}</Text>
                <Text style={[s.goalOf, { color: c.subtle }]}>/ {goal}</Text>
              </View>
              <Text style={[s.goalStatus, { color: c.muted }]}>{p.todaySessions >= goal ? w.reached : w.left(goal - p.todaySessions)}</Text>
            </View>
            <View style={[s.streakChip, { backgroundColor: c.accentSoft }]}>
              <StreakFlame size={21} lit={p.streak > 0} compact />
              <Text style={[s.streakText, { color: c.text }]}>{w.streak(p.streak)}</Text>
            </View>
          </View>
          <View style={s.segments}>
            {Array.from({ length: goal }, (_, i) => (
              <Fill key={i} amount={i < p.todaySessions ? 1 : 0} color={c.accent} track={c.border} height={8} delay={i * 90} />
            ))}
          </View>
          <View style={[s.levelRow, { borderTopColor: c.border }]}>
            <Text style={[s.levelText, { color: c.text }]}>{w.level} {p.level.level} · {p.rankTitle}</Text>
            <Text style={[s.levelXp, { color: c.subtle }]}>{p.level.progressXp} / {p.level.neededXp} {w.xp}</Text>
          </View>
          <Fill amount={p.level.progress} color={c.accent} track={c.border} height={4} delay={300} />
          </View>
        </View>
      </Rise>

      <PlusUpsell />

      <Rise index={1}>
        {latest ? (
          <SpringPressable onPress={() => p.onOpenSession(latest.id)} pressScale={0.98} style={[s.card, s.continueCard, card]}>
            <View style={s.continueMeta}>
              <View style={[s.iconTile, { backgroundColor: c.accentSoft }]}><Ionicons name="book-outline" size={18} color={c.accent} /></View>
              <Text style={[s.caption, { color: c.muted }]}>{w.lastStudied} · {date(latest.createdAt)}</Text>
            </View>
            <Text numberOfLines={2} style={[s.continueTitle, { color: c.text }]}>{latest.topic || "Study set"}</Text>
            {p.latestPreview ? <Text numberOfLines={2} style={[s.continueSummary, { color: c.muted }]}>{p.latestPreview}</Text> : null}
            <View style={s.continueFoot}>
              <View style={[s.button, { backgroundColor: c.accent }]}>
                <Text style={[s.buttonText, { color: c.onAccent }]}>{w.continueStudying}</Text>
                <Ionicons name="arrow-forward" size={15} color={c.onAccent} />
              </View>
              <Text style={[s.caption, { color: c.subtle }]}>{w.sets(p.sessions.length)}</Text>
            </View>
          </SpringPressable>
        ) : (
          <View style={[s.card, s.continueCard, card]}>
            <View style={[s.iconTile, { backgroundColor: c.accentSoft }]}><Ionicons name="albums-outline" size={19} color={c.accent} /></View>
            <Text style={[s.continueTitle, { color: c.text }]}>{w.firstTitle}</Text>
            <Text style={[s.continueSummary, { color: c.muted }]}>{w.firstDesc}</Text>
            <SpringPressable onPress={p.onCreate} style={[s.button, s.buttonStart, { backgroundColor: c.accent }]}>
              <Text style={[s.buttonText, { color: c.onAccent }]}>{w.scan}</Text>
              <Ionicons name="arrow-forward" size={15} color={c.onAccent} />
            </SpringPressable>
          </View>
        )}
      </Rise>

      <Rise index={2}>
        <Text style={[s.heading, { color: c.text }]}>{w.addNotes}</Text>
        <SpringPressable disabled={p.busy} onPress={p.onScan} pressScale={0.98} style={[s.scanButton, { backgroundColor: c.accent }]}>
          <View style={s.scanIcon}><Ionicons name="camera-outline" size={22} color={c.onAccent} /></View>
          <View style={{ flex: 1 }}>
            <Text style={[s.scanTitle, { color: c.onAccent }]}>{w.scan}</Text>
            <Text style={[s.scanDesc, { color: c.onAccent }]}>{w.scanDesc}</Text>
          </View>
          <Ionicons name="arrow-forward" size={19} color={c.onAccent} />
        </SpringPressable>
        <View style={s.pair}>
          <SpringPressable disabled={p.busy} onPress={p.onNotes} pressScale={0.97} style={[s.pairButton, card]}>
            <Ionicons name="clipboard-outline" size={19} color={c.accent} />
            <Text style={[s.pairText, { color: c.text }]}>{w.paste}</Text>
          </SpringPressable>
          <SpringPressable disabled={p.busy} onPress={p.onPhotos} pressScale={0.97} style={[s.pairButton, card]}>
            <Ionicons name="images-outline" size={19} color={c.accent} />
            <Text style={[s.pairText, { color: c.text }]}>{w.photos}</Text>
          </SpringPressable>
        </View>
      </Rise>

      <Rise index={3}>
        <Text style={[s.heading, { color: c.text }]}>{w.tools}</Text>
        {groups.map(group => (
          <View key={group.title} style={s.group}>
            <Text style={[s.groupTitle, { color: c.muted }]}>{group.title}</Text>
            <View style={[s.card, s.list, card]}>
              {group.tools.map((tool, i) => (
                <SpringPressable key={tool.route} onPress={() => router.push(tool.route as never)} pressScale={0.985} style={[s.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
                  <View style={[s.rowIcon, { backgroundColor: c.accentSoft }]}><Ionicons name={tool.icon} size={18} color={c.accent} /></View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={[s.rowTitle, { color: c.text }]}>{tool.title}</Text>
                    <Text numberOfLines={1} style={[s.rowDesc, { color: c.muted }]}>{tool.desc}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={c.subtle} />
                </SpringPressable>
              ))}
            </View>
          </View>
        ))}
      </Rise>

      <Rise index={4}>
        <View style={s.headingRow}>
          <Text style={[s.heading, s.headingInline, { color: c.text }]}>{w.recent}</Text>
          {p.sessions.length > 0 ? (
            <SpringPressable onPress={() => router.push("/library")} accessibilityRole="button" style={s.link}>
              <Text style={[s.linkText, { color: c.accent }]}>{w.all}</Text>
            </SpringPressable>
          ) : null}
        </View>
        {p.sessions.length ? (
          <View style={[s.card, s.list, card]}>
            {p.sessions.slice(0, 3).map((item, i) => (
              <SpringPressable key={item.id} onPress={() => p.onOpenSession(item.id)} pressScale={0.985} style={[s.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
                <View style={[s.rowIcon, { backgroundColor: c.accentSoft }]}><Ionicons name="layers-outline" size={18} color={c.accent} /></View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[s.rowTitle, { color: c.text }]}>{item.topic || "Study set"}</Text>
                  <Text style={[s.rowDesc, { color: c.muted }]}>{date(item.createdAt)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={c.subtle} />
              </SpringPressable>
            ))}
          </View>
        ) : p.emptyLibrary}
      </Rise>
    </View>
  );
}

export default memo(MobileHomeView);

const s = StyleSheet.create({
  root: { width: "100%", minWidth: 0, gap: 26, paddingBottom: 12 },
  card: { borderRadius: 20, borderWidth: 1 },
  caption: { fontSize: 12, fontWeight: "600" },
  heading: { fontSize: 18, fontWeight: "800", letterSpacing: -0.3, marginBottom: 12 },
  headingRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  headingInline: { flex: 1 },
  link: { paddingVertical: 4, paddingHorizontal: 2 },
  linkText: { fontSize: 13, fontWeight: "700" },
  goalCard: { padding: 18, paddingTop: 48, gap: 16 },
  goalTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  goalNumbers: { flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 2 },
  goalBig: { fontSize: 44, fontWeight: "800", letterSpacing: -1.5, lineHeight: 50 },
  goalOf: { fontSize: 18, fontWeight: "700" },
  goalStatus: { fontSize: 13, marginTop: 2 },
  streakChip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 14 },
  streakText: { fontSize: 12, fontWeight: "700" },
  segments: { flexDirection: "row", gap: 6 },
  levelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  levelText: { fontSize: 13, fontWeight: "700" },
  levelXp: { fontSize: 12, fontWeight: "600" },
  continueCard: { padding: 18, gap: 10 },
  continueMeta: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconTile: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  continueTitle: { fontSize: 21, fontWeight: "800", letterSpacing: -0.5, lineHeight: 26 },
  continueSummary: { fontSize: 14, lineHeight: 20 },
  continueFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 },
  button: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 14 },
  buttonStart: { alignSelf: "flex-start", marginTop: 6 },
  buttonText: { fontSize: 14, fontWeight: "800" },
  scanButton: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 18 },
  scanIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  scanTitle: { fontSize: 16, fontWeight: "800" },
  scanDesc: { fontSize: 12, opacity: 0.85, marginTop: 2 },
  pair: { flexDirection: "row", gap: 10, marginTop: 10 },
  pairButton: { flex: 1, flexDirection: "row", alignItems: "center", gap: 9, minHeight: 52, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1 },
  pairText: { fontSize: 13, fontWeight: "700", flexShrink: 1 },
  group: { marginBottom: 16 },
  groupTitle: { fontSize: 12, fontWeight: "700", marginBottom: 8, marginLeft: 4 },
  list: { overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 14, paddingVertical: 12, minHeight: 60 },
  rowIcon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 14, fontWeight: "700" },
  rowDesc: { fontSize: 12, marginTop: 2 },
});

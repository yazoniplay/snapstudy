import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import FlipCard from "../FlipCard";
import SpringPressable from "../SpringPressable";
import StreakFlame from "../StreakFlame";
import Mascot from "../Mascot";
import { LocalizedText as Text } from "../LocalizedText";
import { GOALS, SUBJECTS, type Goal, type OnboardingCopy } from "../../lib/onboarding-content";
import type { ThemeColors } from "../../lib/theme";

type Base = { copy: OnboardingCopy; colors: ThemeColors };

function Heading({ title, sub, colors }: { title: string; sub: string; colors: ThemeColors }) {
  return <View style={s.heading}>
    <Mascot pose="reading" size={104} />
    <Text accessibilityRole="header" style={[s.title, { color: colors.text }]}>{title}</Text>
    <Text style={[s.sub, { color: colors.muted }]}>{sub}</Text>
  </View>;
}

export function SubjectsStep({ copy, colors: c, selected, onToggle }: Base & { selected: string[]; onToggle: (value: string) => void }) {
  return <View>
    <Heading title={copy.subjectsTitle} sub={copy.subjectsSub} colors={c} />
    <View style={s.grid}>
      {SUBJECTS.map(subject => {
        const on = selected.includes(subject.value);
        // The width lives on a plain cell: SpringPressable would apply a percentage twice.
        return <View key={subject.value} style={subject.value === "Other" ? s.wideCell : s.cell}><SpringPressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onToggle(subject.value)}
          style={[s.subject, subject.value === "Other" && s.wide, { backgroundColor: on ? subject.tone + "26" : c.surface, borderColor: on ? subject.tone : c.border }]}>
          <View style={s.subjectTop}>
            <View style={[s.subjectIcon, { backgroundColor: subject.tone }]}><Ionicons name={subject.icon} size={20} color="#FFFFFF" /></View>
            <Ionicons name={on ? "checkmark-circle" : "ellipse-outline"} size={22} color={on ? subject.tone : c.border} />
          </View>
          <Text style={[s.subjectName, { color: c.text }]}>{copy.subjectNames[subject.value]}</Text>
        </SpringPressable></View>;
      })}
    </View>
  </View>;
}

export function TryStep({ copy, colors: c, question, answer, result, onResult }: Base & { question: string; answer: string; result: "got" | "missed" | null; onResult: (value: "got" | "missed") => void }) {
  const [flipped, setFlipped] = useState(result !== null);
  return <View>
    <Heading title={copy.tryTitle} sub={copy.trySub} colors={c} />
    <FlipCard
      flipped={flipped}
      onPress={() => setFlipped(value => !value)}
      resetKey={question}
      minHeight={260}
      accessibilityLabel={flipped ? `${copy.answer}: ${answer}` : `${question}. ${copy.tapToFlip}`}
      faceStyle={[s.card, { backgroundColor: c.surface, borderColor: c.accent }]}
      front={<><Text style={[s.question, { color: c.text }]}>{question}</Text><Text style={[s.hint, { color: c.accent }]}>{copy.tapToFlip}</Text></>}
      back={<><Text style={[s.hint, s.answerLabel, { color: c.muted }]}>{copy.answer}</Text><Text style={[s.question, { color: c.text }]}>{answer}</Text></>}
    />
    {flipped && <View style={s.rate}>
      {(["missed", "got"] as const).map(value => {
        const on = result === value;
        return <SpringPressable key={value} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onResult(value)}
          style={[s.rateButton, { borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accentSoft : c.surface }]}>
          <Ionicons name={value === "got" ? "checkmark" : "refresh"} size={18} color={value === "got" ? c.accent : c.muted} />
          <Text style={[s.rateText, { color: c.text }]}>{value === "got" ? copy.gotIt : copy.notYet}</Text>
        </SpringPressable>;
      })}
    </View>}
    <Text accessibilityLiveRegion="polite" style={[s.note, { color: c.muted }]}>{result === "got" ? copy.gotItNote : result === "missed" ? copy.notYetNote : copy.yourNotes}</Text>
  </View>;
}

export function GoalStep({ copy, colors: c, goal, onGoal }: Base & { goal: Goal; onGoal: (value: Goal) => void }) {
  const chosen = GOALS.find(item => item.value === goal) ?? GOALS[1];
  return <View>
    <Heading title={copy.goalTitle} sub={copy.goalSub} colors={c} />
    <View style={s.flameStage}><StreakFlame key={chosen.value} size={chosen.flame} lit /></View>
    <Text style={[s.weekly, { color: c.text }]}>{copy.weekly(chosen.minutes * 7)}</Text>
    <View style={s.goals}>
      {GOALS.map(item => {
        const on = item.value === goal;
        return <SpringPressable key={item.value} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onGoal(item.value)}
          style={[s.goal, { borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accentSoft : c.surface }]}>
          <Text style={[s.goalNumber, { color: on ? c.accent : c.text }]}>{item.minutes}</Text>
          <Text style={[s.goalUnit, { color: c.muted }]}>{copy.minutes}</Text>
          <Text style={[s.goalName, { color: c.text }]}>{copy.goalNames[item.value]}</Text>
        </SpringPressable>;
      })}
    </View>
  </View>;
}

export function RankStep({ copy, colors: c, compete, birthYear, onCompete, onPickYear }: Base & { compete: boolean; birthYear: string; onCompete: (value: boolean) => void; onPickYear: () => void }) {
  const options = [
    { value: false, icon: "lock-closed" as const, title: copy.rankNo, sub: copy.rankNoSub },
    { value: true, icon: "trophy" as const, title: copy.rankYes, sub: copy.rankYesSub },
  ];
  return <View>
    <Heading title={copy.rankTitle} sub={copy.rankSub} colors={c} />
    <View style={s.choices}>
      {options.map(option => {
        const on = compete === option.value;
        return <SpringPressable key={option.title} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onCompete(option.value)}
          style={[s.choice, { borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accentSoft : c.surface }]}>
          <Ionicons name={option.icon} size={28} color={on ? c.accent : c.muted} />
          <View style={s.flex}><Text style={[s.choiceTitle, { color: c.text }]}>{option.title}</Text><Text style={[s.choiceSub, { color: c.muted }]}>{option.sub}</Text></View>
          <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={22} color={on ? c.accent : c.border} />
        </SpringPressable>;
      })}
    </View>
    {compete && <>
      <SpringPressable accessibilityRole="button" onPress={onPickYear} style={[s.year, { borderColor: c.border, backgroundColor: c.surface }]}>
        <Text style={[s.choiceTitle, { color: c.text }]}>{copy.birthYear}</Text>
        <Text style={[s.yearValue, { color: birthYear ? c.text : c.accent }]}>{birthYear || copy.birthChoose}</Text>
      </SpringPressable>
      <Text style={[s.note, { color: c.muted }]}>{copy.birthWhy}</Text>
    </>}
  </View>;
}

export function ReadyStep({ copy, colors: c, selected, minutes, compete, onPlans }: Base & { selected: string[]; minutes: number; compete: boolean; onPlans: () => void }) {
  const rows = [
    { icon: "book" as const, text: SUBJECTS.filter(item => selected.includes(item.value)).map(item => copy.subjectNames[item.value]).join(", ") },
    { icon: "time" as const, text: copy.perDay(minutes) },
    { icon: compete ? "trophy" as const : "lock-closed" as const, text: compete ? copy.ranked : copy.private },
  ];
  return <View>
    <View style={s.flameStage}><StreakFlame size={128} lit={false} /></View>
    <View style={s.centred}><Heading title={copy.readyTitle} sub={copy.readySub} colors={c} /></View>
    <View accessibilityLabel={copy.yourPlan} style={[s.summary, { backgroundColor: c.surface, borderColor: c.border }]}>
      {rows.map(row => <View key={row.icon} style={s.summaryRow}><Ionicons name={row.icon} size={18} color={c.accent} /><Text style={[s.summaryText, { color: c.text }]}>{row.text}</Text></View>)}
    </View>
    <Text style={[s.note, { color: c.muted }]}>{copy.free}</Text>
    <SpringPressable accessibilityRole="button" onPress={onPlans} style={[s.upgrade, { borderColor: c.accent, backgroundColor: c.accentSoft }]}>
      <View style={s.flex}><Text style={[s.choiceTitle, { color: c.text }]}>{copy.upgradeTitle}</Text><Text style={[s.choiceSub, { color: c.muted }]}>{copy.upgrade}</Text></View>
      <Text style={[s.seePlans, { color: c.accent }]}>{copy.seePlans}</Text>
    </SpringPressable>
  </View>;
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  centred: { alignItems: "center" },
  heading: { marginBottom: 24 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: "900", letterSpacing: -0.6 },
  sub: { fontSize: 16, lineHeight: 23, marginTop: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  cell: { width: "48%" },
  wideCell: { width: "100%" },
  subject: { minHeight: 108, borderRadius: 20, borderWidth: 2, padding: 14, justifyContent: "space-between", gap: 12 },
  wide: { minHeight: 92 },
  subjectTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  subjectIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  subjectName: { fontSize: 16, fontWeight: "800" },
  card: { borderWidth: 2, borderRadius: 26, padding: 25 },
  question: { fontSize: 24, lineHeight: 32, fontWeight: "800", textAlign: "center" },
  hint: { fontSize: 13, fontWeight: "800", marginTop: 22, textAlign: "center" },
  answerLabel: { marginTop: 0, marginBottom: 12 },
  rate: { flexDirection: "row", gap: 12, marginTop: 16 },
  rateButton: { flex: 1, minHeight: 52, borderRadius: 16, borderWidth: 2, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  rateText: { fontSize: 15, fontWeight: "800" },
  note: { fontSize: 13, lineHeight: 19, textAlign: "center", marginTop: 16 },
  flameStage: { height: 176, alignItems: "center", justifyContent: "flex-end", marginBottom: 14 },
  weekly: { fontSize: 15, fontWeight: "800", textAlign: "center", marginBottom: 18 },
  goals: { flexDirection: "row", gap: 10 },
  goal: { flex: 1, borderWidth: 2, borderRadius: 20, paddingVertical: 16, alignItems: "center" },
  goalNumber: { fontSize: 32, fontWeight: "900", fontVariant: ["tabular-nums"] },
  goalUnit: { fontSize: 12 },
  goalName: { fontSize: 13, fontWeight: "800", marginTop: 8 },
  choices: { gap: 12 },
  choice: { flexDirection: "row", alignItems: "center", gap: 16, borderWidth: 2, borderRadius: 20, padding: 18, minHeight: 92 },
  choiceTitle: { fontSize: 16, fontWeight: "800" },
  choiceSub: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  year: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderRadius: 16, paddingHorizontal: 18, minHeight: 56, marginTop: 20 },
  yearValue: { fontSize: 16, fontWeight: "900" },
  summary: { borderWidth: 1, borderRadius: 20, padding: 18, gap: 14 },
  summaryRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  summaryText: { flex: 1, fontSize: 15, fontWeight: "700" },
  upgrade: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: 18, padding: 16, marginTop: 14 },
  seePlans: { fontSize: 13, fontWeight: "900" },
});

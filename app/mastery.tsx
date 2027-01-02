import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { LocalizedText as Text } from "../components/LocalizedText";
import { loadStudyData } from "../lib/cloud-study-data";
import { evaluateConceptMastery, type ConceptMastery, type MasteryEvidence } from "../lib/knowledge-mastery";
import type { StudyConcept } from "../lib/api";
import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";
import { tr, msg } from "../lib/i18n/translate";
import PlusUpsell from "../components/PlusUpsell";

type MasteryItem = StudyConcept & { result: ConceptMastery };

export default function MasteryScreen() {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const sv = language === "sv";
  const s = styles(c);
  const [items, setItems] = useState<MasteryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [sessions, evidence] = await Promise.all([
          loadStudyData<any[]>("sessions", []),
          loadStudyData<MasteryEvidence[]>("masteryEvidence", []),
        ]);
        const sessionList = Array.isArray(sessions) ? sessions.slice(0, 100) : [];
        const loaded = await Promise.all(sessionList.map(async (session) => {
          if (!session?.id) return null;
          return loadStudyData<any>("session:" + session.id, null);
        }));
        const concepts = new Map<string, StudyConcept>();
        for (const study of loaded) {
          if (!Array.isArray(study?.concepts)) continue;
          for (const concept of study.concepts) {
            if (concept?.id && concept?.name && concept?.description) {
              concepts.set(concept.id, concept as StudyConcept);
            }
          }
        }
        const rows = [...concepts.values()].map((concept) => ({
          ...concept,
          result: evaluateConceptMastery(concept.id, Array.isArray(evidence) ? evidence : []),
        }));
        const order = { mastered: 0, strong: 1, familiar: 2, learning: 3, unassessed: 4 } as const;
        rows.sort((a, b) => order[a.result.status] - order[b.result.status] || b.importance - a.importance);
        if (alive) setItems(rows);
      } catch (e: any) {
        if (alive) setError(e?.message || "Could not load your mastery map.");
      } finally {
        if (alive) setLoading(false);
      }
    }
    void load();
    return () => { alive = false; };
  }, []);

  const summary = useMemo(() => ({
    mastered: items.filter((item) => item.result.status === "mastered").length,
    total: items.length,
    due: items.filter((item) => item.result.reviewDue).length,
  }), [items]);

  const statusLabel = (status: ConceptMastery["status"]) =>
    tr(({ mastered: msg("Mastered"), strong: msg("Strong"), familiar: msg("Familiar"), learning: msg("Learning"), unassessed: msg("Not assessed") } as const)[status]);

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => router.back()}><Text style={s.back}>‹ {tr("Back")}</Text></Pressable>
        <Text style={s.eyebrow}>SNAPSTUDY · KNOWLEDGE</Text>
        <Text style={s.title}>{tr("Your mastery map")}</Text>
        <Text style={s.subtitle}>
          {tr("Understanding is built from different ways of using knowledge—not one quiz answer.")}
        </Text>

        <View style={s.summary}>
          <View style={s.stat}><Text style={s.statNumber}>{summary.mastered}</Text><Text style={s.statLabel}>{tr("Mastered")}</Text></View>
          <View style={s.stat}><Text style={s.statNumber}>{summary.total}</Text><Text style={s.statLabel}>{tr("Concepts")}</Text></View>
          <View style={s.stat}><Text style={s.statNumber}>{summary.due}</Text><Text style={s.statLabel}>{tr("Refresh due")}</Text></View>
        </View>

        {loading ? (
          <View style={s.loading}><ActivityIndicator color={c.accent} /><Text style={s.muted}>{tr("Building your mastery map…")}</Text></View>
        ) : error ? (
          <View style={s.empty}><Text style={s.cardTitle}>{tr("Couldn't load your mastery map")}</Text><Text style={s.muted}>{error}</Text></View>
        ) : items.length === 0 ? (
          <View style={s.empty}>
            <Text style={s.cardTitle}>{tr("Your mastery map starts here")}</Text>
            <Text style={s.muted}>{tr("Create a study set from your notes. SnapStudy will break it into concepts you can understand, apply and master over time.")}</Text>
            <Pressable style={s.primary} onPress={() => router.replace("/")}><Text style={s.primaryText}>{tr("Create a study set")}</Text></Pressable>
          </View>
        ) : (
          <View style={s.list}>
            <Text style={s.sectionTitle}>{tr("Concepts from your studies")}</Text>
            {items.map((item) => (
              <View key={item.id} style={s.card}>
                <View style={s.cardTop}>
                  <View style={s.cardCopy}>
                    <Text style={s.cardTitle}>{item.name}</Text>
                    <Text style={s.cardDescription}>{item.description}</Text>
                  </View>
                  <View style={[s.status, item.result.status === "mastered" && s.statusMastered]}>
                    <Text style={[s.statusText, item.result.status === "mastered" && s.statusMasteredText]}>{statusLabel(item.result.status)}</Text>
                  </View>
                </View>
                <View style={s.meta}>
                  <Text style={s.metaText}>{item.result.demonstratedCount} {tr("unassisted demonstrations")}</Text>
                  <Text style={s.metaText}>{item.result.skillCoverage.length}/4 {tr("skills")}</Text>
                  <Text style={s.metaText}>{item.result.studyDayCount} {tr("days")}</Text>
                </View>
                <View style={s.guidance}>
                  <Text style={s.guidanceTitle}>{tr("What builds mastery next")}</Text>
                  {item.result.guidance.map((line, index) => <Text key={index} style={s.guidanceText}>• {tr(line)}</Text>)}
                </View>
                {item.result.reviewIntervalDays !== null ? <Text style={s.note}>{item.result.reviewDue
                  ? (tr("A refresher is due now."))
                  : tr("Next refresher in about {count} days after your last demonstrated recall.", { count: item.result.reviewIntervalDays })}</Text> : null}
                {item.result.possibleMisconception ? <Text style={s.note}>{tr("There may be a misconception here. An explanation question can help clarify it.")}</Text> : null}
              </View>
            ))}
          </View>
        )}
      <PlusUpsell context="insights" /></ScrollView>
    </SafeAreaView>
  );
}

const styles = (c: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  container: { padding: 22, paddingTop: 24, paddingBottom: 48 },
  back: { color: c.muted, fontSize: 14, fontWeight: "800", marginBottom: 22 },
  eyebrow: { color: c.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.8 },
  title: { color: c.text, fontSize: 30, fontWeight: "900", marginTop: 8 },
  subtitle: { color: c.muted, fontSize: 13, lineHeight: 20, marginTop: 8, marginBottom: 18 },
  summary: { flexDirection: "row", gap: 9, marginBottom: 18 },
  stat: { flex: 1, padding: 14, borderRadius: 15, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  statNumber: { color: c.text, fontSize: 25, fontWeight: "900" },
  statLabel: { color: c.muted, fontSize: 10, marginTop: 4 },
  loading: { padding: 30, alignItems: "center", gap: 12 },
  muted: { color: c.muted, fontSize: 12, lineHeight: 19, marginTop: 6 },
  empty: { padding: 19, borderRadius: 17, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  cardTitle: { color: c.text, fontSize: 15, fontWeight: "900" },
  primary: { marginTop: 15, backgroundColor: c.accent, borderRadius: 12, paddingVertical: 13, alignItems: "center" },
  primaryText: { color: c.onAccent, fontSize: 12, fontWeight: "900" },
  list: { gap: 10 },
  sectionTitle: { color: c.text, fontSize: 16, fontWeight: "900", marginBottom: 2 },
  card: { padding: 15, borderRadius: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, gap: 10 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  cardCopy: { flex: 1, gap: 4 },
  cardDescription: { color: c.muted, fontSize: 11, lineHeight: 17 },
  status: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 99, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border },
  statusMastered: { backgroundColor: c.accentSoft, borderColor: c.accent },
  statusText: { color: c.muted, fontSize: 9, fontWeight: "900" },
  statusMasteredText: { color: c.accent },
  guidance: { padding: 11, borderRadius: 12, backgroundColor: c.surfaceAlt, gap: 5 },
  guidanceTitle: { color: c.text, fontSize: 11, fontWeight: "900" },
  guidanceText: { color: c.muted, fontSize: 11, lineHeight: 16 },
  meta: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  metaText: { color: c.subtle, fontSize: 10, fontWeight: "700" },
  note: { color: c.muted, fontSize: 11, lineHeight: 17, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.border },
});

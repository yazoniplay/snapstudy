import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LocalizedText as Text } from "../components/LocalizedText";
import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";
import { supabase } from "../lib/supabase";

type AnnouncementSection = { title: string; body: string };
type Announcement = {
  id: string;
  title: string;
  summary: string;
  body: string;
  sections: AnnouncementSection[];
  cta_label: string | null;
  cta_route: string | null;
  published_at: string;
  localized_content?: Record<string, { title?: string; summary?: string; body?: string; sections?: AnnouncementSection[] }>;
};

export default function AnnouncementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const [item, setItem] = useState<Announcement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const s = styles(c);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!id) { setError(true); setLoading(false); return; }
      const [{ data, error: fetchError }, user] = await Promise.all([
        supabase.from("announcements").select("*").eq("id", id).eq("is_published", true).maybeSingle(),
        supabase.auth.getUser(),
      ]);
      if (!active) return;
      if (fetchError || !data) {
        setError(true);
        setLoading(false);
        return;
      }
      setItem(data as Announcement);
      if (user.data.user) {
        await supabase.from("announcement_reads").upsert(
          { announcement_id: id, user_id: user.data.user.id },
          { onConflict: "announcement_id,user_id" },
        );
      }
      if (active) setLoading(false);
    })().catch(() => { if (active) { setError(true); setLoading(false); } });
    return () => { active = false; };
  }, [id]);

  const localized = item?.localized_content?.[language];
  const title = localized?.title || item?.title || "";
  const summary = localized?.summary || item?.summary || "";
  const body = localized?.body || item?.body || "";
  const sections = localized?.sections || item?.sections || [];

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.container}>
        <Pressable onPress={() => router.back()} style={s.back} accessibilityRole="button">
          <Ionicons name="chevron-back" size={18} color={c.muted} />
          <Text style={s.backText}>{language === "sv" ? "Tillbaka" : language === "ar" ? "رجوع" : "Back"}</Text>
        </Pressable>
        {loading ? <View style={s.state}><ActivityIndicator size="large" color={c.accent} /></View> : error || !item ? (
          <View style={s.state}>
            <View style={s.heroIcon}><Ionicons name="alert-circle-outline" size={28} color={c.accent} /></View>
            <Text style={s.errorTitle}>{language === "sv" ? "Uppdateringen kunde inte hittas" : language === "ar" ? "تعذر العثور على التحديث" : "Update not found"}</Text>
            <Text style={s.summary}>{language === "sv" ? "Den här uppdateringen är inte längre tillgänglig." : language === "ar" ? "هذا التحديث غير متاح حاليًا." : "This announcement is no longer available."}</Text>
          </View>
        ) : (
          <View style={s.article}>
            <View style={s.hero}>
              <View style={s.heroIcon}><Ionicons name="megaphone" size={27} color={c.accent} /></View>
              <Text style={s.eyebrow}>{language === "sv" ? "NYTT I SNAPSTUDY" : language === "ar" ? "الجديد في SNAPSTUDY" : "WHAT'S NEW IN SNAPSTUDY"}</Text>
              <Text style={s.title}>{title}</Text>
              <Text style={s.summary}>{summary}</Text>
              <Text style={s.date}>{new Date(item.published_at).toLocaleDateString(language === "sv" ? "sv-SE" : language === "ar" ? "ar" : "en-US", { year: "numeric", month: "long", day: "numeric" })}</Text>
            </View>
            <Text style={s.intro}>{body}</Text>
            {sections.map((section, index) => (
              <View key={section.title + index} style={s.section}>
                <View style={s.sectionNumber}><Text style={s.sectionNumberText}>{index + 1}</Text></View>
                <View style={s.sectionCopy}>
                  <Text style={s.sectionTitle}>{section.title}</Text>
                  <Text style={s.sectionBody}>{section.body}</Text>
                </View>
              </View>
            ))}
            <View style={s.footer}>
              <Text style={s.footerTitle}>{language === "sv" ? "Redo att fortsätta?" : language === "ar" ? "هل أنت مستعد للمتابعة؟" : "Ready to get back to it?"}</Text>
              <Text style={s.footerBody}>{language === "sv" ? "Öppna startsidan och testa de nya verktygen." : language === "ar" ? "افتح اللوحة الرئيسية وجرّب الأدوات الجديدة." : "Head to your dashboard and try the updated study tools."}</Text>
              <Pressable onPress={() => router.replace((item.cta_route || "/") as any)} style={s.cta}>
                <Text style={s.ctaText}>{localized && language === "sv" ? "Utforska uppdateringen" : localized && language === "ar" ? "استكشف التحديث" : item.cta_label || "Explore the update"}</Text>
                <Ionicons name="arrow-forward" size={16} color={c.onAccent} />
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = (c: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  container: { flexGrow: 1, padding: 24, paddingTop: 16, paddingBottom: 48, gap: 20 },
  back: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", paddingVertical: 7 },
  backText: { color: c.muted, fontSize: 12, fontWeight: "800" },
  article: { width: "100%", maxWidth: 820, alignSelf: "center", gap: 22 },
  hero: { borderRadius: 25, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, padding: 26, gap: 10 },
  heroIcon: { width: 58, height: 58, borderRadius: 18, backgroundColor: c.accentSoft, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  eyebrow: { color: c.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  title: { color: c.text, fontSize: 29, lineHeight: 36, fontWeight: "900", letterSpacing: -0.8 },
  summary: { color: c.muted, fontSize: 13, lineHeight: 20 },
  date: { color: c.subtle, fontSize: 10, fontWeight: "700", marginTop: 5 },
  intro: { color: c.text, fontSize: 14, lineHeight: 23, paddingHorizontal: 3 },
  section: { flexDirection: "row", alignItems: "flex-start", gap: 13, padding: 18, borderRadius: 18, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  sectionNumber: { width: 29, height: 29, borderRadius: 10, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" },
  sectionNumberText: { color: c.accent, fontSize: 11, fontWeight: "900" },
  sectionCopy: { flex: 1, gap: 6 },
  sectionTitle: { color: c.text, fontSize: 14, fontWeight: "900" },
  sectionBody: { color: c.muted, fontSize: 12, lineHeight: 19 },
  footer: { padding: 21, borderRadius: 20, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border, gap: 8 },
  footerTitle: { color: c.text, fontSize: 16, fontWeight: "900" },
  footerBody: { color: c.muted, fontSize: 11, lineHeight: 17 },
  cta: { minHeight: 43, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingHorizontal: 16, borderRadius: 12, backgroundColor: c.accent, marginTop: 8 },
  ctaText: { color: c.onAccent, fontSize: 11, fontWeight: "900" },
  state: { flex: 1, minHeight: 360, alignItems: "center", justifyContent: "center", gap: 13 },
  errorTitle: { color: c.text, fontSize: 18, fontWeight: "900" },
});

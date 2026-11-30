import { Pressable, SafeAreaView, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { LocalizedText as Text } from "../components/LocalizedText";
import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";

export default function NotificationsScreen() {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const sv = language === "sv";
  const ar = language === "ar";
  const s = styles(c);
  return (
    <SafeAreaView style={s.safe}>
      <View style={s.container}>
        <Pressable onPress={() => router.back()} style={s.back} accessibilityRole="button">
          <Ionicons name="chevron-back" size={18} color={c.muted} />
          <Text style={s.backText}>{sv ? "Tillbaka" : ar ? "رجوع" : "Back"}</Text>
        </Pressable>
        <View style={s.headingRow}>
          <View style={s.headingIcon}><Ionicons name="notifications-outline" size={23} color={c.accent} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.eyebrow}>{sv ? "UPPDATERINGAR" : ar ? "التحديثات" : "UPDATES"}</Text>
            <Text style={s.title}>{sv ? "Aviseringar" : ar ? "الإشعارات" : "Notifications"}</Text>
          </View>
        </View>
        <View style={s.emptyCard}>
          <View style={s.emptyIcon}><Ionicons name="checkmark-done-outline" size={28} color={c.accent} /></View>
          <Text style={s.emptyTitle}>{sv ? "Du är helt uppdaterad" : ar ? "أنت على اطلاع بكل شيء" : "You're all caught up"}</Text>
          <Text style={s.emptyBody}>{sv ? "Viktiga uppdateringar och aviseringar visas här när de finns." : ar ? "ستظهر التحديثات والتنبيهات المهمة هنا عند توفرها." : "Important account updates and study notifications will appear here when available."}</Text>
          <Pressable onPress={() => router.replace("/")} style={s.homeButton}>
            <Text style={s.homeButtonText}>{sv ? "Till startsidan" : ar ? "العودة للرئيسية" : "Back to dashboard"}</Text>
            <Ionicons name="arrow-forward" size={15} color={c.onAccent} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = (c: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  container: { flex: 1, padding: 24, paddingTop: 18, gap: 20 },
  back: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingVertical: 6 },
  backText: { color: c.muted, fontSize: 13, fontWeight: "700" },
  headingRow: { flexDirection: "row", alignItems: "center", gap: 13, marginTop: 10 },
  headingIcon: { width: 49, height: 49, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.accentSoft, borderWidth: 1, borderColor: c.border },
  eyebrow: { color: c.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  title: { color: c.text, fontSize: 29, fontWeight: "900", letterSpacing: -0.8, marginTop: 3 },
  emptyCard: { maxWidth: 560, width: "100%", alignSelf: "center", alignItems: "center", paddingHorizontal: 26, paddingVertical: 38, marginTop: 25, borderRadius: 23, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  emptyIcon: { width: 62, height: 62, borderRadius: 20, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center", marginBottom: 17 },
  emptyTitle: { color: c.text, fontSize: 19, fontWeight: "900", textAlign: "center" },
  emptyBody: { color: c.muted, fontSize: 12, lineHeight: 19, textAlign: "center", marginTop: 8, maxWidth: 360 },
  homeButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, backgroundColor: c.accent, marginTop: 21 },
  homeButtonText: { color: c.onAccent, fontSize: 11, fontWeight: "900" },
});

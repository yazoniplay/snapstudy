import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Image, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { LocalizedText as Text } from "../components/LocalizedText";
import SpringPressable from "../components/SpringPressable";
import { springTo, useReducedMotion } from "../lib/motion";
import { supabase } from "../lib/supabase";
import { useTheme, type ThemeColors } from "../lib/theme";
import PlusUpsell from "../components/PlusUpsell";
import { useLanguage } from "../lib/language";
import { tr } from "../lib/i18n/translate";

type Entry = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  weekly_xp: number | null;
  current_streak: number | null;
  longest_streak: number | null;
  league: string;
};
type MyStatus = { joined: boolean; showsStats: boolean };

/** Monday to Sunday of the current week, for the subtitle. */
function weekRange(now = new Date()) {
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const format = (date: Date) => date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return format(monday) + " – " + format(sunday);
}

function Rise({ index, children }: { index: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { value.setValue(1); return; }
    const timer = setTimeout(() => springTo(value, 1, "smooth").start(), Math.min(index, 8) * 45);
    return () => clearTimeout(timer);
  }, [index, reduced, value]);
  return <Animated.View style={{ opacity: value, transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>{children}</Animated.View>;
}

export default function Leaderboard() {
  useLanguage(); // redraw when the language changes
  const { colors: c } = useTheme();
  const s = makeStyles(c);
  const [rows, setRows] = useState<Entry[]>([]);
  const [me, setMe] = useState<MyStatus>({ joined: false, showsStats: false });
  const [myId, setMyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace("/auth"); return; }
      setMyId(user.id);
      const [board, profile] = await Promise.all([
        supabase.rpc("get_weekly_leaderboard"),
        supabase.from("profiles").select("leaderboard_opt_in,consent_set_at,show_streak_xp").eq("id", user.id).maybeSingle(),
      ]);
      if (board.error) throw board.error;
      setRows((board.data || []) as Entry[]);
      setMe({ joined: profile.data?.leaderboard_opt_in === true && !!profile.data?.consent_set_at, showsStats: profile.data?.show_streak_xp === true });
    } catch (e: unknown) {
      setError(e instanceof Error && e.message ? e.message : "Couldn't load the leaderboard.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    load().finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [load]);

  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };
  const league = rows[0]?.league;

  return (
    <SafeAreaView style={s.safe} edges={["left", "right", "bottom"]}>
      <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accent} />}>
        <SpringPressable onPress={() => router.replace("/account")} accessibilityRole="button" accessibilityLabel="Back to account" style={s.backLink}>
          <Text style={s.back}>‹ Account</Text>
        </SpringPressable>
        <Text style={s.title}>Weekly leaderboard</Text>
        <Text style={s.sub}>{weekRange()}{league ? " · " + tr("{league} league", { league: tr(league) }) : ""}. {tr("Ranked by XP earned this week; resets every Monday.")}</Text>

        {!loading && !error && !me.joined ? (
          <View style={s.notice}>
            <Ionicons name="eye-off-outline" size={20} color={c.accent} />
            <View style={{ flex: 1 }}>
              <Text style={s.noticeTitle}>{"You're viewing only"}</Text>
              <Text style={s.noticeText}>Join in Settings to appear on the board. You choose what others can see.</Text>
            </View>
            <SpringPressable onPress={() => router.push("/account")} accessibilityRole="button" accessibilityLabel="Open settings" style={s.noticeButton}><Text style={s.noticeButtonText}>Settings</Text></SpringPressable>
          </View>
        ) : null}

        {loading ? (
          <View style={s.center}><ActivityIndicator color={c.accent} /><Text style={s.muted}>Loading students…</Text></View>
        ) : error ? (
          <View style={s.center}>
            <Ionicons name="cloud-offline-outline" size={26} color={c.danger} />
            <Text style={s.error}>{error}</Text>
            <SpringPressable onPress={() => { setLoading(true); load().finally(() => setLoading(false)); }} accessibilityRole="button" style={s.retry}><Text style={s.retryText}>Try again</Text></SpringPressable>
          </View>
        ) : rows.length === 0 ? (
          <View style={s.center}>
            <Ionicons name="trophy-outline" size={28} color={c.subtle} />
            <Text style={s.emptyTitle}>No one is on the board yet</Text>
            <Text style={s.muted}>Students appear here once they join from Settings. Be the first.</Text>
          </View>
        ) : (
          <View style={s.list}>
            {rows.map((entry, index) => {
              const mine = entry.id === myId;
              const hasStats = entry.weekly_xp !== null;
              const name = entry.display_name || "Student";
              return (
                <Rise key={entry.id} index={index}>
                  <View style={[s.row, mine && s.myRow]} accessible accessibilityLabel={`${index + 1}. ${name}${mine ? `, ${tr("you")}` : ""}, ${hasStats ? `${entry.weekly_xp} XP` : tr("stats hidden")}`}>
                    <View style={[s.rank, index < 3 && s.topRank]}><Text style={[s.rankText, index < 3 && s.topRankText]}>{index + 1}</Text></View>
                    <View style={s.avatar}>
                      {entry.avatar_url ? <Image source={{ uri: entry.avatar_url }} style={s.avatarImage} /> : <Text style={s.avatarText}>{name[0].toUpperCase()}</Text>}
                    </View>
                    <View style={s.who}>
                      <Text numberOfLines={1} style={s.name}>{name}</Text>
                      {mine ? <Text style={s.you}>You</Text> : null}
                    </View>
                    {hasStats ? (
                      <View style={s.stats}>
                        <View style={s.statLine}><Ionicons name="flash" size={14} color={c.accent} /><Text style={s.xp}>{entry.weekly_xp} XP</Text></View>
                        {entry.current_streak ? <View style={s.statLine}><Ionicons name="flame" size={14} color="#E8833A" /><Text style={s.streak}>{tr("{n} day streak",{n:entry.current_streak})}</Text></View> : null}
                      </View>
                    ) : <Text style={s.hidden}>Stats hidden</Text>}
                  </View>
                </Rise>
              );
            })}
          </View>
        )}
        <Text style={s.foot}>{"Only students who joined and meet the age and consent requirements appear. Names and stats follow each student's visibility settings."}</Text>
      <PlusUpsell /></ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  container: { padding: 20, paddingBottom: 40, width: "100%", maxWidth: 720, alignSelf: "center" },
  backLink: { alignSelf: "flex-start", paddingVertical: 4 },
  back: { color: c.muted, fontSize: 14, fontWeight: "700", marginBottom: 18 },
  title: { color: c.text, fontSize: 28, fontWeight: "800", letterSpacing: -0.7 },
  sub: { color: c.muted, fontSize: 13.5, lineHeight: 19, marginTop: 6, marginBottom: 18 },
  notice: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, backgroundColor: c.accentSoft, marginBottom: 16 },
  noticeTitle: { color: c.text, fontSize: 14, fontWeight: "700" },
  noticeText: { color: c.muted, fontSize: 12.5, lineHeight: 17, marginTop: 2 },
  noticeButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 11, backgroundColor: c.surface },
  noticeButtonText: { color: c.accent, fontSize: 13, fontWeight: "700" },
  center: { alignItems: "center", gap: 10, paddingVertical: 48, paddingHorizontal: 12 },
  muted: { color: c.muted, fontSize: 13.5, lineHeight: 19, textAlign: "center" },
  emptyTitle: { color: c.text, fontSize: 17, fontWeight: "700" },
  error: { color: c.danger, fontSize: 13.5, textAlign: "center" },
  retry: { marginTop: 4, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, backgroundColor: c.accentSoft },
  retryText: { color: c.accent, fontSize: 14, fontWeight: "700" },
  list: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: "transparent" },
  myRow: { borderColor: c.accent, backgroundColor: c.accentSoft },
  rank: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceAlt },
  topRank: { backgroundColor: c.accent },
  rankText: { color: c.muted, fontSize: 13, fontWeight: "800" },
  topRankText: { color: c.onAccent },
  avatar: { width: 42, height: 42, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: c.accentSoft, overflow: "hidden" },
  avatarImage: { width: 42, height: 42 },
  avatarText: { color: c.accent, fontSize: 17, fontWeight: "800" },
  who: { flex: 1, minWidth: 0 },
  name: { color: c.text, fontSize: 15, fontWeight: "700" },
  you: { color: c.accent, fontSize: 12, fontWeight: "700", marginTop: 1 },
  stats: { alignItems: "flex-end", gap: 3 },
  statLine: { flexDirection: "row", alignItems: "center", gap: 4 },
  xp: { color: c.text, fontSize: 14, fontWeight: "800" },
  streak: { color: c.muted, fontSize: 12, fontWeight: "600" },
  hidden: { color: c.subtle, fontSize: 12.5, fontWeight: "600" },
  foot: { color: c.subtle, fontSize: 12, lineHeight: 17, marginTop: 20, textAlign: "center" },
});

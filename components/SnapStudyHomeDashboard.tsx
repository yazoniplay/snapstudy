import { useCallback, useMemo, useState } from "react";
import { Image, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";

import { LocalizedText as Text } from "./LocalizedText";
import GlassSurface from "./GlassSurface";
import { loadStudyData } from "../lib/cloud-study-data";
import { getDailyQuestProgress, getLevel, getRank, getWeeklyQuestProgress, type GamificationState } from "../lib/gamification";
import { supabase } from "../lib/supabase";
import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";

type Session = { id: string; topic: string; summary?: string; createdAt: number };
type Props = {
  name: string;
  avatarUrl: string | null;
  welcomeLine: string;
  gameState: GamificationState | null;
  onScan: () => void;
  onNotes: () => void;
  onPhotos: () => void;
  busy: boolean;
};

export default function SnapStudyHomeDashboard({
  name, avatarUrl, welcomeLine, gameState, onScan, onNotes, onPhotos, busy,
}: Props) {
  const { colors: c, mode } = useTheme();
  const { language } = useLanguage();
  const { width } = useWindowDimensions();
  const compact = width < 600;
  const s = styles(c, compact, mode === "dark");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [streak, setStreak] = useState(0);
  const [dailyGoal, setDailyGoal] = useState(2);
  const [weakCount, setWeakCount] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      const [saved, goal, weak, user] = await Promise.all([
        loadStudyData<Session[]>("sessions", []),
        loadStudyData<number>("dailyGoal", 2),
        loadStudyData<any[]>("weakTopics", []),
        supabase.auth.getUser(),
      ]);
      if (!active) return;
      setSessions(Array.isArray(saved) ? [...saved].sort((a, b) => b.createdAt - a.createdAt) : []);
      setDailyGoal(Math.max(1, Math.min(5, Number(goal) || 2)));
      setWeakCount(Array.isArray(weak) ? weak.filter(x => !x.mastered).length : 0);
      if (user.data.user) {
        const { data } = await supabase.from("profiles").select("current_streak").eq("id", user.data.user.id).maybeSingle();
        if (active) setStreak(data?.current_streak || 0);
      }
    })().catch(() => {});
    return () => { active = false; };
  }, []));

  const today = new Date().toDateString();
  const todaySessions = sessions.filter(x => new Date(x.createdAt).toDateString() === today).length;
  const level = getLevel(gameState?.totalXp || 0);
  const rank = getRank(level.level);
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - 6 + i);
    return {
      date: d,
      label: d.toLocaleDateString(language === "sv" ? "sv-SE" : language === "ar" ? "ar" : "en-US", { weekday: "short" }).slice(0, 2),
      count: sessions.filter(x => new Date(x.createdAt).toDateString() === d.toDateString()).length,
      isToday: d.toDateString() === today,
    };
  }), [sessions, language, today]);
  const max = Math.max(1, ...week.map(x => x.count));
  const latest = sessions[0];
  const quests = gameState ? getDailyQuestProgress(gameState) : [];
  const weeklyQuests = gameState ? getWeeklyQuestProgress(gameState) : [];
  const sv = language === "sv";
  const ar = language === "ar";
  const locale = sv ? "sv-SE" : ar ? "ar" : "en-US";
  const copy = sv ? {
    eyebrow: "DIN STUDIEÖVERSIKT", sub: "Vad vill du lära dig idag?", today: "DAGENS ÖVERSIKT",
    sessions: "STUDIEPASS", streak: "DAGARS STREAK", xp: "TOTAL XP", continue: "FORTSÄTT STUDERA",
    lastSaved: "Senast sparat studiepaket", create: "SKAPA STUDIEMATERIAL", scan: "Skanna anteckningar",
    paste: "Klistra in text", photos: "Välj foton", next: "DIN NÄSTA STUDIESTUND",
    nextTitle: "Gör framsteg idag", nextDesc: "Förvandla dina anteckningar till ett studiepaket och träna aktivt.",
    focus: "Fokuspass", weak: "Svåra ämnen", daily: "DAGLIGA UPPDRAG", weekly: "VECKANS UTMANINGAR",
    level: "NIVÅ", activity: "STUDIEAKTIVITET", goal: "Dagens mål", recent: "SENASTE STUDIEPAKET",
    all: "Visa alla", empty: "Dina studiepaket visas här när du har skapat ditt första.", start: "Skapa ditt första studiepaket",
    todayWord: "idag", days: "dagar", sessionsTotal: "studiepass totalt", remaining: "kvar idag", completed: "Dagens mål klart!",
  } : ar ? {
    eyebrow: "نظرة عامة على الدراسة", sub: "ماذا تريد أن تتعلم اليوم؟", today: "ملخص اليوم",
    sessions: "جلسات الدراسة", streak: "أيام متتالية", xp: "إجمالي XP", continue: "تابع الدراسة",
    lastSaved: "آخر مجموعة محفوظة", create: "أنشئ مواد دراسية", scan: "مسح الملاحظات",
    paste: "لصق النص", photos: "اختيار الصور", next: "جلسة الدراسة التالية",
    nextTitle: "أحرز تقدمًا اليوم", nextDesc: "حوّل ملاحظاتك إلى مجموعة دراسية وتدرّب بفعالية.",
    focus: "جلسة تركيز", weak: "مواضيع صعبة", daily: "المهام اليومية", weekly: "تحديات الأسبوع",
    level: "المستوى", activity: "نشاط الدراسة", goal: "هدف اليوم", recent: "أحدث المجموعات",
    all: "عرض الكل", empty: "ستظهر مجموعاتك هنا بعد إنشاء أول مجموعة.", start: "أنشئ أول مجموعة",
    todayWord: "اليوم", days: "أيام", sessionsTotal: "جلسات إجمالاً", remaining: "متبقية اليوم", completed: "اكتمل هدف اليوم!",
  } : {
    eyebrow: "YOUR STUDY SPACE", sub: "What would you like to learn today?", today: "TODAY AT A GLANCE",
    sessions: "STUDY SESSIONS", streak: "DAY STREAK", xp: "TOTAL XP", continue: "CONTINUE LEARNING",
    lastSaved: "Your most recent study set", create: "CREATE STUDY MATERIAL", scan: "Scan notes",
    paste: "Paste text", photos: "Upload photos", next: "YOUR NEXT STUDY SESSION",
    nextTitle: "Make progress today", nextDesc: "Turn your notes into a study set, then practise with active recall.",
    focus: "Focus session", weak: "Weak topics", daily: "DAILY QUESTS", weekly: "WEEKLY MISSIONS",
    level: "LEVEL", activity: "STUDY ACTIVITY", goal: "Daily goal", recent: "RECENT STUDY SETS",
    all: "View all", empty: "Your study sets will appear here after you create your first one.", start: "Create your first study set",
    todayWord: "today", days: "days", sessionsTotal: "sessions total", remaining: "left today", completed: "Daily goal reached!",
  };

  return (
    <View style={s.root}>
      <View style={s.header}>
        <View style={s.headerCopy}>
          <View style={s.eyebrowRow}><View style={s.liveDot} /><Text style={s.eyebrow}>{copy.eyebrow}</Text></View>
          <Text style={s.greeting}>{welcomeLine}</Text>
          <Text style={s.subtitle}>{copy.sub}</Text>
          <Text style={s.date}>{new Date().toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" })}</Text>
        </View>
        <Pressable onPress={() => router.push("/account")} style={s.avatar} accessibilityRole="button" accessibilityLabel="Open account">
          {avatarUrl ? <Image source={{ uri: avatarUrl }} style={s.avatarImage} /> : <Text style={s.avatarText}>{name[0]?.toUpperCase() || "S"}</Text>}
          <View style={s.avatarStatus} />
        </Pressable>
      </View>

      <GlassSurface style={s.hero} radius={26} intensity={48}>
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(32,191,192,0.25)", "rgba(22,127,166,0.08)", "rgba(16,43,80,0.02)"]}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={s.heroTop}>
          <View style={s.heroBadge}><Ionicons name="sparkles" size={13} color={c.accent} /><Text style={s.heroBadgeText}>{copy.today}</Text></View>
          <View style={s.heroOrb}><Ionicons name="school-outline" size={25} color={c.accent} /></View>
        </View>
        <Text style={s.heroTitle}>{sv ? "Lite varje dag gör skillnad." : ar ? "كل يوم من التقدم يصنع فرقًا." : "Small steps. Real progress."}</Text>
        <Text style={s.heroDesc}>{copy.nextDesc}</Text>
        <View style={s.heroBottom}>
          <Pressable onPress={onScan} disabled={busy} style={s.primaryButton}>
            <Ionicons name="scan-outline" size={17} color="#062638" />
            <Text style={s.primaryButtonText}>{sv ? "Börja studera" : ar ? "ابدأ الدراسة" : "Start studying"}</Text>
            <Ionicons name="arrow-forward" size={16} color="#062638" />
          </Pressable>
          <Text style={s.heroFoot}>{todaySessions} / {dailyGoal} {sv ? "pass idag" : ar ? "جلسات اليوم" : "sessions today"}</Text>
        </View>
      </GlassSurface>

      <View style={s.sectionHeading}>
        <Text style={s.sectionEyebrow}>{copy.today}</Text>
      </View>
      <GlassSurface style={s.statsPanel} radius={22} intensity={38} contentStyle={s.statsContent}>
        <View style={s.stat}>
          <View style={[s.statIcon, { backgroundColor: "rgba(32,191,192,0.16)" }]}><Ionicons name="book-outline" size={17} color={c.accent} /></View>
          <Text style={s.statValue}>{sessions.length}</Text>
          <Text style={s.statLabel}>{copy.sessions}</Text>
          <Text style={s.statFoot}>{todaySessions} {copy.todayWord}</Text>
        </View>
        <View style={s.statDivider} />
        <View style={s.stat}>
          <View style={[s.statIcon, { backgroundColor: "rgba(245,165,91,0.15)" }]}><Ionicons name="flame-outline" size={17} color="#F5A55B" /></View>
          <Text style={s.statValue}>{streak}<Text style={s.statUnit}> {copy.days}</Text></Text>
          <Text style={s.statLabel}>{copy.streak}</Text>
          <Text style={s.statFoot}>{sv ? "Håll igång" : "Keep it going"}</Text>
        </View>
        <View style={s.statDivider} />
        <View style={s.stat}>
          <View style={[s.statIcon, { backgroundColor: "rgba(22,127,166,0.16)" }]}><Ionicons name="flash-outline" size={17} color={c.accent} /></View>
          <Text style={s.statValue}>{(gameState?.totalXp || 0).toLocaleString()}</Text>
          <Text style={s.statLabel}>{copy.xp}</Text>
          <Text style={s.statFoot}>{copy.level} {level.level} · {rank.title}</Text>
        </View>
      </GlassSurface>

      {latest ? (
        <Pressable onPress={() => router.push({ pathname: "/study", params: { id: latest.id } })}>
          <GlassSurface style={s.continueCard} radius={22} intensity={42}>
            <View style={s.continueIcon}><Ionicons name="play" size={19} color={c.accent} /></View>
            <View style={s.continueCopy}>
              <Text style={s.cardEyebrow}>{copy.continue}</Text>
              <Text numberOfLines={1} style={s.continueTitle}>{latest.topic || "Study set"}</Text>
              <Text style={s.cardMeta}>{copy.lastSaved} · {new Date(latest.createdAt).toLocaleDateString(locale, { month: "short", day: "numeric" })}</Text>
            </View>
            <View style={s.continueArrow}><Ionicons name="arrow-forward" size={18} color={c.accent} /></View>
          </GlassSurface>
        </Pressable>
      ) : null}

      <View style={s.sectionHeading}>
        <View><Text style={s.sectionEyebrow}>{copy.create}</Text><Text style={s.sectionTitle}>{sv ? "Börja med dina anteckningar" : ar ? "ابدأ بملاحظاتك" : "Bring your notes to life"}</Text></View>
      </View>
      <View style={s.actionGrid}>
        <Pressable disabled={busy} onPress={onScan} style={s.actionPress}>
          <GlassSurface style={s.actionCard} radius={19} intensity={34}>
            <View style={[s.actionIcon, s.actionIconBlue]}><Ionicons name="scan-outline" size={21} color="#69D9E5" /></View>
            <Text style={s.actionTitle}>{copy.scan}</Text>
            <Text style={s.actionDesc}>{sv ? "Fota sidor direkt" : ar ? "التقط صورًا لملاحظاتك" : "Capture pages with your camera"}</Text>
            <View style={s.actionArrow}><Ionicons name="arrow-up-right" size={15} color={c.accent} /></View>
          </GlassSurface>
        </Pressable>
        <Pressable onPress={onNotes} style={s.actionPress}>
          <GlassSurface style={s.actionCard} radius={19} intensity={34}>
            <View style={[s.actionIcon, s.actionIconTeal]}><Ionicons name="document-text-outline" size={21} color="#45D2C7" /></View>
            <Text style={s.actionTitle}>{copy.paste}</Text>
            <Text style={s.actionDesc}>{sv ? "Skapa quiz och flashcards" : ar ? "أنشئ بطاقات واختبارات" : "Build flashcards and quizzes"}</Text>
            <View style={s.actionArrow}><Ionicons name="arrow-up-right" size={15} color={c.accent} /></View>
          </GlassSurface>
        </Pressable>
        <Pressable onPress={onPhotos} style={s.actionPress}>
          <GlassSurface style={s.actionCard} radius={19} intensity={34}>
            <View style={[s.actionIcon, s.actionIconNavy]}><Ionicons name="images-outline" size={21} color="#9BC8FF" /></View>
            <Text style={s.actionTitle}>{copy.photos}</Text>
            <Text style={s.actionDesc}>{sv ? "Välj från galleriet" : ar ? "اختر من معرض الصور" : "Choose images from your library"}</Text>
            <View style={s.actionArrow}><Ionicons name="arrow-up-right" size={15} color={c.accent} /></View>
          </GlassSurface>
        </Pressable>
      </View>

      <GlassSurface style={s.planCard} radius={22} intensity={38}>
        <View style={s.planHeader}>
          <View style={s.planIcon}><Ionicons name="compass-outline" size={19} color={c.accent} /></View>
          <View style={{ flex: 1 }}><Text style={s.cardEyebrow}>{copy.next}</Text><Text style={s.planTitle}>{copy.nextTitle}</Text></View>
          <View style={s.levelPill}><Text style={s.levelPillText}>LVL {level.level}</Text></View>
        </View>
        <Text style={s.planDesc}>{copy.nextDesc}</Text>
        <View style={s.planLinks}>
          <Pressable onPress={() => router.push("/focus")} style={s.planLink}><Ionicons name="timer-outline" size={15} color={c.accent} /><Text style={s.planLinkText}>{copy.focus}</Text><Ionicons name="chevron-forward" size={14} color={c.subtle} /></Pressable>
          <Pressable onPress={() => router.push("/weak-topics")} style={s.planLink}><Ionicons name="bulb-outline" size={15} color={c.accent} /><Text style={s.planLinkText}>{copy.weak} · {weakCount}</Text><Ionicons name="chevron-forward" size={14} color={c.subtle} /></Pressable>
        </View>
      </GlassSurface>

      <Pressable onPress={() => router.push("/progress")}>
        <GlassSurface style={s.questCard} radius={22} intensity={42}>
          <View style={s.questHeader}>
            <View style={s.questTitleGroup}><View style={s.questIcon}><Ionicons name="trophy-outline" size={19} color={c.accent} /></View><View><Text style={s.cardEyebrow}>{copy.daily}</Text><Text style={s.questTitle}>{sv ? "Samla XP och gå upp i nivå" : ar ? "اجمع XP وارتقِ بالمستوى" : "Your next level is waiting"}</Text></View></View>
            <Ionicons name="arrow-forward" size={17} color={c.accent} />
          </View>
          {quests.slice(0, 3).map(q => (
            <View key={q.id} style={s.questRow}>
              <View style={[s.questCheck, q.progress >= q.goal && s.questDone]}>{q.progress >= q.goal ? <Ionicons name="checkmark" size={11} color="#FFFFFF" /> : null}</View>
              <View style={s.questMain}><Text style={s.questName}>{sv ? (q.id === "cards" ? "Granska 10 flashcards" : q.id === "quiz" ? "Slutför ett quiz" : q.id === "study" ? "Skapa ett studiepaket" : "Kör ett fokuspass") : q.title}</Text><View style={s.questTrack}><View style={[s.questFill, { width: Math.min(100, q.progress / q.goal * 100) + "%" }]} /></View></View>
              <Text style={s.questReward}>+{q.xp} XP</Text>
            </View>
          ))}
          <View style={s.weeklyDivider} />
          <View style={s.weeklyHeader}><Text style={s.cardEyebrow}>{copy.weekly}</Text><Text style={s.weeklyBonus}>+{weeklyQuests.reduce((sum, q) => sum + q.xp, 0)} XP</Text></View>
          {weeklyQuests.slice(0, 2).map(q => (
            <View key={q.id} style={s.weeklyRow}>
              <View style={[s.weeklyDot, q.completed && s.questDone]} />
              <Text numberOfLines={1} style={s.weeklyName}>{q.title}</Text>
              <Text style={s.weeklyProgress}>{q.progress}/{q.goal}</Text>
            </View>
          ))}
        </GlassSurface>
      </Pressable>

      <GlassSurface style={s.activityCard} radius={22} intensity={40}>
        <View style={s.sectionHeader}>
          <View><Text style={s.cardEyebrow}>{copy.activity}</Text><Text style={s.sectionTitle}>{sv ? "Dina senaste sju dagar" : ar ? "آخر سبعة أيام" : "Your last seven days"}</Text></View>
          <Pressable onPress={() => router.push("/progress")} style={s.viewAll}><Text style={s.viewAllText}>{copy.all}</Text><Ionicons name="arrow-forward" size={13} color={c.accent} /></Pressable>
        </View>
        <View style={s.chart}>
          {week.map(day => (
            <View key={day.date.toISOString()} style={s.barColumn}>
              <Text style={[s.barCount, day.isToday && s.todayBarCount]}>{day.count || ""}</Text>
              <View style={s.barTrack}><View style={[s.bar, { height: Math.max(day.count ? 9 : 4, day.count / max * 72), backgroundColor: day.isToday ? c.accent : day.count ? c.accent + "99" : c.border }]} /></View>
              <Text style={[s.barLabel, day.isToday && s.todayBarLabel]}>{day.label}</Text>
            </View>
          ))}
        </View>
        <View style={s.goalRow}>
          <View style={s.goalTextGroup}><Text style={s.goalTitle}>{copy.goal}</Text><Text style={s.goalSub}>{todaySessions >= dailyGoal ? copy.completed : (dailyGoal - todaySessions) + " " + copy.remaining}</Text></View>
          <View style={s.goalTrack}><View style={[s.goalFill, { width: Math.min(100, todaySessions / dailyGoal * 100) + "%" }]} /></View>
          <Text style={s.goalValue}>{Math.min(todaySessions, dailyGoal)}/{dailyGoal}</Text>
        </View>
        <Text style={s.totalSessions}>{sessions.length} {copy.sessionsTotal}</Text>
      </GlassSurface>

      <GlassSurface style={s.recentCard} radius={22} intensity={38}>
        <View style={s.sectionHeader}>
          <View><Text style={s.cardEyebrow}>{copy.recent}</Text><Text style={s.sectionTitle}>{sv ? "Fortsätt där du slutade" : ar ? "تابع من حيث توقفت" : "Your learning library"}</Text></View>
          <Pressable onPress={() => router.push("/history")} style={s.viewAll}><Text style={s.viewAllText}>{copy.all}</Text><Ionicons name="arrow-forward" size={13} color={c.accent} /></Pressable>
        </View>
        {sessions.length ? sessions.slice(0, 4).map((item, index) => (
          <Pressable key={item.id} onPress={() => router.push({ pathname: "/study", params: { id: item.id } })} style={[s.recentRow, index === Math.min(sessions.length, 4) - 1 && s.lastRecentRow]}>
            <View style={s.recentIcon}><Ionicons name="document-text-outline" size={17} color={c.accent} /></View>
            <View style={s.recentCopy}><Text numberOfLines={1} style={s.recentTitle}>{item.topic || "Study set"}</Text><Text style={s.recentMeta}>{new Date(item.createdAt).toLocaleDateString(locale, { month: "short", day: "numeric" })} · {item.summary ? "Saved summary" : "Flashcards & quiz"}</Text></View>
            <Ionicons name="chevron-forward" size={17} color={c.subtle} />
          </Pressable>
        )) : (
          <View style={s.emptyState}><View style={s.emptyIcon}><Ionicons name="library-outline" size={22} color={c.accent} /></View><Text style={s.emptyTitle}>{copy.start}</Text><Text style={s.emptyDesc}>{copy.empty}</Text><Pressable onPress={onNotes} style={s.emptyButton}><Text style={s.emptyButtonText}>{sv ? "Kom igång" : ar ? "ابدأ الآن" : "Get started"}</Text><Ionicons name="arrow-forward" size={14} color={c.onAccent} /></Pressable></View>
        )}
      </GlassSurface>
    </View>
  );
}

const styles = (c: ThemeColors, compact: boolean, dark: boolean) => {\n  const glassFill = dark ? "rgba(10,38,58,0.58)" : "rgba(255,255,255,0.72)";\n  return StyleSheet.create({
  root: { gap: compact ? 15 : 20, paddingBottom: compact ? 20 : 16 },
  header: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 14, paddingHorizontal: 2 },
  headerCopy: { flex: 1, minWidth: 0 },
  eyebrowRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#35C6A0" },
  eyebrow: { color: c.muted, fontSize: 9, fontWeight: "900", letterSpacing: 1.7 },
  greeting: { color: c.text, fontSize: compact ? 25 : 34, lineHeight: compact ? 31 : 40, fontWeight: "900", letterSpacing: -1.1, marginTop: 9 },
  subtitle: { color: c.muted, fontSize: 12, marginTop: 5 },
  date: { color: c.subtle, fontSize: 10, fontWeight: "700", marginTop: 9, textTransform: "capitalize" },
  avatar: { width: 48, height: 48, borderRadius: 17, backgroundColor: c.accentSoft, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImage: { width: "100%", height: "100%" },
  avatarText: { color: c.accent, fontSize: 17, fontWeight: "900" },
  avatarStatus: { position: "absolute", right: 2, bottom: 2, width: 9, height: 9, borderRadius: 5, backgroundColor: "#35C6A0", borderWidth: 2, borderColor: c.surface },
  hero: { padding: compact ? 18 : 24, borderColor: "rgba(80,205,216,0.42)", backgroundColor: "rgba(10,55,78,0.66)", shadowColor: "#167FA6", shadowOpacity: 0.22, shadowRadius: 24, elevation: 8 },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heroBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, backgroundColor: "rgba(32,191,192,0.16)", borderWidth: 1, borderColor: "rgba(125,232,237,0.24)" },
  heroBadgeText: { color: "#B7F5F1", fontSize: 8, fontWeight: "900", letterSpacing: 1.2 },
  heroOrb: { width: 43, height: 43, borderRadius: 15, backgroundColor: "rgba(145,226,239,0.13)", borderWidth: 1, borderColor: "rgba(180,240,248,0.24)", alignItems: "center", justifyContent: "center" },
  heroTitle: { color: "#F3FCFF", fontSize: compact ? 24 : 30, lineHeight: compact ? 30 : 37, fontWeight: "900", letterSpacing: -0.8, marginTop: 15, maxWidth: 520 },
  heroDesc: { color: "rgba(224,246,251,0.78)", fontSize: 11, lineHeight: 18, marginTop: 7, maxWidth: 520 },
  heroBottom: { flexDirection: compact ? "column" : "row", alignItems: compact ? "stretch" : "center", justifyContent: "space-between", gap: 12, marginTop: 19 },
  primaryButton: { minHeight: 43, borderRadius: 13, backgroundColor: "#78E0D9", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, paddingHorizontal: 15, alignSelf: compact ? "stretch" : "flex-start" },
  primaryButtonText: { color: "#062638", fontSize: 11, fontWeight: "900" },
  heroFoot: { color: "rgba(224,246,251,0.78)", fontSize: 10, fontWeight: "800" },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 2, marginBottom: -7 },
  sectionEyebrow: { color: c.muted, fontSize: 9, fontWeight: "900", letterSpacing: 1.5 },
  sectionTitle: { color: c.text, fontSize: compact ? 16 : 18, fontWeight: "900", letterSpacing: -0.3, marginTop: 4 },
  statsPanel: { borderColor: "rgba(139,205,224,0.28)", backgroundColor: glassFill },
  statsContent: { flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingVertical: compact ? 13 : 17, paddingHorizontal: 7 },
  stat: { flex: 1, minWidth: 0, alignItems: "center", gap: 3 },
  statIcon: { width: 31, height: 31, borderRadius: 11, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  statValue: { color: c.text, fontSize: compact ? 19 : 23, fontWeight: "900", letterSpacing: -0.5 },
  statUnit: { color: c.muted, fontSize: 9, fontWeight: "800" },
  statLabel: { color: c.muted, fontSize: 7, fontWeight: "900", letterSpacing: 0.6, textAlign: "center" },
  statFoot: { color: c.subtle, fontSize: 8, fontWeight: "700", marginTop: 2, textAlign: "center" },
  statDivider: { width: 1, height: 57, backgroundColor: "rgba(145,190,210,0.22)" },
  continueCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: compact ? 13 : 16, borderColor: "rgba(32,191,192,0.38)", backgroundColor: "rgba(32,191,192,0.075)" },
  continueIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: "rgba(32,191,192,0.17)", borderWidth: 1, borderColor: "rgba(120,225,230,0.23)", alignItems: "center", justifyContent: "center" },
  continueCopy: { flex: 1, minWidth: 0 },
  cardEyebrow: { color: c.accent, fontSize: 8, fontWeight: "900", letterSpacing: 1.2 },
  continueTitle: { color: c.text, fontSize: 14, fontWeight: "900", marginTop: 5 },
  cardMeta: { color: c.muted, fontSize: 9, marginTop: 4 },
  continueArrow: { width: 32, height: 32, borderRadius: 11, backgroundColor: "rgba(32,191,192,0.12)", alignItems: "center", justifyContent: "center" },
  actionGrid: { flexDirection: "row", flexWrap: "wrap", gap: compact ? 8 : 12 },
  actionPress: { flex: 1, minWidth: compact ? "30%" : 150 },
  actionCard: { minHeight: compact ? 139 : 150, padding: compact ? 11 : 15, justifyContent: "flex-start", borderColor: "rgba(145,205,224,0.26)", backgroundColor: "rgba(255,255,255,0.055)" },
  actionIcon: { width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center", marginBottom: 12, borderWidth: 1 },
  actionIconBlue: { backgroundColor: "rgba(22,127,166,0.23)", borderColor: "rgba(105,217,229,0.25)" },
  actionIconTeal: { backgroundColor: "rgba(32,191,192,0.18)", borderColor: "rgba(69,210,199,0.25)" },
  actionIconNavy: { backgroundColor: "rgba(78,128,190,0.2)", borderColor: "rgba(155,200,255,0.25)" },
  actionTitle: { color: c.text, fontSize: compact ? 10 : 12, fontWeight: "900" },
  actionDesc: { color: c.muted, fontSize: compact ? 8 : 9, lineHeight: 13, marginTop: 4 },
  actionArrow: { position: "absolute", right: 10, top: 10, width: 25, height: 25, borderRadius: 9, backgroundColor: "rgba(255,255,255,0.055)", alignItems: "center", justifyContent: "center" },
  planCard: { padding: compact ? 15 : 18, borderColor: "rgba(145,205,224,0.28)", backgroundColor: "rgba(255,255,255,0.055)" },
  planHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  planIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: "rgba(32,191,192,0.15)", alignItems: "center", justifyContent: "center" },
  planTitle: { color: c.text, fontSize: 14, fontWeight: "900", marginTop: 4 },
  levelPill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 9, backgroundColor: "rgba(32,191,192,0.14)", borderWidth: 1, borderColor: "rgba(32,191,192,0.2)" },
  levelPillText: { color: c.accent, fontSize: 9, fontWeight: "900" },
  planDesc: { color: c.muted, fontSize: 10, lineHeight: 16, marginTop: 12 },
  planLinks: { flexDirection: compact ? "column" : "row", gap: 8, marginTop: 13 },
  planLink: { flex: 1, minHeight: 38, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 10, borderRadius: 11, backgroundColor: dark ? "rgba(255,255,255,0.055)" : "rgba(255,255,255,0.42)", borderWidth: 1, borderColor: "rgba(145,205,224,0.16)" },
  planLinkText: { flex: 1, color: c.text, fontSize: 9, fontWeight: "800" },
  questCard: { padding: compact ? 15 : 18, gap: 13, borderColor: "rgba(145,205,224,0.3)", backgroundColor: "rgba(255,255,255,0.055)" },
  questHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  questTitleGroup: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  questIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: "rgba(32,191,192,0.16)", alignItems: "center", justifyContent: "center" },
  questTitle: { color: c.text, fontSize: 12, fontWeight: "900", marginTop: 4 },
  questRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  questCheck: { width: 17, height: 17, borderRadius: 6, borderWidth: 1.4, borderColor: c.border, alignItems: "center", justifyContent: "center" },
  questDone: { backgroundColor: "#39B98D", borderColor: "#39B98D" },
  questMain: { flex: 1 },
  questName: { color: c.text, fontSize: 9, fontWeight: "800" },
  questTrack: { height: 5, borderRadius: 5, backgroundColor: "rgba(145,190,210,0.18)", overflow: "hidden", marginTop: 6 },
  questFill: { height: "100%", borderRadius: 5, backgroundColor: c.accent },
  questReward: { color: c.accent, fontSize: 9, fontWeight: "900" },
  weeklyDivider: { height: 1, backgroundColor: "rgba(145,190,210,0.2)", marginVertical: 1 },
  weeklyHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  weeklyBonus: { color: c.accent, fontSize: 9, fontWeight: "900" },
  weeklyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  weeklyDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "rgba(32,191,192,0.45)" },
  weeklyName: { flex: 1, color: c.muted, fontSize: 9, fontWeight: "700" },
  weeklyProgress: { color: c.subtle, fontSize: 9, fontWeight: "900" },
  activityCard: { padding: compact ? 15 : 18, borderColor: "rgba(145,205,224,0.28)", backgroundColor: "rgba(255,255,255,0.055)" },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  viewAll: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 5 },
  viewAllText: { color: c.accent, fontSize: 9, fontWeight: "900" },
  chart: { height: 125, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-around", paddingTop: 12 },
  barColumn: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 6 },
  barCount: { color: c.subtle, fontSize: 8, fontWeight: "800", height: 10 },
  todayBarCount: { color: c.accent },
  barTrack: { height: 76, justifyContent: "flex-end", alignItems: "center" },
  bar: { width: compact ? 15 : 22, borderRadius: 7 },
  barLabel: { color: c.subtle, fontSize: 8, fontWeight: "800" },
  todayBarLabel: { color: c.accent },
  goalRow: { flexDirection: "row", alignItems: "center", gap: 9, paddingTop: 13, marginTop: 8, borderTopWidth: 1, borderTopColor: "rgba(145,190,210,0.18)" },
  goalTextGroup: { minWidth: 83 },
  goalTitle: { color: c.text, fontSize: 9, fontWeight: "900" },
  goalSub: { color: c.muted, fontSize: 8, marginTop: 3 },
  goalTrack: { flex: 1, height: 7, borderRadius: 7, backgroundColor: "rgba(145,190,210,0.18)", overflow: "hidden" },
  goalFill: { height: "100%", borderRadius: 7, backgroundColor: c.accent },
  goalValue: { color: c.accent, fontSize: 9, fontWeight: "900" },
  totalSessions: { color: c.subtle, fontSize: 8, fontWeight: "700", marginTop: 10 },
  recentCard: { padding: compact ? 15 : 18, borderColor: "rgba(145,205,224,0.28)", backgroundColor: "rgba(255,255,255,0.055)" },
  recentRow: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: "rgba(145,190,210,0.15)" },
  lastRecentRow: { borderBottomWidth: 0 },
  recentIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: "rgba(32,191,192,0.13)", alignItems: "center", justifyContent: "center" },
  recentCopy: { flex: 1, minWidth: 0 },
  recentTitle: { color: c.text, fontSize: 11, fontWeight: "900" },
  recentMeta: { color: c.subtle, fontSize: 8, marginTop: 4 },
  emptyState: { alignItems: "center", paddingVertical: 22, paddingHorizontal: 12 },
  emptyIcon: { width: 47, height: 47, borderRadius: 16, backgroundColor: "rgba(32,191,192,0.14)", alignItems: "center", justifyContent: "center" },
  emptyTitle: { color: c.text, fontSize: 12, fontWeight: "900", marginTop: 10, textAlign: "center" },
  emptyDesc: { color: c.muted, fontSize: 10, lineHeight: 16, marginTop: 5, textAlign: "center", maxWidth: 260 },
  emptyButton: { minHeight: 36, borderRadius: 11, backgroundColor: c.accent, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, marginTop: 13 },
  emptyButtonText: { color: c.onAccent, fontSize: 9, fontWeight: "900" },
});

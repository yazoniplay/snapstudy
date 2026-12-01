import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, Image, Modal, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import GlassSurface from "./GlassSurface";
import { router, useFocusEffect } from "expo-router";

import { LocalizedText as Text } from "./LocalizedText";
import { loadStudyData, saveStudyData } from "../lib/cloud-study-data";
import type { StudyResult } from "../lib/api";
import { getLevel, getRank, type GamificationState } from "../lib/gamification";
import { supabase } from "../lib/supabase";
import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";
import { loadPlusEntitlement, type PlusEntitlement } from "../lib/plus";
import { requestMobileSidebarOpen } from "../lib/mobile-sidebar-state";

type Session = { id: string; topic: string; summary?: string; createdAt: number };
type SampleStudySet = { id: string; title: string; description: string; icon: string; tone: string; result: StudyResult };
const SAMPLE_STUDY_SETS: SampleStudySet[] = [
  {
    id: "photosynthesis",
    title: "Biology: Photosynthesis",
    description: "How plants turn light into stored chemical energy",
    icon: "leaf-outline",
    tone: "#20A69A",
    result: {
      topic: "Biology: Photosynthesis",
      summary: "Photosynthesis is the process plants, algae and some bacteria use to convert light energy into chemical energy. In plants, it mainly takes place in chloroplasts. Chlorophyll absorbs light, water is split during the light-dependent reactions, and the Calvin cycle uses carbon dioxide to build sugars. Oxygen is released as a by-product. The overall equation is: 6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂.",
      flashcards: [
        { question: "Where does photosynthesis mainly happen in plant cells?", answer: "In chloroplasts, which contain the light-absorbing pigment chlorophyll." },
        { question: "What are the raw materials for photosynthesis?", answer: "Carbon dioxide and water. Light provides the energy for the process." },
        { question: "What is the role of chlorophyll?", answer: "It absorbs light energy that powers the light-dependent reactions." },
        { question: "What gas is released during photosynthesis?", answer: "Oxygen, released when water molecules are split during the light-dependent reactions." }
      ],
      quiz: [
        { question: "Which organelle is the main site of photosynthesis in plants?", options: ["Mitochondrion", "Chloroplast", "Nucleus", "Ribosome"], answer: 1, explanation: "Chloroplasts contain chlorophyll and the structures needed for photosynthesis." },
        { question: "Which two substances are used to make sugar during photosynthesis?", options: ["Oxygen and glucose", "Nitrogen and oxygen", "Carbon dioxide and water", "Protein and water"], answer: 2, explanation: "Carbon dioxide supplies carbon, while water supplies electrons and hydrogen." },
        { question: "Why is oxygen released?", options: ["It is made when water is split", "It comes from the soil", "It is absorbed from the air", "It is produced by chlorophyll alone"], answer: 0, explanation: "The light-dependent reactions split water and release oxygen." }
      ],
      practiceTest: [
        { question: "Write the word equation for photosynthesis.", answer: "Carbon dioxide + water + light energy → glucose + oxygen." },
        { question: "Explain why photosynthesis is important to most food chains.", answer: "It stores energy in organic molecules such as glucose, which provide energy and matter for organisms that eat plants or other producers." }
      ]
    }
  },
  {
    id: "world-war-two",
    title: "World History: World War II",
    description: "Key turning points, dates and historical context",
    icon: "globe-outline",
    tone: "#4777B8",
    result: {
      topic: "World History: World War II",
      summary: "World War II lasted from 1939 to 1945 and involved countries across the world. In Europe, the war began when Nazi Germany invaded Poland on 1 September 1939. In 1941, Germany invaded the Soviet Union and Japan attacked Pearl Harbor, bringing the United States into the war. The Allied landings in Normandy on 6 June 1944 (D-Day) opened a major western front. Germany surrendered in May 1945; Japan surrendered in September 1945. The war reshaped international relations and helped lead to the creation of the United Nations.",
      flashcards: [
        { question: "When did World War II begin in Europe?", answer: "1 September 1939, when Nazi Germany invaded Poland." },
        { question: "What happened at Pearl Harbor in December 1941?", answer: "Japan attacked the US naval base at Pearl Harbor, after which the United States entered the war." },
        { question: "What was D-Day?", answer: "The Allied landings in Normandy, France, on 6 June 1944." },
        { question: "When did World War II end?", answer: "Germany surrendered in May 1945 and Japan surrendered in September 1945." }
      ],
      quiz: [
        { question: "Which event began World War II in Europe?", options: ["The invasion of Poland", "D-Day", "The attack on Pearl Harbor", "The fall of Berlin"], answer: 0, explanation: "Germany's invasion of Poland on 1 September 1939 led Britain and France to declare war." },
        { question: "Which country attacked Pearl Harbor?", options: ["Germany", "Italy", "Japan", "The Soviet Union"], answer: 2, explanation: "Japan attacked Pearl Harbor on 7 December 1941." },
        { question: "What was the main significance of D-Day?", options: ["It ended the war immediately", "It opened an Allied front in western Europe", "It began the war", "It created the United Nations"], answer: 1, explanation: "The Normandy landings opened a major western front against Nazi Germany." }
      ],
      practiceTest: [
        { question: "Give two events from 1941 that expanded the war.", answer: "Germany invaded the Soviet Union, and Japan attacked Pearl Harbor, bringing the United States into the war." },
        { question: "Why was D-Day an important turning point?", answer: "It allowed Allied forces to establish a large western front in occupied France and advance toward Germany." }
      ]
    }
  },
  {
    id: "newtons-laws",
    title: "Physics: Newton's Laws",
    description: "Motion, forces and the relationship between mass and acceleration",
    icon: "speedometer-outline",
    tone: "#6A83B9",
    result: {
      topic: "Physics: Newton's Laws",
      summary: "Newton's three laws describe how forces affect motion. The first law says an object stays at rest or moves at constant velocity unless acted on by a net external force (inertia). The second law states that the net force equals mass multiplied by acceleration: F = ma. The third law says forces come in equal and opposite pairs acting on different objects. These laws help explain everyday motion, from a book resting on a table to a bicycle speeding up.",
      flashcards: [
        { question: "What does Newton's first law describe?", answer: "Inertia: an object's motion stays unchanged unless a net external force acts on it." },
        { question: "What is Newton's second law equation?", answer: "F = ma: net force equals mass multiplied by acceleration." },
        { question: "What does Newton's third law say?", answer: "When object A exerts a force on object B, object B exerts an equal and opposite force on object A." },
        { question: "What is inertia?", answer: "The tendency of an object to resist changes to its state of motion." }
      ],
      quiz: [
        { question: "A 2 kg object accelerates at 3 m/s². What is the net force?", options: ["1.5 N", "5 N", "6 N", "9 N"], answer: 2, explanation: "F = ma = 2 × 3 = 6 newtons." },
        { question: "Which law explains why a passenger moves forward when a car stops suddenly?", options: ["First law", "Second law", "Third law", "Law of gravity only"], answer: 0, explanation: "Inertia means the passenger's body tends to keep moving until another force changes its motion." },
        { question: "Action and reaction forces act on…", options: ["The same object", "Two different objects", "Only moving objects", "Only objects at rest"], answer: 1, explanation: "The equal and opposite forces in Newton's third law act on different objects." }
      ],
      practiceTest: [
        { question: "Calculate the net force on a 4 kg object accelerating at 2 m/s².", answer: "F = ma = 4 × 2 = 8 N." },
        { question: "Explain Newton's third law using a swimmer pushing water backwards.", answer: "The swimmer pushes water backwards, and the water pushes the swimmer forwards with an equal and opposite force." }
      ]
    }
  }
];
type AnnouncementPreview = { id: string; title: string; summary: string; published_at: string; localized_content?: Record<string, { title?: string; summary?: string }>; is_read: boolean };

function MotionPressable({ children, style, onPress, disabled, accessibilityRole, accessibilityLabel, onHoverIn, onHoverOut, hoverLift = false }: {
  children: ReactNode; style?: any; onPress?: () => void; disabled?: boolean; onHoverIn?: () => void; onHoverOut?: () => void; hoverLift?: boolean;
  accessibilityRole?: "button"; accessibilityLabel?: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const hoverY = useRef(new Animated.Value(0)).current;
  const wrapperLayout = StyleSheet.flatten(style) || {};
  const animateHover = (hovered: boolean) => Animated.spring(hoverY, { toValue: hovered ? -2 : 0, useNativeDriver: true, speed: 24, bounciness: 4 }).start();
  const animate = (pressed: boolean) => Animated.parallel([
    Animated.spring(scale, { toValue: pressed ? 0.965 : 1, useNativeDriver: true, speed: 28, bounciness: 8 }),
    Animated.spring(lift, { toValue: pressed ? 2 : 0, useNativeDriver: true, speed: 25, bounciness: 7 }),
  ]).start();
  return <Animated.View style={[{ flex: wrapperLayout.flex, flexGrow: wrapperLayout.flexGrow, flexShrink: wrapperLayout.flexShrink, flexBasis: wrapperLayout.flexBasis, width: wrapperLayout.width, minWidth: wrapperLayout.minWidth, maxWidth: wrapperLayout.maxWidth, alignSelf: wrapperLayout.alignSelf, height: wrapperLayout.height, minHeight: wrapperLayout.minHeight, maxHeight: wrapperLayout.maxHeight }, { transform: [{ scale }, { translateY: Animated.add(lift, hoverY) }] }]}>
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole={accessibilityRole} accessibilityLabel={accessibilityLabel}
      onPressIn={() => animate(true)} onPressOut={() => animate(false)} onHoverIn={() => { if (hoverLift) animateHover(true); onHoverIn?.(); }} onHoverOut={() => { if (hoverLift) animateHover(false); onHoverOut?.(); }} style={style}>{children}</Pressable>
  </Animated.View>;
}
const cleanPreview = (value: string) => value.replace(/^\s{0,3}#{1,6}\s*/gm, "").replace(/\*\*(.*?)\*\*/g, "$1").replace(/__(.*?)__/g, "$1").replace(/`{1,3}/g, "").replace(/^\s*[-*+]\s+/gm, "").replace(/\[(.*?)\]\((.*?)\)/g, "$1").replace(/\n{2,}/g, " ").trim();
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
  const dark = mode === "dark";
  const { language } = useLanguage();
  const { width } = useWindowDimensions();
  const mobile = width < 820;
  const compact = width < 900;
  const s = styles(c, compact, mode === "dark", width);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [streak, setStreak] = useState(0);
  const [dailyGoal, setDailyGoal] = useState(2);
  const [plusEntitlement, setPlusEntitlement] = useState<PlusEntitlement | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [announcements, setAnnouncements] = useState<AnnouncementPreview[]>([]);
  const [aiGridWidth, setAiGridWidth] = useState(0);
  const aiColumns = 3;
  const aiGap = 16;
  const [sampleLoadingId, setSampleLoadingId] = useState<string | null>(null);
  const [sampleError, setSampleError] = useState("");
  const aiCardWidth = aiGridWidth > 0 ? Math.max(0, (aiGridWidth - aiGap * (aiColumns - 1)) / aiColumns) : undefined;
  const unreadCount = announcements.filter(item => !item.is_read).length;
  const entrance = useRef(new Animated.Value(0)).current;
  const notificationMotion = useRef(new Animated.Value(0)).current;
  const createMenuMotion = useRef(new Animated.Value(0)).current;
  const notificationBackdropMotion = useRef(new Animated.Value(0)).current;
  const createBackdropMotion = useRef(new Animated.Value(0)).current;
  const scanArrowMotion = useRef(new Animated.Value(0)).current;
  const pasteArrowMotion = useRef(new Animated.Value(0)).current;
  const photoArrowMotion = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(entrance, { toValue: 1, duration: 720, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [entrance]);
  useEffect(() => {
    Animated.spring(createMenuMotion, { toValue: createMenuOpen ? 1 : 0, useNativeDriver: true, friction: 7, tension: 105 }).start();
    Animated.timing(createBackdropMotion, { toValue: createMenuOpen ? 1 : 0, duration: createMenuOpen ? 190 : 140, useNativeDriver: true }).start();
  }, [createMenuOpen, createMenuMotion, createBackdropMotion]);
  useEffect(() => {
    Animated.spring(notificationMotion, { toValue: notificationsOpen ? 1 : 0, useNativeDriver: true, friction: 8, tension: 115 }).start();
    Animated.timing(notificationBackdropMotion, { toValue: notificationsOpen ? 1 : 0, duration: notificationsOpen ? 190 : 140, useNativeDriver: true }).start();
  }, [notificationsOpen, notificationMotion, notificationBackdropMotion]);

  useFocusEffect(useCallback(() => {
    let active = true;
    (async () => {
      const [saved, goal, user] = await Promise.all([
        loadStudyData<Session[]>("sessions", []),
        loadStudyData<number>("dailyGoal", 2),
        supabase.auth.getUser(),
      ]);
      if (!active) return;
      setSessions(Array.isArray(saved) ? [...saved].sort((a, b) => b.createdAt - a.createdAt) : []);
      const [announcementResult, userResult] = await Promise.all([
        supabase.from("announcements").select("id,title,summary,published_at,localized_content").eq("is_published", true).lte("published_at", new Date().toISOString()).order("published_at", { ascending: false }).limit(8),
        supabase.auth.getUser(),
      ]);
      if (active && announcementResult.data && userResult.data.user) {
        const { data: readRows } = await supabase.from("announcement_reads").select("announcement_id").eq("user_id", userResult.data.user.id);
        const readIds = new Set((readRows || []).map((row: any) => row.announcement_id));
        setAnnouncements(announcementResult.data.map((item: any) => ({ ...item, is_read: readIds.has(item.id) })));
      }
      const entitlement = await loadPlusEntitlement();
      if (active) setPlusEntitlement(entitlement);
      setDailyGoal(Math.max(1, Math.min(5, Number(goal) || 2)));
      if (user.data.user) {
        const { data } = await supabase.from("profiles").select("current_streak").eq("id", user.data.user.id).maybeSingle();
        if (active) setStreak(data?.current_streak || 0);
      }
    })().catch(() => {});
    return () => { active = false; };
  }, []));

  const today = new Date().toDateString();
  const todaySessions = sessions.filter(x => new Date(x.createdAt).toDateString() === today).length;
  const latest = sessions[0];
  const level = getLevel(gameState?.totalXp || 0);
  const rank = getRank(level.level);
  const locale = language === "sv" ? "sv-SE" : language === "ar" ? "ar" : "en-US";
  const sv = language === "sv";
  const ar = language === "ar";
  const copy = sv ? {
    greeting: "Vad vill du plugga idag?", continue: "FORTSÄTT DÄR DU SLUTADE", continueDesc: "Ditt senaste studiepaket",
    open: "Fortsätt", create: "Skapa studiematerial", scan: "Skanna anteckningar", scanDesc: "Fota dina sidor",
    paste: "Klistra in text", pasteDesc: "Skapa flashcards och quiz", photos: "Välj bilder", photosDesc: "Importera från galleriet",
    recent: "Senaste studiepaket", all: "Visa alla", empty: "Dina sparade studiepaket visas här.",
    first: "Skapa ditt första studiepaket", firstHint: "Flashcards · quiz · sammanfattningar", emptyAction: "Skapa studiepaket", emptyGuidance: "Lägg till anteckningar, text eller bilder för att börja.", scanHint: "Anteckningar · handouts", pasteHint: "Kopierad text · sammanfattningar", photoHint: "Foton · skärmbilder", tools: "Studieverktyg", focus: "Fokuspass", weak: "Svåra ämnen",
    today: "DAGENS MÅL", done: "Klart för idag", left: "studiepass kvar", sessions: "studiepass", streak: "dagars streak",
    level: "Nivå", noRecent: "Inget att fortsätta med ännu", noRecentDesc: "Skapa ett studiepaket från dina anteckningar för att komma igång.",
  } : ar ? {
    greeting: "ماذا تريد أن تدرس اليوم؟", continue: "تابع من حيث توقفت", continueDesc: "أحدث مجموعة دراسية",
    open: "متابعة", create: "أنشئ مواد دراسية", scan: "مسح الملاحظات", scanDesc: "التقط صورًا لصفحاتك",
    paste: "لصق النص", pasteDesc: "أنشئ بطاقات واختبارات", photos: "اختيار الصور", photosDesc: "استيراد من المعرض",
    recent: "أحدث المجموعات", all: "عرض الكل", empty: "ستظهر مجموعاتك المحفوظة هنا.",
    first: "أنشئ مجموعتك الأولى", firstHint: "بطاقات · اختبارات · ملخصات", emptyAction: "أنشئ مجموعة", emptyGuidance: "أضف ملاحظات أو نصوصًا أو صورًا للبدء.", scanHint: "ملاحظات · أوراق", pasteHint: "نص منسوخ · ملخصات", photoHint: "صور · لقطات شاشة", tools: "أدوات الدراسة", focus: "جلسة تركيز", weak: "مواضيع صعبة",
    today: "هدف اليوم", done: "اكتمل هدف اليوم", left: "جلسات متبقية", sessions: "جلسات", streak: "أيام متتالية",
    level: "المستوى", noRecent: "لا توجد مجموعة للمتابعة بعد", noRecentDesc: "أنشئ مجموعة من ملاحظاتك لتبدأ الدراسة.",
  } : {
    greeting: "What are you working on today?", continue: "Pick up where you left off", continueDesc: "Your most recent study set",
    open: "Continue studying", create: "Create study material", scan: "Scan notes", scanDesc: "Capture pages with your camera",
    paste: "Paste text", pasteDesc: "Turn text into flashcards and quizzes", photos: "Choose photos", photosDesc: "Import from your library",
    recent: "Recent study sets", all: "View all", empty: "Your saved study sets will appear here.",
    first: "Create your first study set", firstHint: "FLASHCARDS  ·  QUIZZES  ·  SUMMARY NOTES", emptyAction: "Create study set", emptyGuidance: "Add notes, text or photos to start building your library.", scanHint: "NOTES  ·  HANDOUTS", pasteHint: "COPIED TEXT  ·  SUMMARIES", photoHint: "PHOTOS  ·  SCREENSHOTS", tools: "Study tools", focus: "Focus session", weak: "Weak topics",
    today: "TODAY'S GOAL", done: "Daily goal completed", left: "study sessions left", sessions: "sessions", streak: "day streak",
    level: "Level", noRecent: "Nothing to continue yet", noRecentDesc: "Create a study set from your notes to get started.",
  };

  const openSession = (id: string) => router.push({ pathname: "/study", params: { id } });
  const startSample = async (sample: SampleStudySet) => {
    if (sampleLoadingId) return;
    const id = "sample-" + sample.id + "-v1";
    setSampleLoadingId(sample.id);
    setSampleError("");
    try {
      const current = await loadStudyData<Session[]>("sessions", []);
      const createdAt = Date.now();
      await saveStudyData("session:" + id, sample.result);
      await saveStudyData("session-language:" + id, "en");
      const next = [{ id, topic: sample.title, summary: sample.result.summary, createdAt }, ...(Array.isArray(current) ? current : []).filter(item => item.id !== id)]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 100);
      await saveStudyData("sessions", next);
      setSessions(next);
      router.push({ pathname: "/study", params: { id } });
    } catch (e: any) {
      setSampleError(e?.message || "This sample could not be opened. Please try again.");
    } finally {
      setSampleLoadingId(null);
    }
  };
  const renderSampleGrid = () => (
    <View style={s.samplePanel}>
      <View style={s.sampleIntro}>
        <Text style={s.sampleHeading}>{sv ? "Prova ett exempelpaket" : ar ? "جرّب مجموعة دراسية" : "Try a sample study set"}</Text>
        <Text style={s.sampleSubheading}>{sv ? "Öppna ett färdigt paket med kort, sammanfattning och quiz." : ar ? "افتح مجموعة جاهزة تحتوي على بطاقات وملخص واختبار." : "Open a ready-made set with flashcards, summary notes and a practice quiz."}</Text>
      </View>
      <View style={[s.sampleGrid, mobile && s.sampleGridMobile]}>
        {SAMPLE_STUDY_SETS.map(sample => {
          const title = sample.id === "photosynthesis" ? (sv ? "Biologi: Fotosyntes" : ar ? "الأحياء: البناء الضوئي" : sample.title)
            : sample.id === "world-war-two" ? (sv ? "Historia: Andra världskriget" : ar ? "التاريخ: الحرب العالمية الثانية" : sample.title)
            : (sv ? "Fysik: Newtons lagar" : ar ? "الفيزياء: قوانين نيوتن" : sample.title);
          const description = sample.id === "photosynthesis" ? (sv ? "Hur växter omvandlar ljus till kemisk energi" : ar ? "كيف تحوّل النباتات الضوء إلى طاقة كيميائية" : sample.description)
            : sample.id === "world-war-two" ? (sv ? "Viktiga vändpunkter, datum och sammanhang" : ar ? "محطات رئيسية وتواريخ وسياق تاريخي" : sample.description)
            : (sv ? "Rörelse, krafter och acceleration" : ar ? "الحركة والقوى والتسارع" : sample.description);
          return (
            <MotionPressable key={sample.id} hoverLift disabled={sampleLoadingId !== null} onPress={() => void startSample(sample)} style={[s.sampleCard, mobile && s.sampleCardMobile, sampleLoadingId === sample.id && s.sampleCardLoading]}>
              <View style={[s.sampleIcon, { backgroundColor: sample.tone + "18", borderColor: sample.tone + "38" }]}><Ionicons name={sample.icon as any} size={20} color={sample.tone}/></View>
              <View style={s.sampleCopy}>
                <Text numberOfLines={2} style={s.sampleCardTitle}>{title}</Text>
                <Text numberOfLines={mobile ? 1 : 2} style={s.sampleCardDesc}>{description}</Text>
                <Text style={s.sampleMeta}>{sample.result.flashcards.length} {sv ? "kort" : "flashcards"} · {sample.result.quiz.length} {sv ? "quizfrågor" : "quiz questions"}</Text>
              </View>
              {sampleLoadingId === sample.id ? <ActivityIndicator size="small" color={c.accent}/> : <View style={s.sampleArrow}><Ionicons name="arrow-forward" size={15} color={c.accent}/></View>}
            </MotionPressable>
          );
        })}
      </View>
      {sampleError ? <Text style={s.sampleError}>{sampleError}</Text> : null}
    </View>
  );
  const openAnnouncement = async (item: AnnouncementPreview) => {
    const user = await supabase.auth.getUser();
    if (user.data.user) {
      await supabase.from("announcement_reads").upsert(
        { announcement_id: item.id, user_id: user.data.user.id },
        { onConflict: "announcement_id,user_id" },
      );
    }
    setAnnouncements(current => current.map(row => row.id === item.id ? { ...row, is_read: true } : row));
    setNotificationsOpen(false);
    router.push({ pathname: "/announcement", params: { id: item.id } });
  };
  const aiFeatures = [
    { title: sv ? "AI-studiecoach" : ar ? "مدرب الدراسة الذكي" : "AI study coach", desc: sv ? "Få hjälp steg för steg" : "Get guided explanations", icon: "chatbubbles-outline", route: "/ai-coach", tone: "#20BFC0" },
    { title: sv ? "Flashcards" : "AI flashcards", desc: sv ? "Minneskort från dina ämnen" : "Turn topics into memory cards", icon: "albums-outline", route: "/ai-flashcards", tone: "#167FA6" },
    { title: sv ? "Quizgenerator" : "Quiz generator", desc: sv ? "Testa vad du kan" : "Check what you know", icon: "clipboard-outline", route: "/ai-quiz", tone: "#5279C7" },
    { title: sv ? "Förklara enkelt" : "Explain simply", desc: sv ? "Gör svåra idéer tydliga" : "Make complex ideas click", icon: "bulb-outline", route: "/ai-guide", tone: "#20A69A" },
    { title: sv ? "Provförberedelse" : "Exam prep", desc: sv ? "Planera inför nästa prov" : "Build an exam-ready plan", icon: "school-outline", route: "/exam-prep", tone: "#6A83B9" },
    { title: sv ? "Smart studieplan" : "Study planner", desc: sv ? "Dela upp målen i steg" : "Break goals into steps", icon: "calendar-outline", route: "/planner", tone: "#299EBD" },
    { title: sv ? "Kunskapskarta" : "Knowledge map", desc: sv ? "Se hur begreppen hänger ihop" : "Visualize how concepts connect", icon: "git-network-outline", route: "/ai-lab?tool=map", tone: "#20BFC0" },
    { title: sv ? "Adaptiv övning" : "Adaptive practice", desc: sv ? "Quiz som fokuserar på dina luckor" : "Quizzes that target your knowledge gaps", icon: "analytics-outline", route: "/ai-lab?tool=adaptive", tone: "#167FA6" },
    { title: sv ? "Smart repetition" : "Smart revision", desc: sv ? "Skapa en personlig repetitionsplan" : "Build a personalized revision plan", icon: "calendar-clear-outline", route: "/ai-lab?tool=revision", tone: "#5279C7" },
    { title: sv ? "Kontrollera svar" : "AI answer checker", desc: sv ? "Få feedback på dina egna svar" : "Get feedback on your own answers", icon: "checkmark-done-outline", route: "/ai-checker", tone: "#20A69A" },
  ];

  return (
    <Animated.View style={[s.root, { opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }, { scale: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) }] }]}>
      <View style={[s.header, mobile && s.headerCompact]}>
        <View style={s.headerMain}>
          {mobile ? <MotionPressable onPress={requestMobileSidebarOpen} style={s.mobileMenuButton} accessibilityRole="button" accessibilityLabel={sv ? "Öppna meny" : ar ? "فتح القائمة" : "Open menu"}><Ionicons name="menu" size={22} color={c.text}/></MotionPressable> : null}
          <View style={s.headerCopy}>
            <Text style={s.date}>{new Date().toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" })}</Text>
            {!mobile ? <Text style={s.headerWelcome}>{welcomeLine || name}</Text> : null}
            <Text numberOfLines={1} style={s.greeting}>{mobile ? (sv ? "Hej, " + name : ar ? "مرحبًا، " + name : "Good morning, " + name) : copy.greeting}</Text>
          </View>
        </View>
        <View style={[s.headerActions, mobile && s.headerActionsCompact]}>
          {!mobile && plusEntitlement && !plusEntitlement.active ? <Pressable onPress={() => router.push("/plus")} style={s.upgradeButton} accessibilityRole="button" accessibilityLabel={sv ? "Uppgradera till Plus" : "Upgrade to Plus"}>
            <Ionicons name="sparkles" size={14} color="#FFFFFF" />
            <Text style={s.upgradeText}>{sv ? "Uppgradera till Plus" : ar ? "الترقية إلى Plus" : "Upgrade to Plus"}</Text>
          </Pressable> : null}
          <MotionPressable onPress={() => setCreateMenuOpen(true)} style={s.createQuickButton} accessibilityRole="button" accessibilityLabel={sv ? "Skapa studiematerial" : ar ? "إنشاء مجموعة دراسية" : "Create a study set"}>
            <Ionicons name="add" size={23} color={c.onAccent} />
          </MotionPressable>
          <MotionPressable onPress={() => setNotificationsOpen(true)} style={s.notificationButton} accessibilityRole="button" accessibilityLabel={sv ? "Aviseringar" : "Notifications"}>
            <Ionicons name="notifications-outline" size={20} color={c.text} />
            {unreadCount > 0 ? <View style={s.notificationDot}><Text style={s.notificationDotText}>{unreadCount > 9 ? "9+" : unreadCount}</Text></View> : null}
          </MotionPressable>
          <MotionPressable onPress={() => router.push("/account")} style={s.avatar} accessibilityRole="button" accessibilityLabel="Open account">
            {avatarUrl ? <Image source={{ uri: avatarUrl }} style={s.avatarImage} /> : <Text style={s.avatarText}>{name[0]?.toUpperCase() || "S"}</Text>}
          </MotionPressable>
        </View>
      </View>

      <Modal visible={createMenuOpen} transparent animationType="none" statusBarTranslucent onRequestClose={() => setCreateMenuOpen(false)}>
        <View style={s.createMenuRoot}>
          <Animated.View style={[s.notificationBackdrop, { opacity: createBackdropMotion }]}><Pressable style={StyleSheet.absoluteFill} onPress={() => setCreateMenuOpen(false)} /></Animated.View>
          <Animated.View style={[s.createMenuPopup, { opacity: createMenuMotion, transform: [{ translateY: createMenuMotion.interpolate({ inputRange: [0, 1], outputRange: [-34, 0] }) }, { scale: createMenuMotion.interpolate({ inputRange: [0, 1], outputRange: [0.91, 1] }) }, { rotateX: createMenuMotion.interpolate({ inputRange: [0, 1], outputRange: ["5deg", "0deg"] }) }] }]}>
            <View style={s.notificationPopupHeader}>
              <View style={s.notificationPopupTitleRow}>
                <Ionicons name="sparkles" size={17} color={c.accent} />
                <Text style={s.notificationPopupTitle}>{sv ? "Skapa ett studiepaket" : ar ? "أنشئ مجموعة دراسية" : "Create a study set"}</Text>
              </View>
              <Pressable onPress={() => setCreateMenuOpen(false)} hitSlop={10} style={s.notificationClose}>
                <Ionicons name="close" size={18} color={c.muted} />
              </Pressable>
            </View>
            <Text style={s.createMenuIntro}>{sv ? "Välj hur du vill lägga till ditt studiematerial." : ar ? "اختر طريقة إضافة موادك الدراسية." : "Choose how you want to add your study material."}</Text>
            <Pressable disabled={busy} onPress={() => { setCreateMenuOpen(false); onNotes(); }} style={s.createMenuOption}>
              <View style={[s.createMenuIcon, { backgroundColor: "rgba(32,191,192,0.14)" }]}><Ionicons name="clipboard-outline" size={20} color="#159B98" /></View>
              <View style={s.createMenuCopy}>
                <Text style={s.createMenuTitle}>{sv ? "Klistra in text" : ar ? "الصق النص" : "Paste text"}</Text>
                <Text style={s.createMenuDesc}>{sv ? "Skapa ett studiepaket från dina anteckningar" : "Turn your notes or copied text into a study set"}</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={c.subtle} />
            </Pressable>
            <Pressable disabled={busy} onPress={() => { setCreateMenuOpen(false); onScan(); }} style={s.createMenuOption}>
              <View style={[s.createMenuIcon, { backgroundColor: "rgba(22,127,166,0.13)" }]}><Ionicons name="camera-outline" size={20} color="#167FA6" /></View>
              <View style={s.createMenuCopy}>
                <Text style={s.createMenuTitle}>{sv ? "Ta en bild" : ar ? "التقط صورة" : "Take a picture"}</Text>
                <Text style={s.createMenuDesc}>{sv ? "Fotografera anteckningar med kameran" : "Capture your notes with the camera"}</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={c.subtle} />
            </Pressable>
            <Pressable disabled={busy} onPress={() => { setCreateMenuOpen(false); onPhotos(); }} style={[s.createMenuOption, s.createMenuOptionLast]}>
              <View style={[s.createMenuIcon, { backgroundColor: "rgba(71,119,184,0.13)" }]}><Ionicons name="images-outline" size={20} color="#4777B8" /></View>
              <View style={s.createMenuCopy}>
                <Text style={s.createMenuTitle}>{sv ? "Välj en bild" : ar ? "اختر صورة" : "Choose an image"}</Text>
                <Text style={s.createMenuDesc}>{sv ? "Importera anteckningar från ditt galleri" : "Import notes or screenshots from your gallery"}</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={c.subtle} />
            </Pressable>
          </Animated.View>
        </View>
      </Modal>

      <Modal visible={notificationsOpen} transparent animationType="none" statusBarTranslucent onRequestClose={() => setNotificationsOpen(false)}>
        <View style={s.notificationModalRoot}>
          <Animated.View style={[s.notificationBackdrop, { opacity: notificationBackdropMotion }]}><Pressable style={StyleSheet.absoluteFill} onPress={() => setNotificationsOpen(false)} /></Animated.View>
          <Animated.View style={[s.notificationPopup, { opacity: notificationMotion, transform: [{ translateY: notificationMotion.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }, { scale: notificationMotion.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }, { rotateX: notificationMotion.interpolate({ inputRange: [0, 1], outputRange: ["3deg", "0deg"] }) }] }]}>
            <View style={s.notificationPopupHeader}>
              <View style={s.notificationPopupTitleRow}>
                <Ionicons name="notifications" size={17} color={c.accent} />
                <Text style={s.notificationPopupTitle}>{sv ? "Aviseringar" : ar ? "الإشعارات" : "Notifications"}</Text>
              </View>
              <Pressable onPress={() => setNotificationsOpen(false)} hitSlop={10} style={s.notificationClose}>
                <Ionicons name="close" size={18} color={c.muted} />
              </Pressable>
            </View>
            <View style={s.notificationList}>
              {announcements.length ? announcements.map(item => (
                <Pressable key={item.id} onPress={() => openAnnouncement(item)} style={[s.announcementRow, !item.is_read && s.announcementUnread]}>
                  <View style={s.announcementIcon}><Ionicons name="megaphone-outline" size={18} color={c.accent} /></View>
                  <View style={s.announcementCopy}>
                    <Text numberOfLines={2} style={s.announcementTitle}>{(() => { const localized = item.localized_content?.[language]; return localized?.title || item.title; })()}</Text>
                    <Text numberOfLines={2} style={s.announcementSummary}>{(() => { const localized = (item as any).localized_content?.[language]; return localized?.summary || item.summary; })()}</Text>
                    <Text style={s.announcementDate}>{new Date(item.published_at).toLocaleDateString(locale, { month: "short", day: "numeric" })}</Text>
                  </View>
                  {!item.is_read ? <View style={s.unreadIndicator} /> : <Ionicons name="chevron-forward" size={16} color={c.subtle} />}
                </Pressable>
              )) : <View style={s.notificationEmpty}>
                <View style={s.notificationEmptyIcon}><Ionicons name="checkmark-done-outline" size={23} color={c.accent} /></View>
                <Text style={s.notificationEmptyTitle}>{sv ? "Allt är uppdaterat" : ar ? "لا توجد إشعارات جديدة" : "You're all caught up"}</Text>
                <Text style={s.notificationEmptyText}>{sv ? "Nya aviseringar visas här." : ar ? "ستظهر الإشعارات الجديدة هنا." : "New announcements will appear here."}</Text>
              </View>}
            </View>
          </Animated.View>
        </View>
      </Modal>

      {mobile ? (
        <View style={s.mobileHome}>
          <View style={s.mobileSectionHeading}>
            <Text style={s.mobileSectionTitle}>{sv ? "Fortsätt lära dig" : ar ? "تابع التعلم" : "Continue learning"}</Text>
            <Text style={s.mobileSectionHint}>{latest ? copy.continueDesc : copy.noRecentDesc}</Text>
          </View>
          {latest ? (
            <GlassSurface style={s.mobileContinueShell} intensity={34} radius={23}>
              <MotionPressable hoverLift onPress={() => openSession(latest.id)} style={s.mobileContinueCard}>
                <View style={s.mobileContinueTop}>
                  <View style={s.mobileContinueIcon}><Ionicons name="book" size={21} color={c.accent}/></View>
                  <View style={s.mobileContinueMeta}><Text style={s.mobileContinueEyebrow}>{sv ? "SENAST ÖPPNAD" : ar ? "آخر مجموعة" : "RECENT STUDY SET"}</Text><Text style={s.mobileContinueDate}>{new Date(latest.createdAt).toLocaleDateString(locale,{month:"short",day:"numeric"})}</Text></View>
                  <Ionicons name="arrow-up-right-box" size={19} color={c.accent}/>
                </View>
                <Text numberOfLines={2} style={s.mobileContinueTitle}>{latest.topic || "Study set"}</Text>
                <Text numberOfLines={2} style={s.mobileContinueSummary}>{latest.summary ? cleanPreview(latest.summary) : copy.continueDesc}</Text>
                <View style={s.mobileContinueBottom}>
                  <View style={s.mobileContinueButton}><Text style={s.mobileContinueButtonText}>{copy.open}</Text><Ionicons name="arrow-forward" size={15} color={c.onAccent}/></View>
                  <Text style={s.mobileContinueMetaText}>{sessions.length} {copy.sessions}</Text>
                </View>
              </MotionPressable>
            </GlassSurface>
          ) : (
            <GlassSurface style={s.mobileContinueShell} intensity={26} radius={23}>
              <View style={s.mobileEmptyContinue}>
                <View style={s.mobileContinueIcon}><Ionicons name="book-outline" size={21} color={c.accent}/></View>
                <Text style={s.mobileContinueTitle}>{copy.first}</Text>
                <Text style={s.mobileContinueSummary}>{copy.noRecentDesc}</Text>
                <Pressable onPress={() => setCreateMenuOpen(true)} style={s.mobileContinueButton}><Text style={s.mobileContinueButtonText}>{copy.first}</Text><Ionicons name="arrow-forward" size={15} color={c.onAccent}/></Pressable>
              </View>
            </GlassSurface>
          )}

          <View style={s.mobileSectionHeading}>
            <View><Text style={s.mobileSectionTitle}>{sv ? "Skapa ett studiepaket" : ar ? "أنشئ مجموعة دراسية" : "Create a study set"}</Text><Text style={s.mobileSectionHint}>{sv ? "Välj hur du vill börja" : "Start with your notes, text or photos"}</Text></View>
            <Pressable onPress={() => setCreateMenuOpen(true)} style={s.mobileSeeAll}><Text style={s.mobileSeeAllText}>{sv ? "Alla sätt" : "All options"}</Text><Ionicons name="chevron-forward" size={14} color={c.accent}/></Pressable>
          </View>
          <View style={s.mobileCreateGrid}>
            <MotionPressable hoverLift disabled={busy} onPress={onScan} style={[s.mobileCreateCard,s.mobileCreateScan]}>
              <View style={[s.mobileCreateIcon,{backgroundColor:dark?"rgba(22,127,166,0.20)":"#E3F2F8"}]}><Ionicons name="camera-outline" size={22} color="#167FA6"/></View>
              <View style={s.mobileCreateCopy}><Text style={s.mobileCreateTitle}>{sv ? "Ta en bild" : "Take a picture"}</Text><Text style={s.mobileCreateDesc}>{sv ? "Skanna dina anteckningar med kameran" : "Scan your notes with the camera"}</Text></View>
              <Ionicons name="arrow-forward" size={19} color="#167FA6"/>
            </MotionPressable>
            <MotionPressable hoverLift disabled={busy} onPress={onNotes} style={[s.mobileCreateCard,s.mobileCreateImport]}>
              <View style={[s.mobileCreateIcon,{backgroundColor:dark?"rgba(32,191,192,0.18)":"#E1F6F2"}]}><Ionicons name="clipboard-outline" size={22} color="#159B98"/></View>
              <View style={s.mobileCreateCopy}><Text style={s.mobileCreateTitle}>{sv ? "Klistra in text" : "Paste text"}</Text><Text style={s.mobileCreateDesc}>{sv ? "Förvandla anteckningar till studiematerial" : "Turn notes or copied text into study material"}</Text></View>
              <Ionicons name="arrow-forward" size={19} color="#159B98"/>
            </MotionPressable>
            <MotionPressable hoverLift disabled={busy} onPress={onPhotos} style={[s.mobileCreateCard,s.mobileCreatePhotos]}>
              <View style={[s.mobileCreateIcon,{backgroundColor:dark?"rgba(71,119,184,0.20)":"#EAF0FB"}]}><Ionicons name="images-outline" size={22} color="#4777B8"/></View>
              <View style={s.mobileCreateCopy}><Text style={s.mobileCreateTitle}>{sv ? "Välj bilder" : "Choose photos"}</Text><Text style={s.mobileCreateDesc}>{sv ? "Importera sidor från ditt galleri" : "Import pages and screenshots from your gallery"}</Text></View>
              <Ionicons name="arrow-forward" size={19} color="#4777B8"/>
            </MotionPressable>
          </View>

          <GlassSurface style={s.mobileGoalShell} intensity={22} radius={19}>
            <View style={s.mobileGoalCard}>
              <View style={s.mobileGoalTop}>
                <View style={s.mobileGoalIcon}><Ionicons name="flag-outline" size={17} color={c.accent}/></View>
                <View style={s.mobileGoalCopy}><Text style={s.mobileGoalTitle}>{sv ? "Dagens mål" : ar ? "هدف اليوم" : "Today's goal"}</Text><Text style={s.mobileGoalSub}>{todaySessions >= dailyGoal ? copy.done : (dailyGoal - todaySessions) + " " + copy.left}</Text></View>
                <Text style={s.mobileGoalCount}>{Math.min(todaySessions,dailyGoal)}<Text style={s.mobileGoalTotal}>/{dailyGoal}</Text></Text>
              </View>
              <View style={s.mobileGoalTrack}><View style={[s.mobileGoalFill,{width:percentWidth(Math.min(100,todaySessions/dailyGoal*100))}]}/></View>
              <View style={s.mobileGoalFooter}><Text style={s.mobileGoalMeta}>🔥 {streak} {copy.streak}</Text><Text style={s.mobileGoalMeta}>{copy.level} {level.level} · {rank.title}</Text></View>
            </View>
          </GlassSurface>

          <View style={s.mobileSectionHeading}>
            <Text style={s.mobileSectionTitle}>{copy.recent}</Text>
            {sessions.length > 0 ? <Pressable onPress={() => router.push("/library")} style={s.mobileSeeAll}><Text style={s.mobileSeeAllText}>{copy.all}</Text><Ionicons name="chevron-forward" size={14} color={c.accent}/></Pressable> : null}
          </View>
          <View style={s.mobileRecentCard}>
            {sessions.length ? sessions.slice(0,3).map((item,index) => (
              <Pressable key={item.id} onPress={() => openSession(item.id)} style={[s.mobileRecentRow,index===Math.min(sessions.length,3)-1&&s.mobileRecentLast]}>
                <View style={s.mobileRecentIcon}><Ionicons name="layers-outline" size={17} color={c.accent}/></View>
                <View style={s.mobileRecentCopy}><Text numberOfLines={1} style={s.mobileRecentTitle}>{item.topic || "Study set"}</Text><Text style={s.mobileRecentDate}>{new Date(item.createdAt).toLocaleDateString(locale,{month:"short",day:"numeric"})}</Text></View>
                <Ionicons name="chevron-forward" size={17} color={c.subtle}/>
              </Pressable>
            )) : renderSampleGrid()}
          </View>

          <View style={s.mobileSectionHeading}>
            <View><Text style={s.mobileSectionTitle}>{sv ? "AI för ditt lärande" : ar ? "أدوات الدراسة الذكية" : "AI for your learning"}</Text><Text style={s.mobileSectionHint}>{sv ? "Verktyg som hjälper dig framåt" : "A little help with your next study session"}</Text></View>
            <Pressable onPress={() => router.push("/ai")} style={s.mobileSeeAll}><Text style={s.mobileSeeAllText}>{sv ? "Öppna AI" : "Open AI"}</Text><Ionicons name="chevron-forward" size={14} color={c.accent}/></Pressable>
          </View>
          <View style={s.mobileAIGrid}>
            {aiFeatures.map(feature => (
              <MotionPressable key={feature.route} hoverLift onPress={() => router.push(feature.route as any)} style={s.mobileAICard}>
                <View style={[s.mobileAIIcon,{backgroundColor:feature.tone+"20",borderColor:feature.tone+"45"}]}><Ionicons name={feature.icon as any} size={21} color={feature.tone}/></View>
                <View style={s.mobileAICopy}><Text numberOfLines={1} style={s.mobileAITitle}>{feature.title}</Text><Text numberOfLines={2} style={s.mobileAIDesc}>{feature.desc}</Text></View>
                <View style={s.mobileAIArrow}><Ionicons name="arrow-forward" size={17} color={c.accent}/></View>
              </MotionPressable>
            ))}
          </View>
        </View>
      ) : (
        <>
      <View style={s.mainGrid}>
        <View style={s.primaryColumn}>
          <View style={s.sectionHeading}>
            <Text style={s.sectionTitle}>{latest ? copy.continue : copy.noRecent}</Text>
            {latest ? <Text style={s.sectionEyebrow}>{copy.continueDesc}</Text> : null}
          </View>
          {latest ? (
            <GlassSurface style={s.glassContinue} intensity={30} radius={22}><Pressable onPress={() => openSession(latest.id)} style={s.continueCard}>
              <View style={s.continueTop}>
                <View style={s.documentIcon}><Ionicons name="document-text" size={22} color={c.accent} /></View>
                <Text style={s.cardDate}>{new Date(latest.createdAt).toLocaleDateString(locale, { month: "short", day: "numeric" })}</Text>
              </View>
              <Text numberOfLines={2} style={s.continueTitle}>{latest.topic || "Study set"}</Text>
              <Text numberOfLines={2} style={s.continueSummary}>{latest.summary ? cleanPreview(latest.summary) : copy.continueDesc}</Text>
              <View style={s.continueBottom}>
                <View style={s.continueButton}><Text style={s.continueButtonText}>{copy.open}</Text><Ionicons name="arrow-forward" size={15} color={c.onAccent} /></View>
                <Text style={s.smallMeta}>{sessions.length} {copy.sessions}</Text>
              </View>
            </Pressable></GlassSurface>
          ) : (
            <View style={s.emptyContinue}>
              <View style={s.emptyIcon}><Ionicons name="book-outline" size={24} color={c.accent} /></View>
              <Text style={s.emptyTitle}>{copy.first}</Text>
              <Text style={s.emptyDesc}>{copy.noRecentDesc}</Text>
              <Text style={s.heroFormatHint}>{copy.firstHint}</Text>
              <Pressable onPress={() => setCreateMenuOpen(true)} disabled={busy} style={s.continueButton}><Text style={s.continueButtonText}>{copy.first}</Text><Ionicons name="arrow-forward" size={15} color={c.onAccent} /></Pressable>
            </View>
          )}


          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>{copy.recent}</Text>
            {sessions.length > 0 ? <Pressable onPress={() => router.push("/library")} style={s.viewAll}><Text style={s.viewAllText}>{copy.all}</Text><Ionicons name="arrow-forward" size={13} color={c.accent} /></Pressable> : null}
          </View>
          <View style={s.recentCard}>
            {sessions.length ? sessions.slice(0, 4).map((item, index) => (
              <Pressable key={item.id} onPress={() => openSession(item.id)} style={[s.recentRow, index === Math.min(sessions.length, 4) - 1 && s.lastRecentRow]}>
                <View style={s.recentIcon}><Ionicons name="layers-outline" size={17} color={c.accent} /></View>
                <View style={s.recentCopy}><Text numberOfLines={1} style={s.recentTitle}>{item.topic || "Study set"}</Text><Text style={s.recentMeta}>{new Date(item.createdAt).toLocaleDateString(locale, { month: "short", day: "numeric" })}</Text></View>
                <Ionicons name="chevron-forward" size={17} color={c.subtle} />
              </Pressable>
            )) : renderSampleGrid()}
          </View>
        </View>

        <View style={s.sideColumn}>
          <GlassSurface style={s.glassGoal} intensity={24} radius={20}><View style={s.goalCard}>
            <View style={s.goalHeader}><Text style={s.goalEyebrow}>{copy.today}</Text><Ionicons name="calendar-outline" size={17} color={c.accent} /></View>
            <View style={s.goalNumbers}><Text style={s.goalCount}>{Math.min(todaySessions, dailyGoal)}</Text><Text style={s.goalTotal}>/ {dailyGoal}</Text></View>
            <Text style={s.goalStatus}>{todaySessions >= dailyGoal ? copy.done : dailyGoal - todaySessions + " " + copy.left}</Text>
            <View style={s.goalTrack}><View style={[s.goalFill, { width: percentWidth(Math.min(100, todaySessions / dailyGoal * 100)) }]} /></View>
            <View style={s.goalFooter}>
              <View style={s.miniStat}><Ionicons name="flame-outline" size={15} color="#E99A52" /><Text style={s.miniStatText}>{streak} {copy.streak}</Text></View>
              <View style={s.miniStat}><Ionicons name="flash-outline" size={15} color={c.accent} /><Text style={s.miniStatText}>{copy.level} {level.level} · {rank.title}</Text></View>
            </View>
          </View></GlassSurface>

          <Text style={s.toolsHeading}>{copy.tools}</Text>
          <Pressable onPress={() => router.push("/focus")} style={s.toolRow}>
            <View style={s.toolIcon}><Ionicons name="timer-outline" size={18} color={c.accent} /></View>
            <Text style={s.toolText}>{copy.focus}</Text>
            <Ionicons name="chevron-forward" size={16} color={c.subtle} />
          </Pressable>
          <Pressable onPress={() => router.push("/weak-topics")} style={s.toolRow}>
            <View style={s.toolIcon}><Ionicons name="bulb-outline" size={18} color={c.accent} /></View>
            <Text style={s.toolText}>{copy.weak}</Text>
            <Ionicons name="chevron-forward" size={16} color={c.subtle} />
          </Pressable>
        </View>
      </View>

      <View style={s.createSection}>
        <View style={s.sectionHeading}>
          <Text style={s.sectionTitle}>{copy.create}</Text>
        </View>
        <View style={s.createGrid}>
          <MotionPressable hoverLift disabled={busy} onPress={onScan} onHoverIn={() => Animated.spring(scanArrowMotion, { toValue: 2, useNativeDriver: true, speed: 24, bounciness: 5 }).start()} onHoverOut={() => Animated.spring(scanArrowMotion, { toValue: 0, useNativeDriver: true, speed: 24, bounciness: 5 }).start()} style={[s.createTile, s.scanTile]}>
            <View>
              <View style={[s.createIconLarge, s.scanIcon]}><Ionicons name="camera-outline" size={25} color="#167FA6" /></View>
              <Text style={s.createTileTitle}>{sv ? "Ta en bild" : ar ? "التقط صورة" : "Take a picture"}</Text>
              <Text style={s.createTileDesc}>{sv ? "Fotografera dina anteckningar" : ar ? "صوّر ملاحظاتك" : "Capture notes with your camera"}</Text>
              <Text style={s.createTileHint}>{copy.scanHint}</Text>
            </View>
            <View style={s.createTileAction}><Text style={s.createTileActionText}>{sv ? "Öppna kamera" : ar ? "افتح الكاميرا" : "Open camera"}</Text><Animated.View style={{ transform: [{ translateX: scanArrowMotion }] }}><Ionicons name="arrow-forward" size={15} color={c.accent}/></Animated.View></View>
          </MotionPressable>
          <MotionPressable hoverLift disabled={busy} onPress={onNotes} onHoverIn={() => Animated.spring(pasteArrowMotion, { toValue: 2, useNativeDriver: true, speed: 24, bounciness: 5 }).start()} onHoverOut={() => Animated.spring(pasteArrowMotion, { toValue: 0, useNativeDriver: true, speed: 24, bounciness: 5 }).start()} style={[s.createTile, s.pasteTile]}>
            <View>
              <View style={[s.createIconLarge, s.textIcon]}><Ionicons name="clipboard-outline" size={25} color="#159B98" /></View>
              <Text style={s.createTileTitle}>{sv ? "Klistra in text" : ar ? "الصق النص" : "Paste text"}</Text>
              <Text style={s.createTileDesc}>{sv ? "Förvandla text till studiematerial" : ar ? "حوّل النص إلى مواد دراسية" : "Turn notes or copied text into study material"}</Text>
              <Text style={s.createTileHint}>{copy.pasteHint}</Text>
            </View>
            <View style={s.createTileAction}><Text style={s.createTileActionText}>{sv ? "Lägg till text" : ar ? "أضف نصًا" : "Add text"}</Text><Animated.View style={{ transform: [{ translateX: pasteArrowMotion }] }}><Ionicons name="arrow-forward" size={15} color={c.accent}/></Animated.View></View>
          </MotionPressable>
          <MotionPressable hoverLift disabled={busy} onPress={onPhotos} onHoverIn={() => Animated.spring(photoArrowMotion, { toValue: 2, useNativeDriver: true, speed: 24, bounciness: 5 }).start()} onHoverOut={() => Animated.spring(photoArrowMotion, { toValue: 0, useNativeDriver: true, speed: 24, bounciness: 5 }).start()} style={[s.createTile, s.photoTile]}>
            <View>
              <View style={[s.createIconLarge, s.photoIcon]}><Ionicons name="images-outline" size={25} color="#4777B8" /></View>
              <Text style={s.createTileTitle}>{sv ? "Välj bilder" : ar ? "اختر الصور" : "Choose photos"}</Text>
              <Text style={s.createTileDesc}>{sv ? "Importera sidor från galleriet" : ar ? "استورد صفحات من معرض الصور" : "Import pages and screenshots from your library"}</Text>
              <Text style={s.createTileHint}>{copy.photoHint}</Text>
            </View>
            <View style={s.createTileAction}><Text style={s.createTileActionText}>{sv ? "Öppna galleri" : ar ? "افتح المعرض" : "Open gallery"}</Text><Animated.View style={{ transform: [{ translateX: photoArrowMotion }] }}><Ionicons name="arrow-forward" size={15} color={c.accent}/></Animated.View></View>
          </MotionPressable>
        </View>
      </View>

      <View style={s.aiSection}>
        <View style={s.sectionHeader}><Text style={s.sectionTitle}>{sv ? "AI tools" : ar ? "استوديو الدراسة بالذكاء الاصطناعي" : "AI tools"}</Text><Text style={s.aiBadge}>AI</Text></View>
        <Text style={s.aiIntro}>{sv ? "Välj ett verktyg och gör nästa studiepass mer aktivt." : "Choose a tool to turn your next study session into active learning."}</Text>
        <View style={[s.aiGrid,{gap:aiGap}]} onLayout={event => { const measured = event.nativeEvent.layout.width; setAiGridWidth(current => Math.abs(current - measured) > 1 ? measured : current); }}>{aiFeatures.map((feature, index) => <MotionPressable key={feature.route} hoverLift onPress={() => router.push(feature.route as any)} style={[s.aiFeature, aiCardWidth !== undefined ? { width: aiCardWidth, flexBasis: aiCardWidth } : null, index === 0 && s.aiFeatureFeatured]}><View style={[s.aiFeatureIcon, { backgroundColor: feature.tone + "20", borderColor: feature.tone + "45" }]}><Ionicons name={feature.icon as any} size={20} color={feature.tone}/></View><Text style={s.aiFeatureTitle} numberOfLines={2}>{feature.title}</Text><Text style={s.aiFeatureDesc} numberOfLines={2}>{feature.desc}</Text><View style={s.aiFeatureArrow}><Ionicons name="arrow-forward-outline" size={15} color={c.accent}/></View></MotionPressable>)}</View>
      </View>

        </>
      )}
    </Animated.View>
  );
}

const percentWidth = (value: number): `${number}%` => `${value}%` as `${number}%`;
const styles = (c: ThemeColors, compact: boolean, dark: boolean, width: number) => StyleSheet.create({

  mobileMenuButton: { width:38, height:42, borderRadius:13, alignItems:"center", justifyContent:"center", backgroundColor:c.surface, borderWidth:1, borderColor:c.border, marginRight:3, shadowColor:"#0B3550", shadowOpacity:0.1, shadowRadius:4, shadowOffset:{width:0,height:2}, elevation:2 },
  mobileHome: { width:"100%", minWidth:0, gap:21, paddingBottom:10 },
  mobileSectionHeading: { gap:4, marginTop:2 },
  mobileSectionTitle: { color:c.text, fontSize:18, lineHeight:23, fontWeight:"800", letterSpacing:-0.35 },
  mobileSectionHint: { color:c.muted, fontSize:11, lineHeight:16, marginTop:2 },
  mobileSeeAll: { flexDirection:"row", alignItems:"center", gap:3, paddingVertical:5 },
  mobileSeeAllText: { color:c.accent, fontSize:11, fontWeight:"700" },
  mobileContinueShell: { borderRadius:23, shadowColor:"#0B3550", shadowOpacity:dark?0.18:0.10, shadowRadius:12, shadowOffset:{width:0,height:7}, elevation:5 },
  mobileContinueCard: { padding:17, gap:9, borderRadius:23, borderWidth:1, borderColor:dark?"rgba(168,229,242,0.28)":"rgba(22,127,166,0.18)", backgroundColor:dark?"rgba(12,39,59,0.58)":"rgba(255,255,255,0.72)", transform:[{perspective:900},{rotateX:"1.2deg"}] },
  mobileContinueTop: { flexDirection:"row", alignItems:"center", gap:10 },
  mobileContinueIcon: { width:42, height:42, borderRadius:14, backgroundColor:c.accentSoft, alignItems:"center", justifyContent:"center", borderWidth:1, borderColor:dark?"rgba(168,229,242,0.22)":"rgba(22,127,166,0.14)" },
  mobileContinueMeta: { flex:1, gap:3 },
  mobileContinueEyebrow: { color:c.accent, fontSize:9, fontWeight:"900", letterSpacing:1.05 },
  mobileContinueDate: { color:c.muted, fontSize:10 },
  mobileContinueTitle: { color:c.text, fontSize:19, lineHeight:25, fontWeight:"800", letterSpacing:-0.4, marginTop:2 },
  mobileContinueSummary: { color:c.muted, fontSize:11, lineHeight:17 },
  mobileContinueBottom: { flexDirection:"row", alignItems:"center", justifyContent:"space-between", marginTop:4 },
  mobileContinueButton: { minHeight:39, paddingHorizontal:14, borderRadius:12, backgroundColor:c.accent, flexDirection:"row", alignItems:"center", justifyContent:"center", gap:8, alignSelf:"flex-start", shadowColor:c.accent, shadowOpacity:0.2, shadowRadius:6, shadowOffset:{width:0,height:3}, elevation:3 },
  mobileContinueButtonText: { color:c.onAccent, fontSize:11, fontWeight:"800" },
  mobileContinueMetaText: { color:c.muted, fontSize:10, fontWeight:"600" },
  mobileEmptyContinue: { padding:18, gap:10, alignItems:"flex-start" },
  mobileCreateGrid: { width:"100%", minWidth:0, flexDirection:"column", gap:12, alignItems:"stretch" },
  mobileCreateCard: { width:"100%", minWidth:0, minHeight:96, paddingHorizontal:17, paddingVertical:15, borderRadius:19, borderWidth:1, borderBottomWidth:3, flexDirection:"row", alignItems:"center", gap:14, shadowColor:"#0B3550", shadowOpacity:dark?0.16:0.085, shadowRadius:9, shadowOffset:{width:0,height:5}, elevation:4, transform:[{perspective:900},{rotateX:"1.1deg"}] },
  mobileCreateScan: { backgroundColor:dark?"rgba(14,54,78,0.86)":"#F5FBFE", borderColor:dark?"rgba(168,229,242,0.28)":"rgba(22,127,166,0.18)", borderBottomColor:dark?"rgba(168,229,242,0.34)":"rgba(22,127,166,0.24)" },
  mobileCreateImport: { backgroundColor:dark?"rgba(13,66,66,0.82)":"#F1FBF8", borderColor:dark?"rgba(168,229,242,0.28)":"rgba(22,127,166,0.18)", borderBottomColor:dark?"rgba(168,229,242,0.34)":"rgba(22,127,166,0.24)" },
  mobileCreatePhotos: { backgroundColor:dark?"rgba(28,48,78,0.84)":"#F4F7FD", borderColor:dark?"rgba(168,229,242,0.28)":"rgba(22,127,166,0.18)", borderBottomColor:dark?"rgba(168,229,242,0.34)":"rgba(22,127,166,0.24)" },
  mobileCreateIcon: { width:48, height:48, minWidth:48, borderRadius:15, backgroundColor:c.surface, borderWidth:1, borderColor:c.border, alignItems:"center", justifyContent:"center", shadowColor:"#0B3550", shadowOpacity:0.09, shadowRadius:5, shadowOffset:{width:0,height:3}, elevation:2 },
  mobileCreateCopy: { flex:1, minWidth:0, gap:5 },
  mobileCreateTitle: { color:c.text, fontSize:14, fontWeight:"800", lineHeight:19 },
  mobileCreateDesc: { color:c.muted, fontSize:11, lineHeight:16 },
  mobileGoalShell: { borderRadius:19, shadowColor:"#0B3550", shadowOpacity:dark?0.14:0.08, shadowRadius:9, shadowOffset:{width:0,height:4}, elevation:3 },
  mobileGoalCard: { padding:14, borderRadius:19, backgroundColor:dark?"rgba(12,39,59,0.52)":"rgba(255,255,255,0.62)", borderWidth:1, borderColor:c.border },
  mobileGoalTop: { flexDirection:"row", alignItems:"center", gap:10 },
  mobileGoalIcon: { width:34, height:34, borderRadius:11, backgroundColor:c.accentSoft, alignItems:"center", justifyContent:"center" },
  mobileGoalCopy: { flex:1, gap:2 },
  mobileGoalTitle: { color:c.text, fontSize:12, fontWeight:"800" },
  mobileGoalSub: { color:c.muted, fontSize:10 },
  mobileGoalCount: { color:c.text, fontSize:19, fontWeight:"900" },
  mobileGoalTotal: { color:c.muted, fontSize:11, fontWeight:"700" },
  mobileGoalTrack: { height:6, borderRadius:6, backgroundColor:c.surfaceAlt, overflow:"hidden", marginTop:12 },
  mobileGoalFill: { height:"100%", borderRadius:6, backgroundColor:c.accent },
  mobileGoalFooter: { flexDirection:"row", justifyContent:"space-between", gap:8, marginTop:10 },
  mobileGoalMeta: { color:c.muted, fontSize:9, fontWeight:"600" },
  mobileRecentCard: { borderRadius:17, paddingHorizontal:13, backgroundColor:c.surface, borderWidth:1, borderBottomWidth:2, borderColor:c.border, borderBottomColor:dark?"rgba(168,229,242,0.3)":"rgba(22,127,166,0.22)", shadowColor:"#0B3550", shadowOpacity:dark?0.12:0.06, shadowRadius:7, shadowOffset:{width:0,height:4}, elevation:2 },
  mobileRecentRow: { minHeight:59, flexDirection:"row", alignItems:"center", gap:10, borderBottomWidth:1, borderBottomColor:c.border, paddingVertical:9 },
  mobileRecentLast: { borderBottomWidth:0 },
  mobileRecentIcon: { width:34, height:34, borderRadius:11, backgroundColor:c.accentSoft, alignItems:"center", justifyContent:"center" },
  mobileRecentCopy: { flex:1, minWidth:0, gap:3 },
  mobileRecentTitle: { color:c.text, fontSize:11, fontWeight:"800" },
  mobileRecentDate: { color:c.muted, fontSize:9 },
  mobileRecentEmpty: { color:c.muted, fontSize:11, paddingVertical:17 },
  mobileAIGrid: { width:"100%", minWidth:0, flexDirection:"column", gap:11, alignItems:"stretch" },
  mobileAICard: { width:"100%", minWidth:0, minHeight:88, paddingHorizontal:16, paddingVertical:13, flexDirection:"row", alignItems:"center", gap:14, borderRadius:18, borderWidth:1, borderBottomWidth:3, borderColor:dark?"rgba(168,229,242,0.25)":"rgba(22,127,166,0.18)", borderBottomColor:dark?"rgba(32,191,192,0.55)":"rgba(22,127,166,0.28)", backgroundColor:dark?"rgba(12,39,59,0.68)":"rgba(255,255,255,0.82)", shadowColor:"#0B3550", shadowOpacity:dark?0.14:0.075, shadowRadius:8, shadowOffset:{width:0,height:4}, elevation:3, transform:[{perspective:900},{rotateX:"1deg"}] },
  mobileAIIcon: { width:46, height:46, minWidth:46, borderRadius:14, borderWidth:1, alignItems:"center", justifyContent:"center" },
  mobileAICopy: { flex:1, minWidth:0, gap:4 },
  mobileAITitle: { color:c.text, fontSize:13, fontWeight:"800", paddingRight:2 },
  mobileAIDesc: { color:c.muted, fontSize:10.5, lineHeight:15 },
  mobileAIArrow: { width:30, height:30, borderRadius:10, alignItems:"center", justifyContent:"center", backgroundColor:c.accentSoft },

  root: { width: "100%", minWidth: 0, alignSelf: "stretch", gap: 18, paddingBottom: 24 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 14, paddingHorizontal: 2 },
  headerCompact: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2, minHeight: 62 },
  headerMain: { flex: 1, minWidth: 0, minHeight: 58, flexDirection: "row", alignItems: "center", gap: 10 },
  headerCopy: { flex: 1, minWidth: 0 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 9 },
  headerActionsCompact: { alignSelf: "center", alignItems: "center", gap: 6 },
  upgradeButton: { minHeight: 38, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 12, borderRadius: 12, backgroundColor: "#167FA6", shadowColor: "#167FA6", shadowOpacity: 0.14, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  upgradeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "900" },
  createQuickButton: { width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: c.accent, borderWidth: 1, borderColor: c.accent, shadowColor: c.accent, shadowOpacity: 0.18, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  notificationButton: { width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  createMenuRoot: { flex: 1, alignItems: "flex-end", paddingTop: 76, paddingRight: 20 },
  createMenuPopup: { width: 420, maxWidth: "94%", borderRadius: 23, padding: 21, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, shadowColor: "#071827", shadowOpacity: 0.18, shadowRadius: 22, shadowOffset: { width: 0, height: 9 }, elevation: 12 },
  createMenuIntro: { color: c.muted, fontSize: 12, lineHeight: 18, marginTop: 15, marginBottom: 8 },
  createMenuOption: { minHeight: 82, flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: c.border },
  createMenuOptionLast: { borderBottomWidth: 0 },
  createMenuIcon: { width: 48, height: 48, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  createMenuCopy: { flex: 1, minWidth: 0, gap: 3 },
  createMenuTitle: { color: c.text, fontSize: 14, fontWeight: "900" },
  createMenuDesc: { color: c.muted, fontSize: 11, lineHeight: 16 },
  notificationModalRoot: { flex: 1, alignItems: "flex-end", paddingTop: 72, paddingRight: 20 },
  notificationBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(5,18,30,0.28)" },
  notificationPopup: { width: 320, maxWidth: "90%", borderRadius: 19, padding: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, shadowColor: "#071827", shadowOpacity: 0.18, shadowRadius: 22, shadowOffset: { width: 0, height: 9 }, elevation: 12 },
  notificationPopupHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: c.border },
  notificationPopupTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  notificationPopupTitle: { color: c.text, fontSize: 14, fontWeight: "900" },
  notificationDot: { position: "absolute", right: -3, top: -4, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, backgroundColor: "#E15D66", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: c.bg },
  notificationDotText: { color: "#FFFFFF", fontSize: 8, fontWeight: "900" },
  notificationList: { maxHeight: 390, paddingTop: 6 },
  announcementRow: { minHeight: 76, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: c.border, borderRadius: 11 },
  announcementUnread: { backgroundColor: c.accentSoft },
  announcementIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: c.surfaceAlt, alignItems: "center", justifyContent: "center" },
  announcementCopy: { flex: 1, minWidth: 0, gap: 3 },
  announcementTitle: { color: c.text, fontSize: 11, fontWeight: "900" },
  announcementSummary: { color: c.muted, fontSize: 9, lineHeight: 13 },
  announcementDate: { color: c.subtle, fontSize: 8, marginTop: 2 },
  unreadIndicator: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.accent },
  notificationClose: { width: 29, height: 29, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceAlt },
  notificationEmpty: { alignItems: "center", paddingVertical: 24, paddingHorizontal: 10 },
  notificationEmptyIcon: { width: 48, height: 48, borderRadius: 15, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  notificationEmptyTitle: { color: c.text, fontSize: 13, fontWeight: "900" },
  notificationEmptyText: { color: c.muted, fontSize: 11, marginTop: 5, textAlign: "center" },
  date: { color: c.muted, fontSize: 11, fontWeight: "600", textTransform: "capitalize" },
  headerWelcome: { color: c.accent, fontSize: 12, lineHeight: 17, fontWeight: "700", marginTop: 4, marginBottom: 2 },
  greeting: { color: c.text, fontSize: compact ? 19 : 29, lineHeight: compact ? 24 : 36, fontWeight: "800", letterSpacing: -0.65, marginTop: 1 },
  profileButton: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 5, paddingRight: 10, borderRadius: 15, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
  profileLabel: { color: c.text, fontSize: 11, fontWeight: "800" },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImage: { width: "100%", height: "100%" },
  avatarText: { color: c.accent, fontSize: 16, fontWeight: "800" },
  mainGrid: { flexDirection: compact ? "column" : "row", alignItems: "stretch", gap: 18 },
  primaryColumn: { flex: 1, minWidth: 0, gap: 10 },
  createSection: { width: "100%", minWidth: 0, flexShrink: 0, alignSelf: "stretch", gap: 13 },
  sideColumn: { width: compact ? "100%" : 340, minWidth: compact ? 0 : 320, flexShrink: 0, gap: 11 },
  glassContinue: { marginBottom: 1 },
  glassGoal: { marginBottom: 10 },
  sectionHeading: { gap: 4, marginTop: 2 },
  sectionTitle: { color: c.text, fontSize: 17, fontWeight: "800", letterSpacing: -0.25 },
  sectionEyebrow: { color: c.muted, fontSize: 11, lineHeight: 16 },
  continueCard: { backgroundColor: "transparent", borderColor: "transparent", borderWidth: 0, borderRadius: 21, padding: 20, gap: 9, transform: [{ perspective: 900 }, { rotateX: "1deg" }] },
  continueTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  documentIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: dark ? "rgba(32,191,192,0.16)" : "#D7F1F1", alignItems: "center", justifyContent: "center" },
  cardDate: { color: c.muted, fontSize: 10, fontWeight: "600" },
  continueTitle: { color: c.text, fontSize: 19, lineHeight: 25, fontWeight: "800", marginTop: 3 },
  continueSummary: { color: c.muted, fontSize: 11, lineHeight: 16 },
  continueBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 7 },
  continueButton: { minHeight: 39, paddingHorizontal: 14, borderRadius: 10, backgroundColor: c.accent, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, alignSelf: "flex-start" },
  continueButtonText: { color: c.onAccent, fontSize: 11, fontWeight: "800" },
  smallMeta: { color: c.muted, fontSize: 10, fontWeight: "600" },
  emptyContinue: { borderWidth: 1, borderColor: c.border, borderRadius: 17, backgroundColor: c.surface, paddingHorizontal: 17, paddingVertical: 15, alignItems: "flex-start", gap: 6 },
  heroFormatHint: { color: c.muted, fontSize: 9, fontWeight: "800", letterSpacing: 0.65, marginTop: 1, marginBottom: 2 },
  emptyIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" },
  emptyTitle: { color: c.text, fontSize: 15, fontWeight: "800" },
  emptyDesc: { color: c.muted, fontSize: 11, lineHeight: 16 },
  createGrid: { width: "100%", minWidth: 0, flexDirection: width < 560 ? "column" : "row", flexWrap: "nowrap", gap: width < 560 ? 12 : 16, alignItems: "stretch", alignSelf: "stretch" },
  createTile: { flexGrow: width < 560 ? 0 : 1, flexShrink: width < 560 ? 0 : 1, flexBasis: width < 560 ? "100%" : 0, width: width < 560 ? "100%" : undefined, minWidth: 0, height: width < 560 ? 154 : 168, minHeight: width < 560 ? 154 : 168, maxHeight: width < 560 ? 154 : 168, borderRadius: 19, paddingVertical: 15, paddingHorizontal: 18, borderWidth: 1, borderBottomWidth: 3, borderColor: dark ? "rgba(168,229,242,0.30)" : "rgba(22,127,166,0.22)", borderBottomColor: dark ? "rgba(168,229,242,0.42)" : "rgba(22,127,166,0.28)", backgroundColor: dark ? "rgba(12,39,59,0.72)" : "rgba(255,255,255,0.82)", shadowColor: "#0B3550", shadowOpacity: dark ? 0.14 : 0.075, shadowRadius: 7, shadowOffset: { width: 0, height: 4 }, elevation: 4, justifyContent: "space-between", gap: 7, transform: [{ perspective: 850 }, { rotateX: "1deg" }] },
  scanTile: {},
  pasteTile: {},
  photoTile: {},
  createIconLarge: { width: 42, height: 42, minWidth: 42, minHeight: 42, borderRadius: 13, alignItems: "center", justifyContent: "center", marginBottom: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.45)" },
  createTileTitle: { color: c.text, fontSize: 14, fontWeight: "900", lineHeight: 20, ...( { overflowWrap: "break-word", wordBreak: "normal" } as any) },
  createTileDesc: { color: c.muted, fontSize: 10.5, lineHeight: 15, marginTop: 3, minHeight: 30, ...( { overflowWrap: "break-word", wordBreak: "normal" } as any) },
  createTileHint: { color: c.accent, fontSize: 8, lineHeight: 12, fontWeight: "900", letterSpacing: 0.45, marginTop: 5 },
  createTileAction: { flexDirection: "row", flexWrap: "nowrap", alignItems: "center", alignSelf: "flex-start", gap: 6, marginTop: 5 },
  createTileActionText: { color: c.accent, fontSize: 14.5, fontWeight: "600", flexShrink: 0, ...( { overflowWrap: "break-word", wordBreak: "normal" } as any) },
  createRow: { minHeight: 69, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderBottomColor: c.border, paddingVertical: 10 },
  lastCreateRow: { borderBottomWidth: 0 },
  createIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  scanIcon: { backgroundColor: dark ? "rgba(22,127,166,0.2)" : "#E3F2F8" },
  textIcon: { backgroundColor: dark ? "rgba(32,191,192,0.17)" : "#E1F6F2" },
  photoIcon: { backgroundColor: dark ? "rgba(71,119,184,0.2)" : "#EAF0FB" },
  createCopy: { flex: 1, minWidth: 0, gap: 3 },
  createTitle: { color: c.text, fontSize: 12, fontWeight: "800" },
  createDesc: { color: c.muted, fontSize: 10 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 7 },
  viewAll: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 5 },
  viewAllText: { color: c.accent, fontSize: 10, fontWeight: "800" },
  recentCard: { backgroundColor: c.surface, borderRadius: 15, borderWidth: 1, borderColor: c.border, paddingHorizontal: 13, paddingVertical: 2 },
  recentRow: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border },
  lastRecentRow: { borderBottomWidth: 0 },
  recentIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" },
  recentCopy: { flex: 1, minWidth: 0, gap: 3 },
  recentTitle: { color: c.text, fontSize: 11, fontWeight: "800" },
  recentMeta: { color: c.muted, fontSize: 9 },
  emptyList: { color: c.muted, fontSize: 11, paddingVertical: 18, lineHeight: 16 },
  recentEmptyState: { minHeight: 78, flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 12, paddingHorizontal: 12 },
  recentEmptyIcon: { width: 35, height: 35, borderRadius: 11, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" },
  recentEmptyCopy: { flex: 1, minWidth: 0, gap: 3 },
  recentEmptyTitle: { color: c.text, fontSize: 11, fontWeight: "800" },
  recentEmptyDesc: { color: c.muted, fontSize: 9, lineHeight: 13 },
  recentEmptyAction: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 7, paddingLeft: 5 },
  recentEmptyActionText: { color: c.accent, fontSize: 9, fontWeight: "800" },
  samplePanel: { width:"100%", minWidth:0, paddingVertical:12, gap:12 },
  sampleIntro: { gap:4, paddingHorizontal:2 },
  sampleHeading: { color:c.text, fontSize:14, fontWeight:"900", letterSpacing:-0.2 },
  sampleSubheading: { color:c.muted, fontSize:10, lineHeight:15 },
  sampleGrid: { width:"100%", flexDirection:"row", alignItems:"stretch", gap:16 },
  sampleGridMobile: { flexDirection:"column", gap:9 },
  sampleCard: { flex:1, minWidth:0, minHeight:154, padding:14, borderRadius:16, borderWidth:1, borderBottomWidth:3, borderColor:dark?"rgba(168,229,242,0.25)":"rgba(22,127,166,0.17)", borderBottomColor:dark?"rgba(32,191,192,0.48)":"rgba(22,127,166,0.24)", backgroundColor:dark?"rgba(12,39,59,0.56)":"rgba(247,252,255,0.92)", justifyContent:"space-between", gap:10, shadowColor:"#0B3550", shadowOpacity:dark?0.12:0.055, shadowRadius:7, shadowOffset:{width:0,height:4}, elevation:2 },
  sampleCardMobile: { minHeight:78, height:78, paddingHorizontal:12, paddingVertical:10, flexDirection:"row", alignItems:"center", justifyContent:"flex-start", gap:11 },
  sampleCardLoading: { opacity:0.65 },
  sampleIcon: { width:38, height:38, borderRadius:12, borderWidth:1, alignItems:"center", justifyContent:"center" },
  sampleCopy: { flex:1, minWidth:0, gap:4 },
  sampleCardTitle: { color:c.text, fontSize:11.5, lineHeight:15, fontWeight:"900" },
  sampleCardDesc: { color:c.muted, fontSize:9, lineHeight:13 },
  sampleMeta: { color:c.accent, fontSize:8, lineHeight:11, fontWeight:"900", letterSpacing:0.15 },
  sampleArrow: { width:27, height:27, borderRadius:9, backgroundColor:c.accentSoft, alignItems:"center", justifyContent:"center" },
  sampleError: { color:c.danger, fontSize:10, lineHeight:14, paddingHorizontal:2 },
  goalCard: { backgroundColor: "transparent", borderWidth: 0, borderColor: "transparent", borderRadius: 20, padding: 17, marginBottom: 0 },
  goalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  goalEyebrow: { color: c.muted, fontSize: 9, fontWeight: "900", letterSpacing: 1.1 },
  goalNumbers: { flexDirection: "row", alignItems: "baseline", marginTop: 13 },
  goalCount: { color: c.text, fontSize: 31, fontWeight: "900", letterSpacing: -1 },
  goalTotal: { color: c.muted, fontSize: 14, fontWeight: "700", marginLeft: 3 },
  goalStatus: { color: c.muted, fontSize: 10, marginTop: 1 },
  goalTrack: { height: 7, borderRadius: 7, backgroundColor: c.surfaceAlt, overflow: "hidden", marginTop: 13 },
  goalFill: { height: "100%", borderRadius: 7, backgroundColor: c.accent },
  goalFooter: { borderTopWidth: 1, borderTopColor: c.border, marginTop: 14, paddingTop: 12, gap: 10 },
  miniStat: { flexDirection: "row", alignItems: "center", gap: 7 },
  miniStatText: { color: c.muted, fontSize: 10, fontWeight: "700" },
  aiSection: { width: "100%", minWidth: 0, alignSelf: "stretch", flexShrink: 0, marginTop: 18, gap: 10, paddingTop: 10, paddingBottom: 4 },
  aiIntro: { color: c.muted, fontSize: 11, lineHeight: 17, marginTop: -5 },
  aiBadge: { color: c.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.2, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, overflow: "hidden", backgroundColor: c.accentSoft },
  aiGrid: { width: "100%", minWidth: 0, alignSelf: "stretch", flexDirection: "row", flexWrap: "nowrap", alignItems: "stretch", gap: 16 },
  aiFeature: { flexGrow: 0, flexShrink: 0, minWidth: 0, height: 168, minHeight: 168, maxHeight: 168, borderRadius: 19, paddingVertical: 15, paddingHorizontal: 16, backgroundColor: dark ? "rgba(12,39,59,0.54)" : "rgba(255,255,255,0.58)", borderWidth: 1, borderColor: dark ? "rgba(168,229,242,0.20)" : "rgba(22,127,166,0.16)", shadowColor: "#0B3550", shadowOpacity: dark ? 0.08 : 0.025, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 1, justifyContent: "space-between", gap: 3, transform: [{ perspective: 1000 }, { rotateX: "1deg" }] },
  aiFeatureFeatured: { borderColor: "rgba(32,191,192,0.42)", backgroundColor: dark ? "rgba(17,67,83,0.64)" : "rgba(222,248,247,0.72)" },
  aiFeatureIcon: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", marginBottom: 5 },
  aiFeatureTitle: { color: c.text, fontSize: 13, fontWeight: "900", lineHeight: 17, paddingRight: 18, ...( { overflowWrap: "break-word", wordBreak: "normal" } as any) },
  aiFeatureDesc: { color: c.muted, fontSize: 10.5, lineHeight: 15, marginTop: 3, ...( { overflowWrap: "break-word", wordBreak: "normal" } as any) },
  aiFeatureArrow: { position: "absolute", right: 15, top: 15, opacity: 0.85 },
  toolsHeading: { color: c.text, fontSize: 13, fontWeight: "800", marginTop: 4, marginBottom: 2 },
  toolRow: { minHeight: 49, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 12, marginBottom: 2 },
  toolIcon: { width: 30, height: 30, borderRadius: 9, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" },
  toolText: { flex: 1, color: c.text, fontSize: 11, fontWeight: "700" },
});

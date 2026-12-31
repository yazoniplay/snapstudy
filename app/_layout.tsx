import { Stack, usePathname, useSegments, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StatusBar as NativeStatusBar, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import SidebarNav from "../components/SidebarNav";
import MessageNotification from "../components/MessageNotification";
import XPRewardSplash from "../components/XPRewardSplash";
import StreakMilestoneSplash from "../components/StreakMilestoneSplash";
import { ThemeProvider, useTheme } from "../lib/theme";
import { LanguageProvider, useLanguage } from "../lib/language";
import { LocalizedText as Text } from "../components/LocalizedText";
import { supabase } from "../lib/supabase";
import { getHomeLoading, subscribeHomeLoading } from "../lib/home-loading-state";
import { subscribeMobileSidebarOpen } from "../lib/mobile-sidebar-state";
import KeyboardLift from "../components/KeyboardLift";
import ConnectivityNotice from "../components/ConnectivityNotice";
import { useReminderSync } from "../lib/reminders";
import { useStreakWidget } from "../widgets/sync";
import { useStoreSync } from "../lib/billing";

function AppStack() {
  const { mode, colors, setMode, setAccentColor, setFontScale, preferencesReady } = useTheme();
  const { language, setLanguage } = useLanguage();
  useReminderSync(language);
  useStreakWidget(language);
  useStoreSync();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const segments = useSegments();
  const routeSignature = [pathname, ...segments.map(String)].join("/").toLowerCase();
  const isLandingPage = routeSignature.includes("landing");
  const presenceRef = useRef<any>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [authResolved, setAuthResolved] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [homeLoading, setHomeLoading] = useState(getHomeLoading());
  const primaryAppRoute = !isLandingPage && !(pathname === "/" && homeLoading) && pathname !== "/auth" && pathname !== "/onboarding" && pathname !== "/study" && !pathname.includes("study-pass") && !pathname.includes("study-loading");
  const showSidebar = authResolved && authenticated && primaryAppRoute;
  const showHomeControl = authResolved && authenticated && !isLandingPage && pathname !== "/" && pathname !== "/auth" && pathname !== "/onboarding";
  useEffect(() => subscribeHomeLoading(setHomeLoading), []);
  useEffect(() => subscribeMobileSidebarOpen(() => setMobileSidebarOpen(true)), []);
  useEffect(() => {
    if (!preferencesReady) return;
    let disposed = false;
    let presenceGeneration = 0;
    let activeUserId: string | null | undefined;

    async function setPresence(userId: string | null) {
      if (activeUserId === userId) return;
      activeUserId = userId;
      const generation = ++presenceGeneration;
      if (presenceRef.current) {
        const previous = presenceRef.current;
        presenceRef.current = null;
        await supabase.removeChannel(previous);
      }
      if (!userId || disposed || generation !== presenceGeneration) return;

      const channel = supabase.channel("snapstudy-presence:" + userId, {
        config: { presence: { key: userId } },
      });
      presenceRef.current = channel;
      channel.subscribe(async status => {
        if (status === "SUBSCRIBED" && !disposed &&
          generation === presenceGeneration && presenceRef.current === channel) {
          await channel.track({ user_id: userId, active_at: new Date().toISOString() });
        }
      });
    }

    function syncUserPreferences(user: { user_metadata?: Record<string, any> } | null) {
      if (!user) return;
      const metadata = user.user_metadata || {};
      if (metadata.theme === "light" || metadata.theme === "dark") setMode(metadata.theme);
      if (typeof metadata.accent_color === "string" && /^#[0-9A-Fa-f]{6}$/.test(metadata.accent_color)) {
        setAccentColor(metadata.accent_color);
      }
      if (["small","normal","large","extra-large"].includes(metadata.fontScale)) {
        setFontScale(metadata.fontScale);
      }
      const savedLanguage = metadata.app_language || metadata.language;
      if (["en","sv","ar","es","fr","de","pt","hi","zh","ja","tr"].includes(savedLanguage)) {
        setLanguage(savedLanguage);
      }
      const localPreferences: Array<[string, unknown]> = [
        ["snapstudy:card-density", metadata.cardDensity],
        ["snapstudy:daily-goal", metadata.dailyGoal],
        ["snapstudy:focus-minutes", metadata.focusMinutes],
        ["snapstudy:break-minutes", metadata.breakMinutes],
        ["snapstudy:motion", typeof metadata.reduceMotion === "boolean" ? (metadata.reduceMotion ? "off" : "on") : undefined],
      ];
      for (const [key, value] of localPreferences) {
        if (value !== undefined && value !== null) {
          void AsyncStorage.setItem(key, String(value)).catch(() => {});
        }
      }
    }

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      syncUserPreferences(session?.user || null);
      setAuthenticated(!!session?.user?.email_confirmed_at);
      setAuthResolved(true);
      void setPresence(session?.user.id || null);
    });

    supabase.auth.getSession().then(({ data }) => {
      if (disposed) return;
      syncUserPreferences(data.session?.user || null);
      setAuthenticated(!!data.session?.user?.email_confirmed_at);
      setAuthResolved(true);
      void setPresence(data.session?.user.id || null);
    }).catch(() => {
      if (!disposed) {
        setAuthenticated(false);
        setAuthResolved(true);
        void setPresence(null);
      }
    });

    return () => {
      disposed = true;
      presenceGeneration += 1;
      authListener.subscription.unsubscribe();
      if (presenceRef.current) void supabase.removeChannel(presenceRef.current);
      presenceRef.current = null;
    };
  }, [preferencesReady]);

  return (
    <View style={{ flex: 1, flexDirection: "row", direction: language === "ar" ? "rtl" : "ltr", backgroundColor: colors.bg }}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      {showSidebar ? <SidebarNav mobileOpen={mobileSidebarOpen} onMobileClose={() => setMobileSidebarOpen(false)} safeTop={insets.top} /> : null}
      <View style={{ flex: 1, minWidth: 0, paddingTop: Platform.OS === "android" ? Math.max(insets.top, NativeStatusBar.currentHeight ?? 24) : 0, backgroundColor: colors.bg }}>
        <ConnectivityNotice />
        <KeyboardLift style={{ flex: 1 }}>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: "fade",
              contentStyle: { backgroundColor: colors.bg },
            }}
          />
        </KeyboardLift>
      </View>
      {showHomeControl ? (
        <Pressable
          onPress={() => router.replace("/")}
          accessibilityRole="button"
          accessibilityLabel={language === "sv" ? "Till startsidan" : language === "ar" ? "العودة إلى الرئيسية" : "Back home"}
          style={{ position: "absolute", right: 16, bottom: Math.max(insets.bottom, 10) + 14, minHeight: 44, paddingHorizontal: 15, borderRadius: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, shadowColor: "#071827", shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 8, zIndex: 100 }}
        >
          <Ionicons name="home" size={17} color={colors.accent} />
          <Text style={{ color: colors.text, fontSize: 12, fontWeight: "800" }}>{language === "sv" ? "Hem" : language === "ar" ? "الرئيسية" : "Home"}</Text>
        </Pressable>
      ) : null}
      <MessageNotification />
      <XPRewardSplash />
      <StreakMilestoneSplash />
    </View>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <LanguageProvider>
          <AppStack />
        </LanguageProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

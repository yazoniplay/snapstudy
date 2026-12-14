import { Stack, usePathname, useSegments, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StatusBar as NativeStatusBar, View } from "react-native";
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

function AppStack() {
  const { mode, colors } = useTheme();
  const { language } = useLanguage();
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

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthenticated(!!session);
      setAuthResolved(true);
      void setPresence(session?.user.id || null);
    });

    supabase.auth.getSession().then(({ data }) => {
      if (disposed) return;
      setAuthenticated(!!data.session);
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
  }, []);

  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: colors.bg }}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      {showSidebar ? <SidebarNav mobileOpen={mobileSidebarOpen} onMobileClose={() => setMobileSidebarOpen(false)} safeTop={insets.top} /> : null}
      <View style={{ flex: 1, minWidth: 0, paddingTop: Platform.OS === "android" ? Math.max(insets.top, NativeStatusBar.currentHeight ?? 24) : 0, backgroundColor: colors.bg }}>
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

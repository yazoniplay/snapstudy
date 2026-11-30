import { Stack, usePathname, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import SidebarNav from "../components/SidebarNav";
import MessageNotification from "../components/MessageNotification";
import XPRewardSplash from "../components/XPRewardSplash";
import { ThemeProvider, useTheme } from "../lib/theme";
import { LanguageProvider } from "../lib/language";
import { supabase } from "../lib/supabase";
import { getHomeLoading, subscribeHomeLoading } from "../lib/home-loading-state";

function AppStack() {
  const { mode, colors } = useTheme();
  const pathname = usePathname();
  const segments = useSegments();
  const routeSignature = [pathname, ...segments.map(String)].join("/").toLowerCase();
  const isLandingPage = routeSignature.includes("landing");
  const presenceRef = useRef<any>(null);
  const { width } = useWindowDimensions();
  const mobile = width < 820;
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [authResolved, setAuthResolved] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [homeLoading, setHomeLoading] = useState(getHomeLoading());
  useEffect(() => subscribeHomeLoading(setHomeLoading), []);
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) { setAuthenticated(!!data.session); setAuthResolved(true); }
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthenticated(!!session);
      setAuthResolved(true);
    });
    return () => { active = false; authListener.subscription.unsubscribe(); };
  }, []);
  const screenMotion = useRef(new Animated.Value(1)).current;
  const showSidebar = authResolved && authenticated && !isLandingPage && !(pathname === "/" && homeLoading) && pathname !== "/auth" && pathname !== "/onboarding" && pathname !== "/study" && !pathname.includes("study-pass") && !pathname.includes("study-loading");
  useEffect(() => {
    screenMotion.setValue(0);
    Animated.spring(screenMotion, { toValue: 1, useNativeDriver: true, friction: 10, tension: 85 }).start();
  }, [pathname, screenMotion]);

  useEffect(() => {
    let disposed = false;
    async function setPresence(userId: string | null) {
      if (presenceRef.current) {
        const previous = presenceRef.current;
        presenceRef.current = null;
        await supabase.removeChannel(previous);
      }
      if (!userId || disposed) return;
      const channel = supabase.channel("snapstudy-presence:" + userId, { config: { presence: { key: userId } } });
      presenceRef.current = channel;
      channel.subscribe(async status => {
        if (status === "SUBSCRIBED" && !disposed && presenceRef.current === channel) {
          await channel.track({ user_id: userId, active_at: new Date().toISOString() });
        }
      });
    }
    supabase.auth.getSession().then(({ data }) => {
      if (!disposed) void setPresence(data.session?.user.id || null);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      void setPresence(session?.user.id || null);
    });
    return () => {
      disposed = true;
      listener.subscription.unsubscribe();
      if (presenceRef.current) void supabase.removeChannel(presenceRef.current);
      presenceRef.current = null;
    };
  }, []);

  return (
    <View style={{ flex: 1, flexDirection: "row", backgroundColor: colors.bg }}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      {showSidebar ? <SidebarNav mobileOpen={mobileSidebarOpen} onMobileClose={() => setMobileSidebarOpen(false)} /> : null}
      {showSidebar && mobile ? <Pressable onPress={() => setMobileSidebarOpen(value => !value)} accessibilityRole="button" accessibilityLabel="Open or close navigation" style={{ position: "absolute", zIndex: 18, top: 10, left: 12, width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, shadowColor: "#000", shadowOpacity: 0.10, shadowRadius: 8, elevation: 4 }}><Ionicons name={mobileSidebarOpen ? "close" : "menu"} size={22} color={colors.text} /></Pressable> : null}
      <Animated.View style={{ flex: 1, minWidth: 0, backgroundColor: colors.bg, opacity: screenMotion, transform: [{ translateX: screenMotion.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "fade",
            contentStyle: { backgroundColor: colors.bg },
          }}
        />
      </Animated.View>
      <MessageNotification />
      <XPRewardSplash />
    </View>
  );
}

export default function Layout() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AppStack />
      </LanguageProvider>
    </ThemeProvider>
  );
}

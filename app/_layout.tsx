import { Stack, usePathname, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Animated, Platform, View, useWindowDimensions } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import SidebarNav from "../components/SidebarNav";
import BottomNav from "../components/BottomNav";
import MessageNotification from "../components/MessageNotification";
import XPRewardSplash from "../components/XPRewardSplash";
import { ThemeProvider, useTheme } from "../lib/theme";
import { LanguageProvider } from "../lib/language";
import { supabase } from "../lib/supabase";
import { getHomeLoading, subscribeHomeLoading } from "../lib/home-loading-state";
import { subscribeMobileSidebarOpen } from "../lib/mobile-sidebar-state";

function AppStack() {
  const { mode, colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const mobile = width < 820;
  const pathname = usePathname();
  const segments = useSegments();
  const routeSignature = [pathname, ...segments.map(String)].join("/").toLowerCase();
  const isLandingPage = routeSignature.includes("landing");
  const presenceRef = useRef<any>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [authResolved, setAuthResolved] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [homeLoading, setHomeLoading] = useState(getHomeLoading());
  useEffect(() => subscribeHomeLoading(setHomeLoading), []);
  useEffect(() => subscribeMobileSidebarOpen(() => setMobileSidebarOpen(true)), []);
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
  const primaryAppRoute = !isLandingPage && !(pathname === "/" && homeLoading) && pathname !== "/auth" && pathname !== "/onboarding" && pathname !== "/study" && !pathname.includes("study-pass") && !pathname.includes("study-loading");
  const showSidebar = authResolved && authenticated && !mobile && primaryAppRoute;
  const showBottomNav = authResolved && authenticated && mobile && primaryAppRoute;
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
    <View style={{ flex: 1, flexDirection: mobile ? "column" : "row", backgroundColor: colors.bg }}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      {showSidebar ? <SidebarNav mobileOpen={mobileSidebarOpen} onMobileClose={() => setMobileSidebarOpen(false)} safeTop={insets.top} /> : null}
      <Animated.View style={{ flex: 1, minWidth: 0, paddingTop: mobile && Platform.OS === "android" ? Math.max(insets.top, 12) : 0, backgroundColor: colors.bg, opacity: screenMotion, transform: [{ translateX: screenMotion.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "fade",
            contentStyle: { backgroundColor: colors.bg },
          }}
        />
      </Animated.View>
      {showBottomNav ? <BottomNav safeBottom={insets.bottom} /> : null}
      <MessageNotification />
      <XPRewardSplash />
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

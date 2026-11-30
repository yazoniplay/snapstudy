import { Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import SidebarNav from "../components/SidebarNav";
import MessageNotification from "../components/MessageNotification";
import XPRewardSplash from "../components/XPRewardSplash";
import { ThemeProvider, useTheme } from "../lib/theme";
import { LanguageProvider } from "../lib/language";
import { supabase } from "../lib/supabase";

function AppStack() {
  const { mode, colors } = useTheme();
  const pathname = usePathname();
  const presenceRef = useRef<any>(null);
  const screenMotion = useRef(new Animated.Value(1)).current;
  const showSidebar = pathname !== "/auth" && pathname !== "/onboarding";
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
      {showSidebar ? <SidebarNav /> : null}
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

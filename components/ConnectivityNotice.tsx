import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LocalizedText as Text } from "./LocalizedText";
import { useLanguage } from "../lib/language";
import { useTheme } from "../lib/theme";
import { syncPendingStudyData } from "../lib/cloud-study-data";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || "https://thqxjxrtcvcrnqnnmjzi.supabase.co";
type ConnectionState = "online" | "slow" | "offline";

export default function ConnectivityNotice() {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const [status, setStatus] = useState<ConnectionState>("online");
  const inFlight = useRef(false);
  const mounted = useRef(true);

  const checkConnection = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(SUPABASE_URL + "/auth/v1/health", {
        method: "GET",
        signal: controller.signal,
      });
      if (!response.ok && response.status !== 401) throw new Error("Network check failed");
      if (mounted.current) setStatus(Date.now() - startedAt > 2500 ? "slow" : "online");
      void syncPendingStudyData().catch(error => console.warn("Pending offline study sync failed:", error));
    } catch {
      if (mounted.current) setStatus("offline");
    } finally {
      clearTimeout(timeout);
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void checkConnection();
    const interval = setInterval(() => { void checkConnection(); }, 20000);
    const appState = AppState.addEventListener("change", state => {
      if (state === "active") void checkConnection();
    });
    let onOnline: (() => void) | undefined;
    let onOffline: (() => void) | undefined;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      onOnline = () => { void checkConnection(); };
      onOffline = () => setStatus("offline");
      window.addEventListener("online", onOnline);
      window.addEventListener("offline", onOffline);
    }
    return () => {
      mounted.current = false;
      clearInterval(interval);
      appState.remove();
      if (typeof window !== "undefined") {
        if (onOnline) window.removeEventListener("online", onOnline);
        if (onOffline) window.removeEventListener("offline", onOffline);
      }
    };
  }, [checkConnection]);

  if (status === "online") return null;
  const offline = status === "offline";
  const title = offline
    ? language === "sv" ? "Du är offline" : language === "ar" ? "أنت غير متصل بالإنترنت" : "You're offline"
    : language === "sv" ? "Långsam anslutning" : language === "ar" ? "الاتصال بطيء" : "Slow connection";
  const message = offline
    ? language === "sv" ? "Du kan fortsätta med innehåll som redan har laddats. Onlinefunktioner väntar på anslutning." : language === "ar" ? "يمكنك متابعة المحتوى الذي تم تحميله. تحتاج الميزات المتصلة إلى الإنترنت." : "You can keep using content already loaded. Online features need a connection."
    : language === "sv" ? "Vissa saker kan ta längre tid. Behåll appen öppen medan ändringar synkas." : language === "ar" ? "قد تستغرق بعض العمليات وقتًا أطول. اترك التطبيق مفتوحًا حتى تتم المزامنة." : "Some actions may take longer. Keep the app open while changes sync.";
  return (
    <View accessibilityRole="alert" style={[styles.banner, { backgroundColor: c.surfaceAlt, borderColor: offline ? c.dangerBorder : c.border }]}>
      <Ionicons name={offline ? "cloud-offline-outline" : "cellular-outline"} size={18} color={offline ? c.danger : c.accent} />
      <View style={styles.copy}>
        <Text style={[styles.title, { color: c.text }]}>{title}</Text>
        <Text style={[styles.message, { color: c.muted }]}>{message}</Text>
      </View>
      <Pressable onPress={() => { void checkConnection(); }} accessibilityRole="button" accessibilityLabel={language === "sv" ? "Försök igen" : language === "ar" ? "إعادة المحاولة" : "Retry"} style={styles.retry}>
        <Ionicons name="refresh" size={17} color={c.accent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    width: "100%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  copy: { flex: 1, minWidth: 0 },
  title: { fontSize: 12, fontWeight: "900" },
  message: { fontSize: 11, lineHeight: 16, marginTop: 2 },
  retry: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 11 },
});

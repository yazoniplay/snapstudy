import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, SafeAreaView, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LocalizedText as Text } from "../../components/LocalizedText";
import { supabase } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

export default function EmailVerified() {
  const { colors: c } = useTheme();
  const { code, error: authError, error_description } = useLocalSearchParams<{ code?: string; error?: string; error_description?: string }>();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [detail, setDetail] = useState("");

  useEffect(() => {
    let active = true;
    async function confirm() {
      try {
        if (authError) throw new Error(String(error_description || authError).replace(/\+/g, " "));
        if (typeof code === "string" && code.length > 0) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }
        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user?.email_confirmed_at) {
          throw new Error("This confirmation link is invalid or has expired. Request a new email and try again.");
        }
        if (active) setStatus("success");
      } catch (e: any) {
        if (active) { setDetail(e?.message || "We couldn't verify this email address."); setStatus("error"); }
      }
    }
    void confirm();
    const subscription = Linking.addEventListener("url", ({ url }) => {
      const parsed = new URL(url);
      const incomingCode = parsed.searchParams.get("code");
      if (incomingCode) void supabase.auth.exchangeCodeForSession(incomingCode).then(({ error }) => {
        if (!error && active) setStatus("success");
        else if (error && active) { setDetail(error.message); setStatus("error"); }
      });
    });
    return () => { active = false; subscription.remove(); };
  }, [code, authError, error_description]);

  return <SafeAreaView style={[s.safe, { backgroundColor: c.bg }]}>
    <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={[s.icon, { backgroundColor: c.accentSoft }]}>
        {status === "loading" ? <ActivityIndicator color={c.accent} /> : <Ionicons name={status === "success" ? "checkmark-circle" : "alert-circle"} size={30} color={c.accent} />}
      </View>
      <Text style={[s.eyebrow, { color: c.muted }]}>SNAPSTUDY</Text>
      <Text style={[s.title, { color: c.text }]}>{status === "loading" ? "Verifying your email" : status === "success" ? "Email verified" : "Verification link unavailable"}</Text>
      <Text style={[s.body, { color: c.muted }]}>{status === "loading" ? "Just a moment while we securely confirm your address." : status === "success" ? "Your email address is confirmed. Your SnapStudy account is ready." : detail}</Text>
      {status !== "loading" ? <Pressable onPress={() => router.replace(status === "success" ? "/auth?mode=login" : "/auth")} style={[s.button, { backgroundColor: c.accent }]}><Text style={{ color: c.onAccent, fontSize: 13, fontWeight: "900" }}>{status === "success" ? "Continue to SnapStudy" : "Back to sign in"}</Text></Pressable> : null}
    </View>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe: { flex: 1, justifyContent: "center", padding: 22 },
  card: { width: "100%", maxWidth: 440, alignSelf: "center", borderWidth: 1, borderRadius: 24, padding: 26, alignItems: "center" },
  icon: { width: 58, height: 58, borderRadius: 19, alignItems: "center", justifyContent: "center", marginBottom: 22 },
  eyebrow: { fontSize: 10, fontWeight: "900", letterSpacing: 2.2 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: "900", textAlign: "center", marginTop: 10 },
  body: { fontSize: 13, lineHeight: 20, textAlign: "center", marginTop: 9, marginBottom: 22 },
  button: { minHeight: 48, borderRadius: 14, paddingHorizontal: 22, alignItems: "center", justifyContent: "center", width: "100%" }
});

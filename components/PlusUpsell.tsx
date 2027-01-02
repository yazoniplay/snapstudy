import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useLanguage } from "../lib/language";
import { type AppLanguage, tr } from "../lib/i18n/translate";
import { loadPlusEntitlement, loadPlusTrialStatus, PLUS_PLAN_PREVIEW } from "../lib/plus";
import { LocalizedText as Text } from "./LocalizedText";
import SpringPressable from "./SpringPressable";

/** What the screen is about, so the prompt names the benefit that fits it. */
export type UpsellContext = "credits" | "history" | "insights" | "exam";

type Offer = "trial" | "trialRunning" | "subscribe";


// The 48 hour preview unlocks features on this device but not extra AI credits,
// which are enforced by the server. The credits line must not promise them for free.
const copyFor = () => ({
  title: { trial: tr("Get more with Plus or Pro"), trialRunning: tr("Keep Pro after your preview"), subscribe: tr("Upgrade to Plus or Pro") },
  body: {
    credits: tr("60 or 150 AI credits a day instead of 5."),
    history: tr("Keep up to 200 study sessions instead of 50."),
    insights: tr("Smart Insights shows what to revise next."),
    exam: tr("Pro turns your exam date into a daily plan."),
  },
  from: (price: number) => tr("From {price} kr/month", { price }),
  tryFree: tr("Try Pro free for 2 days"),
});

/**
 * Upgrade prompt for people without a paid plan. It stays hidden until the
 * entitlement is known, so paying members never see it flash.
 */
export default function PlusUpsell({ context = "credits" }: { context?: UpsellContext }) {
  const { language } = useLanguage();
  const [offer, setOffer] = useState<Offer | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    void (async () => {
      try {
        const [entitlement, trial] = await Promise.all([loadPlusEntitlement(), loadPlusTrialStatus()]);
        if (!active) return;
        // Checkout refuses a second subscription, so paid members get no prompt.
        setOffer(entitlement.verified ? null : trial.active ? "trialRunning" : trial.used ? "subscribe" : "trial");
      } catch {
        if (active) setOffer(null);
      }
    })();
    return () => { active = false; };
  }, []));

  if (!offer) return null;
  const copy = copyFor();
  const action = offer === "trial" && context !== "credits" ? copy.tryFree : copy.from(PLUS_PLAN_PREVIEW.monthlyPriceSEK);

  return (
    <SpringPressable
      accessibilityRole="button"
      accessibilityLabel={`${copy.title[offer]}. ${copy.body[context]} ${action}`}
      onPress={() => router.push("/plus")}
      pressScale={0.98}
      style={s.card}
    >
      <View style={s.icon}><Ionicons name="diamond" size={18} color="#0B2A5B" /></View>
      <View style={s.text}>
        <Text style={s.title}>{copy.title[offer]}</Text>
        <Text style={s.body}>{copy.body[context]}</Text>
        <Text style={s.action}>{action}</Text>
      </View>
      <Ionicons name={language === "ar" ? "chevron-back" : "chevron-forward"} size={18} color="#9FE3FF" />
    </SpringPressable>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, marginVertical: 8, borderRadius: 16, backgroundColor: "#0B2A5B" },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: "#9FE3FF" },
  text: { flex: 1, gap: 3 },
  title: { color: "#FFFFFF", fontSize: 14, fontWeight: "800" },
  body: { color: "#C7E2FF", fontSize: 12, lineHeight: 17 },
  action: { color: "#9FE3FF", fontSize: 12, fontWeight: "800" },
});

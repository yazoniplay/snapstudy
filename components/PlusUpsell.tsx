import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useLanguage, type AppLanguage } from "../lib/language";
import { loadPlusEntitlement, loadPlusTrialStatus, PLUS_PLAN_PREVIEW } from "../lib/plus";
import { LocalizedText as Text } from "./LocalizedText";
import SpringPressable from "./SpringPressable";

/** What the screen is about, so the prompt names the benefit that fits it. */
export type UpsellContext = "credits" | "history" | "insights" | "exam";

type Offer = "trial" | "trialRunning" | "subscribe";

type Copy = {
  title: Record<Offer, string>;
  body: Record<UpsellContext, string>;
  from: (price: number) => string;
  tryFree: string;
};

// The 48 hour preview unlocks features on this device but not extra AI credits,
// which are enforced by the server. The credits line must not promise them for free.
const COPY: Partial<Record<AppLanguage, Copy>> & { en: Copy } = {
  en: {
    title: { trial: "Get more with Plus or Pro", trialRunning: "Keep Pro after your preview", subscribe: "Upgrade to Plus or Pro" },
    body: {
      credits: "60 or 150 AI credits a day instead of 5.",
      history: "Keep up to 200 study sessions instead of 50.",
      insights: "Smart Insights shows what to revise next.",
      exam: "Pro turns your exam date into a daily plan.",
    },
    from: price => `From ${price} kr/month`,
    tryFree: "Try Pro free for 2 days",
  },
  sv: {
    title: { trial: "Få mer med Plus eller Pro", trialRunning: "Behåll Pro efter testperioden", subscribe: "Uppgradera till Plus eller Pro" },
    body: {
      credits: "60 eller 150 AI-krediter per dag i stället för 5.",
      history: "Spara upp till 200 studiepass i stället för 50.",
      insights: "Smarta insikter visar vad du ska repetera.",
      exam: "Pro gör ditt provdatum till en daglig plan.",
    },
    from: price => `Från ${price} kr/månad`,
    tryFree: "Testa Pro gratis i 2 dagar",
  },
  ar: {
    title: { trial: "احصل على المزيد مع Plus أو Pro", trialRunning: "احتفظ بـ Pro بعد الفترة التجريبية", subscribe: "الترقية إلى Plus أو Pro" },
    body: {
      credits: "60 أو 150 رصيد ذكاء اصطناعي يوميًا بدلًا من 5.",
      history: "احتفظ بما يصل إلى 200 جلسة دراسة بدلًا من 50.",
      insights: "توضح لك التحليلات الذكية ما تراجعه تاليًا.",
      exam: "يحوّل Pro موعد امتحانك إلى خطة يومية.",
    },
    from: price => `ابتداءً من ${price} كرونة شهريًا`,
    tryFree: "جرّب Pro مجانًا لمدة يومين",
  },
  tr: {
    title: { trial: "Plus veya Pro ile daha fazlası", trialRunning: "Denemeden sonra Pro'da kal", subscribe: "Plus veya Pro'ya yükselt" },
    body: {
      credits: "Günde 5 yerine 60 veya 150 yapay zekâ kredisi.",
      history: "50 yerine 200 çalışma oturumuna kadar sakla.",
      insights: "Akıllı analiz sırada neyi tekrar edeceğini gösterir.",
      exam: "Pro sınav tarihini günlük plana dönüştürür.",
    },
    from: price => `Aylık ${price} kr'dan başlar`,
    tryFree: "Pro'yu 2 gün ücretsiz dene",
  },
};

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
  const copy = COPY[language] ?? COPY.en;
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

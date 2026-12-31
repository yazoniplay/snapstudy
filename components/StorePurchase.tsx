import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { LocalizedText as Text } from "./LocalizedText";
import { buyPlan, manageSubscription, restorePurchases, subscribeStoreResults } from "../lib/billing";
import type { StorePlan } from "../lib/billing.types";
import { useLanguage } from "../lib/language";
import type { PlusEntitlement } from "../lib/plus";
import { useTheme } from "../lib/theme";

const COPY = {
  en: { subscribe: "Subscribe to", switch: "Switch to", month: "month", current: "This is your current plan.", web: "You already subscribe through the SnapStudy website. Manage it there so you aren't charged twice.", restore: "Restore purchases", manage: "Manage in Google Play", renews: "Renews monthly until you cancel in Google Play.", done: "Payment confirmed. Your plan is active.", pending: "Google Play is still processing your payment. Your plan unlocks when it completes.", cancelled: "Purchase cancelled. You haven't been charged.", none: "No active Google Play subscription was found for this SnapStudy account.", unavailable: "Couldn't load plans from Google Play.", retry: "Try again" },
  sv: { subscribe: "Prenumerera på", switch: "Byt till", month: "månad", current: "Det här är din nuvarande plan.", web: "Du prenumererar redan via SnapStudys webbplats. Hantera det där så att du inte betalar två gånger.", restore: "Återställ köp", manage: "Hantera i Google Play", renews: "Förnyas varje månad tills du säger upp i Google Play.", done: "Betalningen är bekräftad. Din plan är aktiv.", pending: "Google Play behandlar fortfarande betalningen. Planen låses upp när den är klar.", cancelled: "Köpet avbröts. Du har inte debiterats.", none: "Ingen aktiv Google Play-prenumeration hittades för det här SnapStudy-kontot.", unavailable: "Kunde inte hämta planer från Google Play.", retry: "Försök igen" },
  ar: { subscribe: "اشترك في", switch: "التبديل إلى", month: "شهر", current: "هذه هي خطتك الحالية.", web: "أنت مشترك بالفعل عبر موقع SnapStudy. أدر اشتراكك هناك حتى لا تدفع مرتين.", restore: "استعادة المشتريات", manage: "الإدارة في Google Play", renews: "يتجدد شهرياً حتى تلغيه من Google Play.", done: "تم تأكيد الدفع. خطتك مفعّلة.", pending: "لا يزال Google Play يعالج الدفع. تُفتح خطتك عند اكتماله.", cancelled: "تم إلغاء الشراء. لم يتم خصم أي مبلغ.", none: "لا يوجد اشتراك نشط في Google Play لحساب SnapStudy هذا.", unavailable: "تعذر تحميل الخطط من Google Play.", retry: "حاول مرة أخرى" },
  tr: { subscribe: "Abone ol:", switch: "Geçiş yap:", month: "ay", current: "Bu, mevcut planın.", web: "SnapStudy web sitesinden zaten abonesin. İki kez ödememek için oradan yönet.", restore: "Satın alımları geri yükle", manage: "Google Play'de yönet", renews: "Google Play'den iptal edene kadar her ay yenilenir.", done: "Ödeme onaylandı. Planın etkin.", pending: "Google Play ödemeni hâlâ işliyor. Tamamlanınca planın açılacak.", cancelled: "Satın alma iptal edildi. Ücret alınmadı.", none: "Bu SnapStudy hesabı için etkin bir Google Play aboneliği bulunamadı.", unavailable: "Planlar Google Play'den yüklenemedi.", retry: "Tekrar dene" },
};

type Props = {
  plan: StorePlan;
  price?: string;
  entitlement: PlusEntitlement;
  /** False until we know what the student already pays for. */
  ready: boolean;
  storeFailed: boolean;
  onRetry: () => void;
  onChanged: () => void;
};

export default function StorePurchase({ plan, price, entitlement, ready, storeFailed, onRetry, onChanged }: Props) {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const text = COPY[language as keyof typeof COPY] ?? COPY.en;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => subscribeStoreResults(result => {
    setBusy(false);
    if (result.kind === "success") { setMessage(text.done); onChanged(); }
    else if (result.kind === "pending") setMessage(text.pending);
    else if (result.kind === "cancelled") setMessage(text.cancelled);
    else setMessage(result.message);
  }), [text, onChanged]);

  const paid = entitlement.verified && entitlement.active;
  const onPlay = paid && entitlement.source === "play_store";
  const elsewhere = paid && !onPlay;
  const current = onPlay && entitlement.plan === plan;
  const disabled = busy || !ready || !price;
  const name = plan === "pro" ? "Pro" : "Plus";

  async function buy() {
    setMessage("");
    setBusy(true);
    await buyPlan(plan);
  }

  async function restore() {
    setMessage("");
    setBusy(true);
    try {
      if (await restorePurchases()) { setMessage(text.done); onChanged(); }
      else setMessage(text.none);
    } catch {
      setMessage(text.unavailable);
    } finally {
      setBusy(false);
    }
  }

  return <View style={styles.wrap}>
    {elsewhere || current ? <View style={[styles.notice, { borderColor: c.border }]}>
      <Text style={[styles.noticeText, { color: c.text }]}>{elsewhere ? text.web : text.current}</Text>
    </View> : <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={buy} style={[styles.primary, { backgroundColor: c.accent }, disabled && styles.dimmed]}>
      {busy || (!price && !storeFailed) ? <ActivityIndicator color={c.onAccent} /> : <Text style={[styles.primaryText, { color: c.onAccent }]}>
        {`${onPlay ? text.switch : text.subscribe} ${name}${price ? ` · ${price}/${text.month}` : ""}`}
      </Text>}
    </Pressable>}
    {storeFailed ? <Pressable accessibilityRole="button" onPress={onRetry} style={styles.link}>
      <Text style={[styles.message, { color: c.muted }]}>{text.unavailable} <Text style={{ color: c.accent, fontWeight: "800" }}>{text.retry}</Text></Text>
    </Pressable> : null}
    {message ? <Text accessibilityRole="alert" style={[styles.message, { color: c.text }]}>{message}</Text> : null}
    {onPlay ? <Pressable accessibilityRole="button" onPress={() => { void manageSubscription(entitlement.plan === "pro" ? "pro" : "plus"); }} style={styles.link}>
      <Text style={[styles.linkText, { color: c.accent }]}>{text.manage}</Text>
    </Pressable> : null}
    <Pressable accessibilityRole="button" disabled={busy} onPress={restore} style={styles.link}>
      <Text style={[styles.linkText, { color: c.accent }]}>{text.restore}</Text>
    </Pressable>
    <Text style={[styles.small, { color: c.subtle }]}>{text.renews}</Text>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  primary: { minHeight: 50, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingHorizontal: 14 },
  primaryText: { fontSize: 14, fontWeight: "900", textAlign: "center" },
  dimmed: { opacity: 0.65 },
  notice: { padding: 14, borderRadius: 14, borderWidth: 1 },
  noticeText: { fontSize: 13, fontWeight: "700", lineHeight: 19, textAlign: "center" },
  message: { fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 6 },
  link: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  linkText: { fontSize: 13, fontWeight: "800" },
  small: { fontSize: 10, lineHeight: 15, textAlign: "center" },
});

import { useCallback, useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import type { AppLanguage } from "./language";
import { syncPushToken } from "./push";
import { supabase } from "./supabase";
import { getStreak, loadGamification, localDate, subscribeXPRewards, type GamificationState } from "./gamification";

export const REMINDER_STORAGE_KEY = "settings:streak-reminders:v1";
export const REMINDER_HOUR = 19;
const PREFIX = "streak-reminder-";
const CHANNEL = "streak";
const DAYS_AHEAD = 7;

export type Reminder = { id: string; date: Date; title: string; body: string };

/** Notifications only exist in the installed app. The web build has none. */
export const remindersSupported = () => Platform.OS === "ios" || Platform.OS === "android";

const COPY = {
  en: {
    atRisk: (n: number) => [`Keep your ${n}-day streak`, "One flashcard or quiz before midnight keeps it going."],
    start: ["Time to study", "A few minutes today starts a new streak."],
  },
  sv: {
    atRisk: (n: number) => [`Behåll din streak på ${n} ${n === 1 ? "dag" : "dagar"}`, "Ett kort eller quiz före midnatt räcker."],
    start: ["Dags att plugga", "Några minuter idag startar en ny streak."],
  },
  ar: {
    atRisk: (n: number) => [`حافظ على سلسلتك (${n})`, "بطاقة أو اختبار واحد قبل منتصف الليل يكفي."],
    start: ["حان وقت الدراسة", "بضع دقائق اليوم تبدأ سلسلة جديدة."],
  },
  tr: {
    atRisk: (n: number) => [`${n} günlük serini koru`, "Gece yarısından önce bir kart ya da quiz yeter."],
    start: ["Ders zamanı", "Bugün birkaç dakika yeni bir seri başlatır."],
  },
} as const;

/**
 * One reminder per evening for the next week. Today's is skipped once the student has studied.
 * Only the first upcoming evening names the streak; later ones cannot know whether it survived.
 */
export function planReminders(state: GamificationState, now = new Date(), language: AppLanguage = "en"): Reminder[] {
  const streak = getStreak(state);
  const copy = language in COPY ? COPY[language as keyof typeof COPY] : COPY.en;
  const reminders: Reminder[] = [];
  for (let offset = 0; offset < DAYS_AHEAD; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, REMINDER_HOUR, 0, 0, 0);
    if (date <= now || (offset === 0 && streak.activeToday)) continue;
    const [title, body] = reminders.length === 0 && streak.current > 0 ? copy.atRisk(streak.current) : copy.start;
    reminders.push({ id: PREFIX + localDate(date), date, title, body });
  }
  return reminders;
}

async function cancelOurs() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(scheduled.filter(item => item.identifier.startsWith(PREFIX)).map(item => Notifications.cancelScheduledNotificationAsync(item.identifier)));
}

export async function areRemindersOn() {
  return (await AsyncStorage.getItem(REMINDER_STORAGE_KEY).catch(() => null)) === "on";
}

let queue: Promise<void> = Promise.resolve();

/** Bring the scheduled reminders in line with what the student has done. Safe to call often. */
export function syncReminders(language: AppLanguage = "en") {
  if (!remindersSupported()) return queue;
  // Runs one at a time, so two quick calls cannot schedule duplicates.
  queue = queue.then(async () => {
    await cancelOurs();
    const on = (await areRemindersOn()) && (await Notifications.getPermissionsAsync()).granted;
    // Not awaited: a slow network must not hold up the on-phone schedule.
    void syncPushToken(on, language);
    if (!on) return;
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL, { name: "Streak reminders", importance: Notifications.AndroidImportance.DEFAULT });
    }
    for (const reminder of planReminders(await loadGamification(), new Date(), language)) {
      await Notifications.scheduleNotificationAsync({
        identifier: reminder.id,
        content: { title: reminder.title, body: reminder.body },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.date, channelId: CHANNEL },
      });
    }
  }).catch(error => console.warn("Could not schedule streak reminders", error));
  return queue;
}

const listeners = new Set<(value: boolean) => void>();

/** Returns false when the phone refused permission, so the screen can say so. */
export async function setRemindersOn(value: boolean, language: AppLanguage = "en") {
  if (value) {
    if (!remindersSupported()) return false;
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return false;
  }
  await AsyncStorage.setItem(REMINDER_STORAGE_KEY, value ? "on" : "off");
  listeners.forEach(listener => listener(value));
  await syncReminders(language);
  return true;
}

export function useReminders(language: AppLanguage) {
  const [on, setOn] = useState(false);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    let active = true;
    areRemindersOn().then(value => { if (active) setOn(value); });
    listeners.add(setOn);
    return () => { active = false; listeners.delete(setOn); };
  }, []);
  const change = useCallback(async (value: boolean) => {
    const ok = await setRemindersOn(value, language).catch(() => false);
    setBlocked(!ok);
  }, [language]);
  return { on, blocked, change, supported: remindersSupported() };
}

/** Keeps reminders current: on launch, when the app comes back, and after earning XP. */
export function useReminderSync(language: AppLanguage) {
  useEffect(() => {
    void syncReminders(language);
    const app = AppState.addEventListener("change", status => { if (status === "active") void syncReminders(language); });
    const unsubscribe = subscribeXPRewards(() => { void syncReminders(language); });
    // Registering needs a session. Deferred, because Supabase calls inside this callback deadlock.
    const { data: auth } = supabase.auth.onAuthStateChange(event => {
      if (event === "SIGNED_IN") setTimeout(() => { void syncReminders(language); }, 0);
    });
    return () => { app.remove(); unsubscribe(); auth.subscription.unsubscribe(); };
  }, [language]);
}

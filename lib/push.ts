import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { supabase } from "./supabase";
import { localDate } from "./gamification";
import type { AppLanguage } from "./language";

const TOKEN_KEY = "push:token:v1";

/** Set by `eas init`. Without it Expo cannot issue a push token, and only on-phone reminders run. */
export function pushProjectId(): string | null {
  return Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? null;
}

let registered = "";

/** Tell the server this phone is still in use, or remove it when reminders are off. */
export async function syncPushToken(on: boolean, language: AppLanguage) {
  try {
    if (!on) return await forgetPushToken();
    const projectId = pushProjectId();
    if (!projectId) return;
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return;
    // Once a day is enough, and this runs after every XP reward.
    const stamp = `${userId}|${language}|${localDate()}`;
    if (stamp === registered) return;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    const { error } = await supabase.rpc("register_push_token", {
      p_token: token,
      p_language: language,
      p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    });
    if (error) throw error;
    await AsyncStorage.setItem(TOKEN_KEY, token);
    registered = stamp;
  } catch (error) {
    console.warn("Could not register for push reminders", error);
  }
}

/** Call before signing out, so the next person on this phone does not get your reminders. */
export async function forgetPushToken() {
  try {
    registered = "";
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (!token) return;
    const { error } = await supabase.rpc("remove_push_token", { p_token: token });
    if (!error) await AsyncStorage.removeItem(TOKEN_KEY);
  } catch (error) {
    console.warn("Could not remove the push token", error);
  }
}

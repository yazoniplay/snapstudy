import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

/**
 * Per-account JSON sync for study progress.
 * Cloud data wins when present; on first use, existing device data is migrated up.
 * Local writes happen first so studying remains responsive and works offline.
 */
export async function loadStudyData<T>(key: string, fallback: T): Promise<T> {
  const localKey = "snapstudy:" + key;
  let localValue: T | null = null;
  try {
    const raw = await AsyncStorage.getItem(localKey);
    if (raw !== null) localValue = JSON.parse(raw) as T;
  } catch (error) {
    console.warn("Could not read local study data:", key, error);
  }

  try {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) return localValue ?? fallback;

    const { data, error } = await supabase
      .from("user_study_data")
      .select("data_value")
      .eq("user_id", authData.user.id)
      .eq("data_key", key)
      .maybeSingle();

    if (error) throw error;
    if (data) {
      const cloudValue = data.data_value as T;
      await AsyncStorage.setItem(localKey, JSON.stringify(cloudValue));
      return cloudValue;
    }

    // No cloud copy yet: preserve and migrate the existing device data.
    if (localValue !== null) {
      const { error: saveError } = await supabase.from("user_study_data").upsert({
        user_id: authData.user.id,
        data_key: key,
        data_value: localValue,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,data_key" });
      if (saveError) throw saveError;
      if (key === "sessions" && Array.isArray(localValue)) {
        for (const session of localValue as Array<{id?: string}>) {
          if (!session?.id) continue;
          try {
            const rawSession = await AsyncStorage.getItem("snapstudy:session:" + session.id);
            if (rawSession === null) continue;
            const result = JSON.parse(rawSession);
            const rawLanguage = await AsyncStorage.getItem("snapstudy:session-language:" + session.id);
            const { error: sessionError } = await supabase.from("user_study_data").upsert({
              user_id: authData.user.id,
              data_key: "session:" + session.id,
              data_value: {...result, _language: rawLanguage || "en"},
              updated_at: new Date().toISOString(),
            }, { onConflict: "user_id,data_key" });
            if (sessionError) console.warn("Could not migrate a saved session:", sessionError.message);
          } catch (migrationError) {
            console.warn("Could not migrate a saved session:", migrationError);
          }
        }
      }
      return localValue;
    }
    return fallback;
  } catch (error) {
    console.warn("Cloud study data load failed; using local cache:", key, error);
    return localValue ?? fallback;
  }
}

export async function saveStudyData<T>(key: string, value: T): Promise<void> {
  const localKey = "snapstudy:" + key;
  await AsyncStorage.setItem(localKey, JSON.stringify(value));

  try {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!authData.user) return;

    const { error } = await supabase.from("user_study_data").upsert({
      user_id: authData.user.id,
      data_key: key,
      data_value: value,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id,data_key" });
    if (error) throw error;
  } catch (error) {
    // Keep the local copy and let the next load retry; never block a study session.
    console.warn("Cloud study data save failed; retained local copy:", key, error);
  }
}


/** Remove a saved study session and its per-session cloud/device payload. */
export async function deleteStudySession(sessionId: string): Promise<void> {
  const localKeys = [
    "snapstudy:session:" + sessionId,
    "snapstudy:session-language:" + sessionId,
  ];
  for (const key of localKeys) {
    try { await AsyncStorage.removeItem(key); } catch (error) {
      console.warn("Could not remove local study session data:", error);
    }
  }
  await AsyncStorage.removeItem("snapstudy:session:" + sessionId).catch(() => {});
  try {
    const { data: authData } = await supabase.auth.getUser();
    if (authData.user) {
      const { error } = await supabase.from("user_study_data")
        .delete().eq("user_id", authData.user.id).eq("data_key", "session:" + sessionId);
      if (error) throw error;
      const { error: languageError } = await supabase.from("user_study_data")
        .delete().eq("user_id", authData.user.id).eq("data_key", "session-language:" + sessionId);
      if (languageError) throw languageError;
      // Legacy sessions use millisecond timestamps as IDs (for example
      // "1791539392108"). The study_sessions.id column is UUID, so only
      // query that table for IDs that are actually UUIDs.
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId);
      if (isUuid) {
        const { error: rowError } = await supabase.from("study_sessions")
          .delete().eq("id", sessionId).eq("user_id", authData.user.id);
        if (rowError) throw rowError;
      }
    }
  } catch (error) {
    console.warn("Cloud study session deletion failed:", error);
    throw error;
  }
}

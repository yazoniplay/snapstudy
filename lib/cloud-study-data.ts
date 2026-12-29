import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

/**
 * Per-account JSON sync for study progress.
 * Cloud data wins when present; on first use, existing device data is migrated up.
 * Local writes happen first so studying remains responsive and works offline.
 */
const PENDING_SYNC_PREFIX = "snapstudy:pending-cloud-sync:";

type PendingStudySync = { userId: string; updatedAt: string };

function pendingSyncKey(key: string) {
  return PENDING_SYNC_PREFIX + key;
}

function ownerKey(key: string) {
  return "snapstudy:owner:" + key;
}

function isNewerTimestamp(candidate?: string | null, reference?: string | null) {
  if (!candidate || !reference) return false;
  const candidateTime = Date.parse(candidate);
  const referenceTime = Date.parse(reference);
  return Number.isFinite(candidateTime) && Number.isFinite(referenceTime) && candidateTime > referenceTime;
}

async function migrateSavedSessionPayloads(userId: string, localValue: unknown) {
  if (!Array.isArray(localValue)) return;
  for (const session of localValue as { id?: string }[]) {
    if (!session?.id) continue;
    try {
      const rawSession = await AsyncStorage.getItem("snapstudy:session:" + session.id);
      if (rawSession === null) continue;
      const result = JSON.parse(rawSession);
      const rawLanguage = await AsyncStorage.getItem("snapstudy:session-language:" + session.id);
      const { error } = await supabase.from("user_study_data").upsert({
        user_id: userId,
        data_key: "session:" + session.id,
        data_value: { ...result, _language: rawLanguage || "en" },
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,data_key" });
      if (error) console.warn("Could not migrate a saved session:", error.message);
    } catch (error) {
      console.warn("Could not migrate a saved session:", error);
    }
  }
}

/**
 * Per-account JSON sync for study progress.
 * Local writes are durable first. Pending offline writes are replayed before
 * an older cloud snapshot is allowed to replace the device cache.
 */
export async function loadStudyData<T>(key: string, fallback: T): Promise<T> {
  const localKey = "snapstudy:" + key;
  const pendingKey = pendingSyncKey(key);
  const dataOwnerKey = ownerKey(key);
  let localValue: T | null = null;
  let pending: PendingStudySync | null = null;
  let localOwner: string | null = null;

  try {
    const [raw, rawPending, savedOwner] = await Promise.all([
      AsyncStorage.getItem(localKey),
      AsyncStorage.getItem(pendingKey),
      AsyncStorage.getItem(dataOwnerKey),
    ]);
    if (raw !== null) localValue = JSON.parse(raw) as T;
    localOwner = savedOwner;
    if (rawPending) {
      const parsed = JSON.parse(rawPending);
      if (parsed && typeof parsed.userId === "string" && typeof parsed.updatedAt === "string") {
        pending = parsed as PendingStudySync;
      } else {
        await AsyncStorage.removeItem(pendingKey);
      }
    }
  } catch (error) {
    console.warn("Could not read local study data:", key, error);
  }

  try {
    // getSession reads the locally stored session and still works in airplane mode.
    // The fallback keeps older test adapters and custom auth clients compatible.
    let sessionUserId: string | null = null;
    if (typeof supabase.auth.getSession === "function") {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      sessionUserId = sessionData.session?.user?.id ?? null;
      if (!sessionUserId) return localValue ?? fallback;
    }

    // Never migrate one account's local cache or pending writes into another account.
    if ((localOwner && localOwner !== sessionUserId) || (pending && pending.userId !== sessionUserId)) {
      await AsyncStorage.removeItem(localKey).catch(() => {});
      await AsyncStorage.removeItem(pendingKey).catch(() => {});
      await AsyncStorage.removeItem(dataOwnerKey).catch(() => {});
      localValue = null;
      pending = null;
      localOwner = null;
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user || authData.user.id !== sessionUserId) {
      return localValue ?? fallback;
    }
    const userId = authData.user.id;
    if (sessionUserId && sessionUserId !== userId) return localValue ?? fallback;

    const { data, error } = await supabase
      .from("user_study_data")
      .select("data_value,updated_at")
      .eq("user_id", userId)
      .eq("data_key", key)
      .maybeSingle();

    if (error) throw error;

    if (pending && localValue !== null) {
      if (data && isNewerTimestamp(data.updated_at, pending.updatedAt)) {
        const cloudValue = data.data_value as T;
        await AsyncStorage.setItem(localKey, JSON.stringify(cloudValue));
        await AsyncStorage.setItem(dataOwnerKey, userId);
        await AsyncStorage.removeItem(pendingKey);
        return cloudValue;
      }

      const { error: syncError } = await supabase.from("user_study_data").upsert({
        user_id: userId,
        data_key: key,
        data_value: localValue,
        updated_at: pending.updatedAt,
      }, { onConflict: "user_id,data_key" });
      if (syncError) throw syncError;
      await AsyncStorage.setItem(dataOwnerKey, userId);
      await AsyncStorage.removeItem(pendingKey);
      if (key === "sessions") await migrateSavedSessionPayloads(userId, localValue);
      return localValue;
    }

    if (data) {
      const cloudValue = data.data_value as T;
      await AsyncStorage.setItem(localKey, JSON.stringify(cloudValue));
      await AsyncStorage.setItem(dataOwnerKey, userId);
      await AsyncStorage.removeItem(pendingKey).catch(() => {});
      return cloudValue;
    }

    // No cloud copy yet: preserve and migrate the existing device data.
    if (localValue !== null) {
      const updatedAt = new Date().toISOString();
      const { error: saveError } = await supabase.from("user_study_data").upsert({
        user_id: userId,
        data_key: key,
        data_value: localValue,
        updated_at: updatedAt,
      }, { onConflict: "user_id,data_key" });
      if (saveError) throw saveError;
      await AsyncStorage.setItem(dataOwnerKey, userId);
      await AsyncStorage.removeItem(pendingKey).catch(() => {});
      if (key === "sessions") await migrateSavedSessionPayloads(userId, localValue);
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
  const pendingKey = pendingSyncKey(key);
  const dataOwnerKey = ownerKey(key);
  const updatedAt = new Date().toISOString();

  await AsyncStorage.setItem(localKey, JSON.stringify(value));

  try {
    // The local session ID is available even when the network is unavailable.
    let userId: string | null = null;
    if (typeof supabase.auth.getSession === "function") {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      userId = sessionData.session?.user?.id ?? null;
    }

    if (!userId) {
      // Compatibility fallback for auth clients without a cached-session API.
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      userId = authData.user?.id ?? null;
    }
    if (!userId) return;

    await AsyncStorage.setItem(dataOwnerKey, userId);
    await AsyncStorage.setItem(pendingKey, JSON.stringify({ userId, updatedAt } satisfies PendingStudySync));

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!authData.user || authData.user.id !== userId) throw new Error("The signed-in account changed during sync.");

    const { error } = await supabase.from("user_study_data").upsert({
      user_id: userId,
      data_key: key,
      data_value: value,
      updated_at: updatedAt,
    }, { onConflict: "user_id,data_key" });
    if (error) throw error;

    await AsyncStorage.removeItem(pendingKey);
  } catch (error) {
    // Keep the local copy and pending marker; ConnectivityNotice retries on reconnect.
    console.warn("Cloud study data save failed; queued local copy:", key, error);
  }
}

/** Replay account-owned local writes after a network connection returns. */
export async function syncPendingStudyData(): Promise<number> {
  const keys = await AsyncStorage.getAllKeys();
  const pendingKeys = keys.filter(key => key.startsWith(PENDING_SYNC_PREFIX));
  if (!pendingKeys.length) return 0;

  if (typeof supabase.auth.getSession !== "function") return 0;
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const sessionUserId = sessionData.session?.user?.id;
  if (!sessionUserId) return 0;

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!authData.user || authData.user.id !== sessionUserId) return 0;

  let synced = 0;
  for (const pendingKey of pendingKeys) {
    const key = pendingKey.slice(PENDING_SYNC_PREFIX.length);
    const localKey = "snapstudy:" + key;
    const dataOwnerKey = ownerKey(key);

    try {
      const rawPending = await AsyncStorage.getItem(pendingKey);
      if (!rawPending) continue;
      const pending = JSON.parse(rawPending) as PendingStudySync;
      const savedOwner = await AsyncStorage.getItem(dataOwnerKey);
      if (pending.userId !== sessionUserId || (savedOwner && savedOwner !== sessionUserId)) {
        await AsyncStorage.removeItem(pendingKey);
        continue;
      }

      const rawLocal = await AsyncStorage.getItem(localKey);
      if (rawLocal === null) {
        await AsyncStorage.removeItem(pendingKey);
        continue;
      }
      const localValue = JSON.parse(rawLocal);

      const { data: cloudData, error: cloudError } = await supabase.from("user_study_data")
        .select("data_value,updated_at")
        .eq("user_id", sessionUserId)
        .eq("data_key", key)
        .maybeSingle();
      if (cloudError) throw cloudError;

      if (cloudData && isNewerTimestamp(cloudData.updated_at, pending.updatedAt)) {
        await AsyncStorage.setItem(localKey, JSON.stringify(cloudData.data_value));
      } else {
        const { error: saveError } = await supabase.from("user_study_data").upsert({
          user_id: sessionUserId,
          data_key: key,
          data_value: localValue,
          updated_at: pending.updatedAt,
        }, { onConflict: "user_id,data_key" });
        if (saveError) throw saveError;
      }

      await AsyncStorage.setItem(dataOwnerKey, sessionUserId);
      await AsyncStorage.removeItem(pendingKey);
      synced += 1;
    } catch (error) {
      console.warn("Pending study data sync failed:", key, error);
    }
  }
  return synced;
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

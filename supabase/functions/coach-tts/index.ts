import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const CARTESIA_VERSION = "2026-08-14";
const CARTESIA_MODEL = "sonic-3.6";
const COACH_CONSENT_VERSION = "2026-12-01-v2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const env = (key: string) => Deno.env.get(key)?.trim() || "";

function toBase64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function listVoices(apiKey: string, gender: "feminine" | "masculine") {
  const params = new URLSearchParams({ limit: "100", language: "en", gender });
  const response = await fetch("https://api.cartesia.ai/voices?" + params, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Cartesia-Version": CARTESIA_VERSION,
    },
  });
  const raw = await response.text();
  if (!response.ok) {
    console.error("Cartesia voice catalogue failed", response.status, raw.slice(0, 300));
    throw new Error(`Cartesia voice catalogue returned ${response.status}: ${raw.slice(0, 300)}`);
  }
  let result: any;
  try {
    result = JSON.parse(raw);
  } catch {
    throw new Error("Cartesia returned an unreadable voice catalogue response.");
  }
  return (Array.isArray(result?.data) ? result.data : [])
    .filter((voice: any) => voice?.id)
    .slice(0, 2)
    .map((voice: any) => ({
      id: voice.id,
      name: voice.name || "Cartesia voice",
      style: voice.tagline || voice.description?.slice(0, 58) || "Natural voice",
      gender: voice.gender,
      language: voice.language || "en",
    }));
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  try {
    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    const url = env("SUPABASE_URL");
    const anon = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY");
    const cartesiaKey = env("CARTESIA_API_KEY");

    if (!token || !url || !anon) {
      return json({ error: "Sign in to use the AI Study Coach." }, 401);
    }
    if (!cartesiaKey) {
      return json({ error: "Voice service is not configured. Add CARTESIA_API_KEY to Supabase Edge Function secrets." }, 503);
    }

    const client = createClient(url, anon, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: auth, error: authError } = await client.auth.getUser(token);
    if (authError || !auth.user) {
      return json({ error: "Your session is invalid. Sign in again." }, 401);
    }

    const body = await req.json();
    // Podcast narration is available on the free plan; the Study Tutor remains Plus-only.
    const isPodcast = body?.action === "podcast" || body?.action === "list-voices";
    if (!isPodcast) {
      const { data: usage, error: usageError } = await client.rpc("get_ai_usage");
      if (usageError) {
        console.error("coach-tts plan check failed", usageError.message);
        return json({ error: "Could not verify your SnapStudy plan. Please retry." }, 503);
      }
      if (usage?.plan !== "plus") {
        return json({ error: "AI Study Coach requires SnapStudy Plus.", code: "PLUS_REQUIRED" }, 403);
      }
    }

    const { data: consent, error: consentError } = await client.rpc("get_ai_coach_consent");
    if (consentError) {
      console.error("coach-tts consent check failed", consentError.message);
      return json({ error: "Could not verify AI Study Coach privacy consent. Please reopen the Coach and retry." }, 503);
    }
    if (consent?.accepted !== true || consent?.version !== COACH_CONSENT_VERSION) {
      return json({ error: "Accept the current AI Study Coach privacy notice before using voice features.", code: "CONSENT_REQUIRED" }, 403);
    }

    if (body?.action === "list-voices") {
      const [feminine, masculine] = await Promise.all([
        listVoices(cartesiaKey, "feminine"),
        listVoices(cartesiaKey, "masculine"),
      ]);
      const voices = [...feminine, ...masculine];
      if (voices.length === 0) {
        return json({ error: "Cartesia did not return any usable voices. Check the Cartesia API key and voice catalogue access." }, 502);
      }
      return json({ voices });
    }

    const transcript = typeof body?.text === "string" ? body.text.trim() : "";
    const language = ["en", "sv", "ar"].includes(body?.language) ? body.language : "en";
    if (!transcript || transcript.length > 1800) {
      return json({ error: "Text must contain between 1 and 1800 characters." }, 400);
    }

    const voiceId = typeof body?.voiceId === "string" ? body.voiceId.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(voiceId)) {
      return json({ error: "The selected Cartesia voice ID is invalid. Choose a voice again." }, 400);
    }

    const response = await fetch("https://api.cartesia.ai/tts/bytes", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cartesiaKey}`,
        "Cartesia-Version": CARTESIA_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model_id: CARTESIA_MODEL,
        transcript,
        voice: { mode: "id", id: voiceId },
        output_format: { container: "mp3", sample_rate: 44100 },
        language,
      }),
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 400);
      console.error("Cartesia TTS request failed", response.status, detail);
      return json({
        error: `Cartesia returned ${response.status}: ${detail}`,
        code: "CARTESIA_UPSTREAM_ERROR",
      }, 502);
    }

    return json({
      audioBase64: toBase64(new Uint8Array(await response.arrayBuffer())),
      contentType: "audio/mpeg",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Voice request failed.";
    console.error("coach-tts failed", message);
    return json({ error: message }, 500);
  }
});

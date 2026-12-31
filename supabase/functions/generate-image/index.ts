import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const env = (key: string) => Deno.env.get(key)?.trim() || "";
const BUCKET = "ai-generated";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

async function timedFetch(url: string, init: RequestInit, ms = 65000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function authenticate(req: Request) {
  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const url = env("SUPABASE_URL");
  const anonKey = env("SUPABASE_ANON_KEY") || env("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!token || !url || !anonKey || !serviceKey) throw new Error("Sign in to create images.");
  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new Error("Your session is invalid. Please sign in again.");
  if (!data.user.email_confirmed_at) throw new Error("Verify your email address before using SnapStudy AI.");
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return { client, admin, user: data.user };
}

function decodeBase64(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  let admin: any = null;
  let client: any = null;
  let userId = "";
  let quotaReserved = false;
  try {
    const auth = await authenticate(req);
    ({ admin, client } = auth);
    userId = auth.user.id;
    const body = await req.json();

    if (body.action === "signed-urls") {
      const paths = Array.isArray(body.paths)
        ? [...new Set(body.paths.filter((path: unknown) =>
            typeof path === "string" && path.startsWith(userId + "/") &&
            path.length <= 180 && !path.includes("..")
          ))].slice(0, 80)
        : [];
      const urls: Record<string, string> = {};
      await Promise.all(paths.map(async (path: string) => {
        const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(path, 60 * 60 * 24 * 30);
        if (!error && data?.signedUrl) urls[path] = data.signedUrl;
      }));
      return json({ urls });
    }

    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt) return json({ error: "Describe the image you want to create." }, 400);
    if (prompt.length > 1200) return json({ error: "Keep image prompts under 1,200 characters." }, 413);

    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
    const imageMimeType = typeof body.imageMimeType === "string" ? body.imageMimeType : "image/jpeg";
    if (imageBase64.length > 8_000_000) return json({ error: "The reference image is too large. Choose a smaller image." }, 413);
    if (imageBase64 && !["image/jpeg", "image/png", "image/webp"].includes(imageMimeType)) {
      return json({ error: "Use a JPG, PNG, or WebP reference image." }, 400);
    }

    const { data: quota, error: quotaError } = await client.rpc("consume_ai_quota", { p_kind: "chat" });
    if (quotaError) throw new Error("Daily AI limits are temporarily unavailable. Please try again.");
    if (!quota?.allowed) {
      const { data: usage } = await client.rpc("get_ai_usage");
      return json({
        error: "You've used all of today's SnapStudy AI credits. Your credits reset at midnight UTC.",
        code: "DAILY_LIMIT_REACHED",
        usage,
      }, 429);
    }
    quotaReserved = true;

    const cloudflareAccountId = env("CLOUDFLARE_ACCOUNT_ID");
    const cloudflareApiToken = env("CLOUDFLARE_API_TOKEN");
    const geminiKey = env("GEMINI_API_KEY");
    const errors: string[] = [];
    let imageBytes: Uint8Array | null = null;
    let mimeType = "image/png";
    let caption = "";

    // FLUX.2 [max] is Cloudflare's highest-quality image model.
    if (cloudflareAccountId && cloudflareApiToken) {
      try {
        const input: Record<string, unknown> = {
          prompt: prompt +
            "\n\nCreate a polished, scientifically plausible educational illustration or infographic. " +
            "Use clean composition, accurate objects and proportions, and readable text in the same language as the user's request. " +
            "Spell every label exactly; do not invent words. No logos, signatures, or watermarks.",
          width: 1024,
          height: 1024,
          output_format: "png",
          safety_tolerance: 2,
        };
        if (imageBase64) {
          input.input_images = [
            "data:" + imageMimeType + ";base64," + imageBase64,
          ];
        }
        const response = await timedFetch(
          "https://api.cloudflare.com/client/v4/accounts/" +
            encodeURIComponent(cloudflareAccountId) +
            "/ai/run",
          {
            method: "POST",
            headers: {
              "Authorization": "Bearer " + cloudflareApiToken,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "black-forest-labs/flux-2-max",
              input,
            }),
          },
          120000,
        );
        const raw = await response.text();
        let data: any;
        try { data = JSON.parse(raw); } catch { throw new Error("Cloudflare returned an unreadable response."); }
        if (!response.ok || data.success === false || data.errors?.length) {
          const detail = Array.isArray(data.errors)
            ? data.errors.map((item: any) => item.message || item.code || "Cloudflare API error").join("; ")
            : "Cloudflare HTTP " + response.status;
          throw new Error(detail);
        }

        const generated = data.result?.image || data.image;
        if (typeof generated !== "string" || !generated.length) {
          throw new Error("FLUX.2 [max] returned no image.");
        }

        if (generated.startsWith("data:image/")) {
          const match = generated.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/s);
          if (!match) throw new Error("FLUX.2 [max] returned an unsupported image format.");
          mimeType = match[1];
          imageBytes = decodeBase64(match[2]);
        } else {
          const imageUrl = new URL(generated);
          if (imageUrl.protocol !== "https:") throw new Error("FLUX.2 [max] returned an unsafe image URL.");
          const imageResponse = await timedFetch(imageUrl.toString(), {}, 45000);
          if (!imageResponse.ok) throw new Error("Could not download the generated image (HTTP " + imageResponse.status + ").");
          const returnedType = (imageResponse.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
          if (!["image/png", "image/jpeg", "image/webp"].includes(returnedType)) {
            throw new Error("FLUX.2 [max] returned an unsupported image format.");
          }
          mimeType = returnedType;
          imageBytes = new Uint8Array(await imageResponse.arrayBuffer());
        }

        caption = "Generated with FLUX.2 [max].";
        console.log("Image generation succeeded", "Cloudflare FLUX.2 [max]");
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push("Cloudflare FLUX.2 [max]: " + message.slice(0, 180));
        console.warn("Cloudflare image fallback", message.slice(0, 200));
      }
    } else {
      errors.push("Cloudflare: add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to Supabase Edge Function secrets.");
    }

    // Gemini remains the fallback for Cloudflare failures and the provider
    // used for reference-image edits, which FLUX.1 Schnell does not support.
    if (!imageBytes && geminiKey) {
      const models = [
        env("GEMINI_IMAGE_MODEL") || "gemini-3.1-flash-image",
        "gemini-2.5-flash-image",
      ].filter((model, index, all) => all.indexOf(model) === index);
      for (const model of models) {
        try {
          const parts: any[] = [{ text: "Generate one high-quality image from this request. If a reference image is attached, edit or transform it according to the request while preserving details the user did not ask to change. Return an image, not just instructions. User request: " + prompt }];
          if (imageBase64) parts.push({ inlineData: { mimeType: imageMimeType, data: imageBase64 } });
          const response = await timedFetch(
            "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent",
            {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
              body: JSON.stringify({
                contents: [{ role: "user", parts }],
                generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
              }),
            },
            65000,
          );
          const raw = await response.text();
          let data: any;
          try { data = JSON.parse(raw); } catch { throw new Error("Gemini returned an unreadable response."); }
          if (!response.ok) throw new Error(data.error?.message || "Gemini HTTP " + response.status);
          const outputParts = data.candidates?.[0]?.content?.parts || [];
          const imagePart = outputParts.find((part: any) => part.inlineData?.data);
          if (!imagePart) throw new Error("The image model returned no image. Try a more specific prompt.");
          imageBytes = decodeBase64(imagePart.inlineData.data);
          mimeType = imagePart.inlineData.mimeType || "image/png";
          caption = outputParts.map((part: any) => typeof part.text === "string" ? part.text.trim() : "").filter(Boolean).join("\\n").slice(0, 500);
          console.log("Image generation succeeded", model);
          break;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          errors.push(model + ": " + message.slice(0, 160));
          console.warn("Image model fallback", model, message.slice(0, 200));
        }
      }
    } else if (!imageBytes && !geminiKey) {
      errors.push("Gemini fallback unavailable: GEMINI_API_KEY is not configured.");
    }
    if (!imageBytes) throw new Error("SnapStudy couldn't generate that image. " + errors.join(" | ").slice(0, 500));

    const extension = mimeType === "image/jpeg" ? "jpg" : mimeType === "image/webp" ? "webp" : "png";
    const path = userId + "/" + crypto.randomUUID() + "." + extension;
    const { error: uploadError } = await admin.storage.from(BUCKET).upload(path, imageBytes, {
      contentType: mimeType,
      cacheControl: "31536000",
      upsert: false,
    });
    if (uploadError) throw new Error("The image was created but couldn't be saved: " + uploadError.message);

    const { data: signed, error: signedError } = await admin.storage.from(BUCKET).createSignedUrl(path, 60 * 60 * 24 * 30);
    if (signedError || !signed?.signedUrl) throw new Error("The image was saved but its preview couldn't be opened.");
    const { data: usage } = await client.rpc("get_ai_usage");
    quotaReserved = false;
    return json({ imagePath: path, imageUrl: signed.signedUrl, caption, usage });
  } catch (error) {
    if (admin && userId && quotaReserved) {
      try { await admin.rpc("release_ai_quota", { p_user_id: userId, p_kind: "chat" }); }
      catch (releaseError) { console.warn("Could not release image-generation quota", String(releaseError)); }
    }
    console.error("generate-image failed", error);
    return json({ error: error instanceof Error ? error.message : "Image generation failed." }, 500);
  }
});

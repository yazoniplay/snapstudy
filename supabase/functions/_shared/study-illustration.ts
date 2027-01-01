const BUCKET = "ai-generated";
const env = (key: string) => Deno.env.get(key)?.trim() || "";

async function timedFetch(url: string, init: RequestInit, timeoutMs = 52000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function generateStudySummaryImage(
  result: any,
  userId: string,
  admin: any,
): Promise<{ summaryImagePath: string; summaryImageUrl: string } | null> {
  const accountId = env("CLOUDFLARE_ACCOUNT_ID");
  const token = env("CLOUDFLARE_API_TOKEN");
  if (!accountId || !token) {
    console.warn("Study summary illustration skipped: Cloudflare image generation is not configured.");
    return null;
  }

  const concepts = Array.isArray(result?.concepts)
    ? result.concepts.slice(0, 5).map((item: any) => ({
      name: String(item?.name || "").slice(0, 90),
      description: String(item?.description || "").slice(0, 180),
    }))
    : [];
  const prompt = [
    "Create one polished educational illustration for a mobile study app summary.",
    "Use a clean, memorable editorial illustration style with clear visual hierarchy, simple shapes, crisp details, and a restrained blue-and-white palette with a few bright accent colors.",
    "Visually explain the central topic and connect the key ideas in one coherent scene. Make the subject immediately understandable to a student.",
    "No words, letters, labels, numbers, UI, logos, watermarks, borders, or decorative text. Do not invent scientific details. Avoid photorealistic stock-photo aesthetics and avoid clutter.",
    "Lesson topic: " + String(result?.topic || "Study topic").slice(0, 180),
    "Key ideas: " + JSON.stringify(concepts).slice(0, 1000),
    "Summary context: " + String(result?.summary || "").slice(0, 900),
  ].join("\n\n").slice(0, 2600);

  const form = new FormData();
  form.append("prompt", prompt);
  form.append("width", "1024");
  form.append("height", "1024");

  const response = await timedFetch(
    "https://api.cloudflare.com/client/v4/accounts/" + encodeURIComponent(accountId) + "/ai/run/@cf/black-forest-labs/flux-2-klein-4b",
    { method: "POST", headers: { "Authorization": "Bearer " + token }, body: form },
  );
  const raw = await response.text();
  let payload: any;
  try { payload = JSON.parse(raw); } catch { throw new Error("Cloudflare returned an unreadable illustration response."); }
  if (!response.ok || payload.success === false) {
    const detail = Array.isArray(payload.errors)
      ? payload.errors.map((item: any) => item.message || item.code || "Cloudflare image error").join("; ")
      : "Cloudflare image HTTP " + response.status;
    throw new Error(detail);
  }

  const encoded = payload.result?.image || payload.image;
  if (typeof encoded !== "string" || !encoded.length) throw new Error("The illustration model returned no image.");
  const bytes = decodeBase64(encoded);
  const path = userId + "/study-" + crypto.randomUUID() + ".png";
  const { error: uploadError } = await admin.storage.from(BUCKET).upload(path, bytes, {
    contentType: "image/png",
    cacheControl: "31536000",
    upsert: false,
  });
  if (uploadError) throw new Error("Could not save the study illustration: " + uploadError.message);

  const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(path, 60 * 60 * 24 * 30);
  if (error || !data?.signedUrl) throw new Error("Could not create a preview link for the study illustration.");
  return { summaryImagePath: path, summaryImageUrl: data.signedUrl };
}

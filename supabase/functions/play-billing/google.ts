// Calls to the Google Play Developer API, signed in as the project's service account.
import type { PlaySubscription } from "../_shared/play-entitlement.ts";

const PACKAGE = "com.yazoniplay.snapstudy";
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}/purchases`;

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const encode = (value: unknown) => base64url(new TextEncoder().encode(JSON.stringify(value)));

let cached: { token: string; expires: number } | null = null;

async function accessToken(serviceAccountJson: string): Promise<string> {
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;
  const account = JSON.parse(serviceAccountJson) as { client_email: string; private_key: string };
  const pem = account.private_key.replace(/-----[^-]+-----|\s/g, "");
  const key = await crypto.subtle.importKey(
    "pkcs8", Uint8Array.from(atob(pem), c => c.charCodeAt(0)),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"],
  );
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
    iss: account.client_email, scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  })}`;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${base64url(new Uint8Array(signature))}` }),
  });
  const body = await response.json();
  if (!response.ok || !body.access_token) throw new Error(`Google sign-in failed (${response.status})`);
  cached = { token: body.access_token, expires: Date.now() + body.expires_in * 1000 };
  return cached.token;
}

/** Null when Google does not recognise the purchase token. */
export async function getSubscription(serviceAccountJson: string, purchaseToken: string): Promise<PlaySubscription | null> {
  const response = await fetch(`${API}/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`, {
    headers: { Authorization: `Bearer ${await accessToken(serviceAccountJson)}` },
  });
  if (response.status === 400 || response.status === 404 || response.status === 410) return null;
  if (!response.ok) throw new Error(`Google Play lookup failed (${response.status})`);
  return await response.json();
}

/** Google refunds a purchase that is not acknowledged within three days. */
export async function acknowledge(serviceAccountJson: string, productId: string, purchaseToken: string) {
  const response = await fetch(`${API}/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken(serviceAccountJson)}` },
  });
  if (!response.ok) throw new Error(`Google Play acknowledge failed (${response.status})`);
}

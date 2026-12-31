import { useEffect } from "react";
import {
  deepLinkToSubscriptions, fetchProducts, finishTransaction, getAvailablePurchases, initConnection,
  purchaseErrorListener, purchaseUpdatedListener, requestPurchase,
  type ProductSubscriptionAndroid, type Purchase,
} from "expo-iap";
import { STORE_PRODUCTS, type StorePlan, type StorePrices, type StoreResult } from "./billing.types";
import { supabase } from "./supabase";

export const storeSupported = true;
const PACKAGE = "com.yazoniplay.snapstudy";

const listeners = new Set<(result: StoreResult) => void>();
const emit = (result: StoreResult) => listeners.forEach(listener => listener(result));
export function subscribeStoreResults(listener: (result: StoreResult) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** The server decides. Only a purchase it has recorded is closed on the phone. */
async function verify(purchase: Purchase): Promise<StoreResult> {
  if (purchase.purchaseState === "pending") return { kind: "pending" };
  const { data, error } = await supabase.functions.invoke("play-billing", { body: { purchaseToken: purchase.purchaseToken } });
  if (error || !data?.ok) {
    const message = await (error as any)?.context?.json?.().then((body: any) => body?.error).catch(() => null);
    return { kind: "error", message: message || "Could not confirm the purchase yet. It will be checked again." };
  }
  if (data.pending) return { kind: "pending" };
  if (!data.entitled) return { kind: "error", message: "This subscription is no longer active." };
  await finishTransaction({ purchase, isConsumable: false }).catch(error => console.warn("Could not close the purchase", error));
  return { kind: "success" };
}

let connection: Promise<unknown> | null = null;
function connect() {
  connection ??= (async () => {
    // Registered once for the whole app, so a purchase finishing after the screen closes still counts.
    purchaseUpdatedListener(purchase => { void verify(purchase).then(emit); });
    purchaseErrorListener(error => emit(error.code === "user-cancelled" ? { kind: "cancelled" } : { kind: "error", message: error.message }));
    await initConnection();
  })().catch(error => { connection = null; throw error; });
  return connection;
}

async function products(): Promise<ProductSubscriptionAndroid[]> {
  await connect();
  return ((await fetchProducts({ skus: Object.values(STORE_PRODUCTS), type: "subs" })) ?? []) as ProductSubscriptionAndroid[];
}

export async function loadStorePrices(): Promise<StorePrices> {
  const found = await products();
  const prices: StorePrices = {};
  for (const plan of Object.keys(STORE_PRODUCTS) as StorePlan[]) {
    const offer = found.find(product => product.id === STORE_PRODUCTS[plan])?.subscriptionOffers?.[0];
    // The last phase is the recurring price, after any introductory one.
    const phases = offer?.pricingPhasesAndroid?.pricingPhaseList;
    const price = phases?.[phases.length - 1]?.formattedPrice ?? offer?.displayPrice;
    if (price) prices[plan] = price;
  }
  return prices;
}

const owned = async () => (await getAvailablePurchases()).filter(purchase => Object.values(STORE_PRODUCTS).includes(purchase.productId));

export async function buyPlan(plan: StorePlan) {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return emit({ kind: "error", message: "Sign in to SnapStudy before subscribing." });
  try {
    const sku = STORE_PRODUCTS[plan];
    const offer = (await products()).find(product => product.id === sku)?.subscriptionOffers?.[0];
    if (!offer?.offerTokenAndroid) return emit({ kind: "error", message: "This plan isn't available from Google Play right now." });
    // Changing plan must replace the old one, or Google would charge for both.
    const current = (await owned()).find(purchase => purchase.productId !== sku);
    await requestPurchase({
      type: "subs",
      request: {
        google: {
          skus: [sku],
          subscriptionOffers: [{ sku, offerToken: offer.offerTokenAndroid }],
          obfuscatedAccountId: userId,
          ...(current?.purchaseToken ? {
            purchaseToken: current.purchaseToken,
            subscriptionProductReplacementParams: { oldProductId: current.productId, // Google only allows charging the difference when moving up.
              replacementMode: plan === "pro" ? "charge-prorated-price" as const : "with-time-proration" as const,
            },
          } : {}),
        },
      },
    });
  } catch (error: any) {
    if (error?.code !== "user-cancelled") emit({ kind: "error", message: error?.message || "Google Play couldn't start the purchase." });
  }
}

/** Sends whatever Google says this phone owns to the server. True when a plan was confirmed. */
export async function restorePurchases() {
  await connect();
  let restored = false;
  for (const purchase of await owned()) {
    const result = await verify(purchase);
    if (result.kind === "success") restored = true;
  }
  return restored;
}

export function manageSubscription(plan: StorePlan) {
  return deepLinkToSubscriptions({ skuAndroid: STORE_PRODUCTS[plan], packageNameAndroid: PACKAGE });
}

/** On launch and sign-in, finishes purchases that were paid for but never confirmed. */
export function useStoreSync() {
  useEffect(() => {
    const run = () => {
      void (async () => {
        if ((await supabase.auth.getSession()).data.session) await restorePurchases();
      })().catch(error => console.warn("Could not check Google Play purchases", error));
    };
    run();
    // Deferred, because Supabase calls inside this callback deadlock.
    const { data: auth } = supabase.auth.onAuthStateChange(event => { if (event === "SIGNED_IN") setTimeout(run, 0); });
    return () => auth.subscription.unsubscribe();
  }, []);
}

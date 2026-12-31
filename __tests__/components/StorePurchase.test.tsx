import React from "react";
import { act, fireEvent, render } from "@testing-library/react-native";
import StorePurchase from "../../components/StorePurchase";

let listener: (result: any) => void;
const mockBuy = jest.fn(async (_plan: string) => {});
const mockRestore = jest.fn(async () => false);
jest.mock("../../lib/billing", () => ({
  buyPlan: (plan: string) => mockBuy(plan),
  restorePurchases: () => mockRestore(),
  manageSubscription: jest.fn(),
  subscribeStoreResults: (next: (result: any) => void) => { listener = next; return () => {}; },
}));
jest.mock("../../lib/language", () => ({ useLanguage: () => ({ language: "en" }) }));
jest.mock("../../lib/theme", () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock("../../components/LocalizedText", () => ({ LocalizedText: require("react-native").Text }));

const free = { active: false, verified: false, source: "none" as const, plan: "free" as const, expiresAt: null };
const paid = (source: "stripe" | "play_store", plan: "plus" | "pro") => ({ active: true, verified: true, source, plan, expiresAt: null });
const show = (props: Partial<React.ComponentProps<typeof StorePurchase>> = {}) =>
  render(<StorePurchase plan="pro" price="130,00 kr" entitlement={free} ready storeFailed={false} onRetry={jest.fn()} onChanged={jest.fn()} {...props} />);

describe("StorePurchase", () => {
  beforeEach(() => jest.clearAllMocks());

  it("buys the selected plan at Google's price and reports the result", async () => {
    const onChanged = jest.fn();
    const screen = show({ onChanged });
    await act(async () => { fireEvent.press(screen.getByText("Subscribe to Pro · 130,00 kr/month")); });
    expect(mockBuy).toHaveBeenCalledWith("pro");
    act(() => listener({ kind: "success" }));
    expect(screen.getByText("Payment confirmed. Your plan is active.")).toBeTruthy();
    expect(onChanged).toHaveBeenCalled();
  });

  it("never sells a second subscription to a website subscriber", () => {
    const screen = show({ entitlement: paid("stripe", "plus") });
    expect(screen.queryByText(/Subscribe to/)).toBeNull();
    expect(screen.getByText(/through the SnapStudy website/)).toBeTruthy();
  });

  it("offers Play subscribers a plan switch and management", () => {
    const screen = show({ entitlement: paid("play_store", "plus") });
    expect(screen.getByText("Switch to Pro · 130,00 kr/month")).toBeTruthy();
    expect(screen.getByText("Manage in Google Play")).toBeTruthy();
    expect(show({ entitlement: paid("play_store", "pro") }).getByText("This is your current plan.")).toBeTruthy();
  });

  it("says so when there is nothing to restore", async () => {
    const screen = show();
    await act(async () => { fireEvent.press(screen.getByText("Restore purchases")); });
    expect(screen.getByText(/No active Google Play subscription/)).toBeTruthy();
  });
});

import { render, waitFor } from "@testing-library/react-native";
import PlusUpsell from "../../components/PlusUpsell";
import { loadPlusEntitlement, loadPlusTrialStatus } from "../../lib/plus";

jest.mock("expo-router", () => {
  const { useEffect } = require("react");
  return { router: { push: jest.fn() }, useFocusEffect: (effect: () => void) => useEffect(effect, [effect]) };
});
jest.mock("@expo/vector-icons/Ionicons", () => () => null);
jest.mock("../../lib/language", () => ({ useLanguage: () => ({ language: "en", t: (k: string) => k }) }));
jest.mock("../../components/LocalizedText", () => ({ LocalizedText: require("react-native").Text }));
jest.mock("../../lib/plus", () => ({
  PLUS_PLAN_PREVIEW: { monthlyPriceSEK: 79 },
  loadPlusEntitlement: jest.fn(),
  loadPlusTrialStatus: jest.fn(),
}));

const entitlement = loadPlusEntitlement as jest.Mock;
const trial = loadPlusTrialStatus as jest.Mock;

describe("PlusUpsell", () => {
  it("stays hidden for paying members", async () => {
    entitlement.mockResolvedValue({ active: true, verified: true });
    trial.mockResolvedValue({ used: false, active: false });
    const view = render(<PlusUpsell />);
    await waitFor(() => expect(entitlement).toHaveBeenCalled());
    expect(view.queryByRole("button")).toBeNull();
  });

  it("offers the free preview for features it unlocks, but not for AI credits", async () => {
    entitlement.mockResolvedValue({ active: false, verified: false });
    trial.mockResolvedValue({ used: false, active: false });
    const history = render(<PlusUpsell context="history" />);
    await waitFor(() => history.getByText("Try Pro free for 2 days"));
    const credits = render(<PlusUpsell />);
    await waitFor(() => credits.getByText("From 79 kr/month"));
    expect(credits.queryByText("Try Pro free for 2 days")).toBeNull();
  });
});

jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
  },
}));

import { translateUiText } from "../../lib/language";

describe("UI phrase translation", () => {
  test("translates known English phrases into Swedish", () => {
    expect(translateUiText("Home", "sv")).toBe("Hem");
    expect(translateUiText("Study smarter.", "sv")).toBe("Plugga smartare.");
  });

  test("preserves surrounding whitespace when translating", () => {
    expect(translateUiText("  Home  ", "sv")).toBe("  Hem  ");
  });

  test("leaves unknown phrases unchanged", () => {
    expect(translateUiText("A phrase not in the dictionary", "sv"))
      .toBe("A phrase not in the dictionary");
  });

  test("returns empty input unchanged", () => {
    expect(translateUiText("   ", "sv")).toBe("   ");
  });
});

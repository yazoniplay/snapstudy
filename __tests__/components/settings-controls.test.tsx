import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { LinkRow, SettingsGroup, SwitchRow } from "../../components/SettingsControls";
import { LanguageProvider } from "../../lib/language";

jest.mock("@expo/vector-icons/Ionicons", () => () => null);
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const wrap = (node: React.ReactElement) => render(<LanguageProvider>{node}</LanguageProvider>);

describe("SwitchRow", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => { jest.useRealTimers(); jest.clearAllMocks(); });

  it("is exposed as a switch with its checked state", () => {
    wrap(<SwitchRow label="Show my streak and XP" value onValueChange={jest.fn()} />);
    const row = screen.getByRole("switch", { name: "Show my streak and XP" });
    expect(row.props.accessibilityState).toMatchObject({ checked: true });
  });

  it("asks for the opposite value when pressed", () => {
    const onValueChange = jest.fn();
    wrap(<SwitchRow label="Animations" value={false} onValueChange={onValueChange} />);
    fireEvent.press(screen.getByRole("switch", { name: "Animations" }));
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it("does nothing when disabled", () => {
    const onValueChange = jest.fn();
    wrap(<SwitchRow label="Animations" value={false} disabled onValueChange={onValueChange} />);
    fireEvent.press(screen.getByRole("switch", { name: "Animations" }));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe("LinkRow", () => {
  it("runs its action, and not when disabled", () => {
    const onPress = jest.fn();
    const view = wrap(<LinkRow label="Leave the leaderboard" tone="danger" onPress={onPress} />);
    fireEvent.press(screen.getByRole("button", { name: "Leave the leaderboard" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    view.unmount();
    const off = jest.fn();
    wrap(<LinkRow label="Leave the leaderboard" disabled onPress={off} />);
    fireEvent.press(screen.getByRole("button", { name: "Leave the leaderboard" }));
    expect(off).not.toHaveBeenCalled();
  });
});

describe("SettingsGroup", () => {
  it("renders its title, rows and footer", () => {
    wrap(
      <SettingsGroup title="Group title" footer="Footer text">
        <LinkRow label="One" onPress={jest.fn()} />
        <LinkRow label="Two" onPress={jest.fn()} />
      </SettingsGroup>,
    );
    ["Group title", "One", "Two", "Footer text"].forEach(text => expect(screen.getByText(text)).toBeTruthy());
  });
});

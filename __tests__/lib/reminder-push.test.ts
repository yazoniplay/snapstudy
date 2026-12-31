import { batches, buildMessages, deadTokens } from "../../supabase/functions/_shared/reminder-push";

describe("server reminder pushes", () => {
  it("writes each message in the student's language, falling back to English", () => {
    const [sv, other] = buildMessages([{ token: "a", language: "sv" }, { token: "b", language: "fr" }]);
    expect(sv.title).toBe("Dags att plugga igen");
    expect(other.title).toBe("Your notes miss you");
    expect(sv.channelId).toBe("streak");
  });

  it("splits into batches Expo accepts", () => {
    expect(batches(Array.from({ length: 201 }, (_, i) => i)).map(batch => batch.length)).toEqual([100, 100, 1]);
    expect(batches([])).toEqual([]);
  });

  it("finds only the phones that no longer exist", () => {
    const messages = buildMessages([{ token: "a", language: "en" }, { token: "b", language: "en" }, { token: "c", language: "en" }]);
    expect(deadTokens(messages, [{ status: "ok" }, { status: "error", details: { error: "DeviceNotRegistered" } }, { status: "error", details: { error: "MessageTooBig" } }])).toEqual(["b"]);
  });
});

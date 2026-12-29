import {
  countWords,
  countUsernameCharacters,
  isUsablePassword,
  isValidEmail,
  normalizeEmail,
  normalizeUsername,
  MAX_PROFILE_BIO_WORDS,
} from "../../lib/input-validation";

describe("auth and profile input validation", () => {
  test("normalizes email without rejecting private relay addresses", () => {
    expect(normalizeEmail("  Student+test@privaterelay.appleid.com ")).toBe("student+test@privaterelay.appleid.com");
    expect(isValidEmail("Student+test@privaterelay.appleid.com")).toBe(true);
  });

  test("rejects empty and malformed email values", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("   ")).toBe(false);
    expect(isValidEmail("not-an-email")).toBe(false);
    expect(isValidEmail("person@")).toBe(false);
  });

  test("rejects whitespace-only passwords but preserves meaningful spaces", () => {
    expect(isUsablePassword("      ")).toBe(false);
    expect(isUsablePassword("")).toBe(false);
    expect(isUsablePassword("  study  ")).toBe(true);
    expect(isUsablePassword("12345")).toBe(false);
  });

  test("keeps emoji usernames intact and counts joined emoji as one character when supported", () => {
    const username = normalizeUsername("  🧠📚  ");
    expect(username).toBe("🧠📚");
    expect(countUsernameCharacters(username)).toBe(2);
  });

  test("counts a 5,000-word bio correctly", () => {
    const bio = Array.from({ length: MAX_PROFILE_BIO_WORDS }, (_, index) => "word" + index).join(" ");
    expect(countWords(bio)).toBe(5000);
    expect(countWords(bio + " extra")).toBe(5001);
  });
});

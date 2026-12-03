/** @type {import("jest").Config} */
module.exports = {
  preset: "jest-expo",
  testMatch: ["**/__tests__/**/*.test.[jt]s?(x)"],
  clearMocks: true,
  collectCoverageFrom: [
    "lib/**/*.{ts,tsx}",
    "!lib/**/*.d.ts",
  ],
  coverageDirectory: "coverage",
  coverageThreshold: {
    global: {
      statements: 60,
      functions: 60,
      lines: 60,
    },
  },
  coverageThreshold: {
    global: { statements: 65, branches: 50, functions: 70, lines: 70 },
  },
};

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

export type ThemeMode = "dark" | "light";
export type ThemeColors = {
  bg: string; surface: string; surfaceAlt: string; border: string; text: string;
  muted: string; subtle: string; accent: string; accentSoft: string; input: string;
  onAccent: string; danger: string; dangerBorder: string;
};

const palettes: Record<ThemeMode, ThemeColors> = {
  dark: {
    bg: "#071827", surface: "#0D263B", surfaceAlt: "#12334C", border: "#23465F",
    text: "#F4FAFF", muted: "#B7CBD9", subtle: "#86A4B8", accent: "#20BFC0",
    accentSoft: "#123E50", input: "#091F31", onAccent: "#052333",
    danger: "#FF9AAA", dangerBorder: "#593342",
  },
  light: {
    bg: "#F2F8FC", surface: "#FFFFFF", surfaceAlt: "#EAF4F9", border: "#D7E6EF",
    text: "#102B50", muted: "#526D82", subtle: "#7891A3", accent: "#167FA6",
    accentSoft: "#DDF3F7", input: "#F7FBFD", onAccent: "#FFFFFF",
    danger: "#B42345", dangerBorder: "#F1CAD3",
  },
};

export type AppFontScale = "small" | "normal" | "large" | "extra-large";
type ThemeContextValue = { mode: ThemeMode; colors: ThemeColors; setMode: (mode: ThemeMode) => void; accentColor: string; setAccentColor: (color: string) => void; fontScale: AppFontScale; setFontScale: (scale: AppFontScale) => void };
const ThemeContext = createContext<ThemeContextValue>({
  mode: "dark", colors: palettes.dark, setMode: () => {}, accentColor: "#20BFC0", setAccentColor: () => {}, fontScale: "normal", setFontScale: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("dark");
  const [accentColor, setAccentColorState] = useState("#20BFC0");
  const [fontScale, setFontScaleState] = useState<AppFontScale>("normal");
  useEffect(() => {
    let active = true;
    async function restorePreferences() {
      try {
        const values = await AsyncStorage.multiGet(["snapstudy:theme", "snapstudy:accent", "snapstudy:font-scale"]);
        if (!active) return;
        const savedMode = values[0]?.[1];
        const savedAccent = values[1]?.[1];
        const savedFontScale = values[2]?.[1];
        if (savedMode === "light" || savedMode === "dark") setModeState(savedMode);
        if (savedFontScale === "small" || savedFontScale === "normal" || savedFontScale === "large" || savedFontScale === "extra-large") setFontScaleState(savedFontScale);
        if (savedAccent && /^#[0-9A-Fa-f]{6}$/.test(savedAccent)) {
          const normalized = savedAccent.toUpperCase();
          const migrated = normalized === "#8B5CF6" ? "#20BFC0" : normalized;
          setAccentColorState(migrated);
          if (migrated !== normalized) AsyncStorage.setItem("snapstudy:accent", migrated).catch(() => {});
        }

        // A signed-in account wins over an older preference cache from this device.
        const { data: sessionData } = await supabase.auth.getSession();
        if (!active) return;
        const metadata = sessionData.session?.user.user_metadata || {};
        if (metadata.theme === "light" || metadata.theme === "dark") setModeState(metadata.theme);
        if (typeof metadata.accent_color === "string" && /^#[0-9A-Fa-f]{6}$/.test(metadata.accent_color)) {
          const accent = metadata.accent_color.toUpperCase();
          setAccentColorState(accent === "#8B5CF6" ? "#20BFC0" : accent);
        }
        if (metadata.fontScale === "small" || metadata.fontScale === "normal" || metadata.fontScale === "large" || metadata.fontScale === "extra-large") {
          setFontScaleState(metadata.fontScale);
        }
      } catch {
        // Keep the locally cached appearance when session or storage is unavailable.
      }
    }
    void restorePreferences();
    return () => { active = false; };
  }, []);
  const setMode = (next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem("snapstudy:theme", next).catch(() => {});
  };
  const setFontScale = (scale: AppFontScale) => {
    setFontScaleState(scale);
    AsyncStorage.setItem("snapstudy:font-scale", scale).catch(() => {});
  };
  const setAccentColor = (color: string) => {
    if (!/^#[0-9A-Fa-f]{6}$/.test(color)) return;
    const normalized = color.toUpperCase();
    setAccentColorState(normalized);
    AsyncStorage.setItem("snapstudy:accent", normalized).catch(() => {});
  };
  const mix = (hex: string, target: string, amount: number) => {
    const channel = (start: number, end: number) => Math.round(start + (end - start) * amount);
    const rgb = (value: string) => [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)];
    const a = rgb(hex), b = rgb(target);
    return "#" + a.map((v, i) => channel(v, b[i]).toString(16).padStart(2, "0")).join("").toUpperCase();
  };
  const colors = useMemo(() => ({
    ...palettes[mode],
    accent: accentColor,
    accentSoft: mix(accentColor, mode === "dark" ? palettes.dark.bg : "#FFFFFF", mode === "dark" ? 0.78 : 0.88),
  }), [mode, accentColor]);
  const value = useMemo(() => ({ mode, colors, setMode, accentColor, setAccentColor, fontScale, setFontScale }), [mode, colors, accentColor, fontScale]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() { return useContext(ThemeContext); }

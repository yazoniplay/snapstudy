import React from "react";
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { BlurView } from "expo-blur";
import { useTheme } from "../lib/theme";

type Props = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  radius?: number;
  /** Disable backdrop blur on screens or devices where performance matters. */
  reduceEffects?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

export default function GlassSurface({
  children,
  style,
  intensity = 28,
  radius = 22,
  reduceEffects = false,
  contentStyle,
}: Props) {
  const { mode, colors } = useTheme();
  const blurEnabled = !reduceEffects && Platform.OS !== "web";
  const tint = mode === "dark" ? "dark" : "light";

  return (
    <View
      style={[
        styles.container,
        {
          borderRadius: radius,
          borderColor: mode === "dark" ? "rgba(168,229,242,0.16)" : "rgba(22,127,166,0.14)",
          backgroundColor: mode === "dark" ? "rgba(13,38,59,0.76)" : "rgba(255,255,255,0.72)",
        },
        style,
      ]}
    >
      {blurEnabled ? (
        <BlurView
          intensity={intensity}
          tint={tint}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      ) : null}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: mode === "dark" ? "rgba(16,43,80,0.22)" : "rgba(255,255,255,0.22)",
          },
        ]}
      />
      <View style={[styles.content, contentStyle]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    borderWidth: 1,
    shadowColor: "#061B2C",
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 7 },
    elevation: 4,
  },
  content: {
    position: "relative",
    zIndex: 1,
  },
});

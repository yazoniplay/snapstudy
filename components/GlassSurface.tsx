import React from "react";
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "../lib/theme";

type Props = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  radius?: number;
  reduceEffects?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

export default function GlassSurface({
  children,
  style,
  intensity = 32,
  radius = 22,
  reduceEffects = false,
  contentStyle,
}: Props) {
  const { mode } = useTheme();
  const dark = mode === "dark";
  const blurEnabled = !reduceEffects && Platform.OS !== "web";
  const webGlassStyle = Platform.OS === "web"
    ? ({ backdropFilter: reduceEffects ? "none" : "blur(22px) saturate(155%)", WebkitBackdropFilter: reduceEffects ? "none" : "blur(22px) saturate(155%)" } as any)
    : undefined;

  return (
    <View
      style={[
        styles.container,
        {
          borderRadius: radius,
          borderColor: dark ? "rgba(168,229,242,0.28)" : "rgba(22,127,166,0.22)",
          backgroundColor: dark ? "rgba(8,34,53,0.58)" : "rgba(255,255,255,0.62)",
        },
        webGlassStyle,
        style,
      ]}
    >
      {blurEnabled ? (
        <BlurView intensity={intensity} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} pointerEvents="none" />
      ) : null}
      <LinearGradient
        pointerEvents="none"
        colors={dark
          ? ["rgba(224,249,255,0.13)", "rgba(224,249,255,0.025)", "rgba(32,191,192,0.045)"]
          : ["rgba(255,255,255,0.76)", "rgba(255,255,255,0.16)", "rgba(22,127,166,0.035)"]}
        locations={[0, 0.42, 1]}
        start={{ x: 0.08, y: 0 }}
        end={{ x: 0.92, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={[styles.topEdge, { backgroundColor: dark ? "rgba(224,249,255,0.34)" : "rgba(255,255,255,0.88)" }]} />
      <View style={[styles.content, contentStyle]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    borderWidth: 1,
    shadowColor: "#061B2C",
    shadowOpacity: 0.17,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  topEdge: {
    position: "absolute",
    top: 0,
    left: 18,
    right: 18,
    height: 1,
    opacity: 0.8,
  },
  content: {
    position: "relative",
    zIndex: 1,
  },
});

import { useEffect, useRef, useState } from "react";
import { playSound } from "../lib/sounds";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LocalizedText as Text } from "./LocalizedText";
import { useLanguage } from "../lib/language";
import { useTheme } from "../lib/theme";
import { subscribeStreakMilestones, type StreakMilestoneNotice } from "../lib/gamification";

const PARTICLES = [
  { x: -118, y: -126, size: 8 }, { x: -70, y: -164, size: 6 },
  { x: 0, y: -184, size: 9 }, { x: 78, y: -155, size: 7 },
  { x: 126, y: -104, size: 6 }, { x: -138, y: 8, size: 6 },
  { x: 138, y: 18, size: 8 }, { x: -88, y: 126, size: 7 },
  { x: 4, y: 158, size: 6 }, { x: 94, y: 120, size: 8 },
];

export default function StreakMilestoneSplash() {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const sv = language === "sv";
  const ar = language === "ar";
  const [notice, setNotice] = useState<StreakMilestoneNotice | null>(null);
  const motion = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const particles = useRef(PARTICLES.map(() => new Animated.Value(0))).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeStreakMilestones((next) => {
      if (timer.current) clearTimeout(timer.current);
      setNotice(next);
      void playSound("streak");
      motion.stopAnimation();
      burst.stopAnimation();
      ring.stopAnimation();
      motion.setValue(0);
      burst.setValue(0);
      ring.setValue(0);
      particles.forEach(value => { value.stopAnimation(); value.setValue(0); });
      Animated.parallel([
        Animated.spring(motion, { toValue: 1, useNativeDriver: true, damping: 13, stiffness: 150, mass: 0.8 }),
        Animated.timing(burst, { toValue: 1, duration: 850, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(ring, { toValue: 1, duration: 700, useNativeDriver: true }),
          Animated.timing(ring, { toValue: 0.35, duration: 550, useNativeDriver: true }),
        ]),
        ...particles.map((value, index) => Animated.timing(value, {
          toValue: 1,
          duration: 650 + (index % 4) * 90,
          delay: (index % 3) * 45,
          useNativeDriver: true,
        })),
      ]).start();
      timer.current = setTimeout(() => {
        Animated.timing(motion, { toValue: 0, duration: 260, useNativeDriver: true }).start(({ finished }) => {
          if (finished) setNotice(null);
        });
      }, 4300);
    });
    return () => {
      unsubscribe();
      if (timer.current) clearTimeout(timer.current);
      motion.stopAnimation();
      burst.stopAnimation();
      ring.stopAnimation();
      particles.forEach(value => value.stopAnimation());
    };
  }, [motion, burst, ring, particles]);

  const dismiss = () => {
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(motion, { toValue: 0, duration: 180, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setNotice(null);
    });
  };

  if (!notice) return null;
  const styles = makeStyles(c);
  const title = sv ? "STREAK-MILSTOLPE!" : ar ? "إنجاز سلسلة الدراسة!" : "STREAK MILESTONE!";
  const subtitle = sv
    ? "Du bygger något riktigt bra. Fortsätt så."
    : ar ? "أنت تبني عادة رائعة. استمر!" : "You're building something great. Keep it going.";
  const dayLabel = sv ? (notice.days === 1 ? "DAG I RAD" : "DAGAR I RAD")
    : ar ? "أيام متتالية" : (notice.days === 1 ? "DAY STREAK" : "DAY STREAK");
  const buttonLabel = sv ? "FORTSÄTT" : ar ? "متابعة" : "LET'S GO";

  return (
    <Animated.View pointerEvents="auto" style={[styles.host, { opacity: motion }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityLabel={sv ? "Stäng firandet" : "Dismiss celebration"} />
      <View style={styles.particleField} pointerEvents="none">
        {PARTICLES.map((particle, index) => (
          <Animated.View key={index} style={[styles.particle, {
            width: particle.size, height: particle.size, borderRadius: particle.size / 2,
            opacity: particles[index].interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 0] }),
            transform: [
              { translateX: particles[index].interpolate({ inputRange: [0, 1], outputRange: [0, particle.x] }) },
              { translateY: particles[index].interpolate({ inputRange: [0, 1], outputRange: [0, particle.y] }) },
              { scale: particles[index].interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.2, 1.25, 0.55] }) },
            ],
          }]} />
        ))}
      </View>
      <Animated.View pointerEvents="none" style={[styles.ring, {
        opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] }),
        transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1.65] }) }],
      }]} />
      <Animated.View style={[styles.card, {
        opacity: motion,
        transform: [
          { translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [38, 0] }) },
          { scale: motion.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1] }) },
        ],
      }]}>
        <View style={styles.topPill}>
          <Ionicons name="sparkles" size={13} color="#FFE39A" />
          <Text style={styles.eyebrow}>{title}</Text>
          <Ionicons name="sparkles" size={13} color="#FFE39A" />
        </View>
        <Animated.View style={[styles.emblemWrap, {
          transform: [{ scale: burst.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.45, 1.18, 1] }) }],
        }]}>
          <View style={styles.emblemGlow} />
          <Text style={styles.emblem}>{notice.icon}</Text>
        </Animated.View>
        <Text style={styles.milestone}>{notice.title}</Text>
        <Text style={styles.days}>{notice.days}</Text>
        <Text style={styles.dayLabel}>{dayLabel}</Text>
        <Text style={styles.description}>{notice.description}</Text>
        <View style={styles.divider} />
        <Text style={styles.subtitle}>{subtitle}</Text>
        <Pressable onPress={dismiss} style={styles.button} accessibilityRole="button">
          <Text style={styles.buttonText}>{buttonLabel}</Text>
          <Ionicons name={ar ? "arrow-back" : "arrow-forward"} size={16} color="#082033" />
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

function makeStyles(c: any) {
  return StyleSheet.create({
    host: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 10001,
      elevation: 10001,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 22,
      backgroundColor: "rgba(4, 12, 24, 0.94)",
      overflow: "hidden",
    },
    particleField: { position: "absolute", left: "50%", top: "50%", width: 1, height: 1, alignItems: "center", justifyContent: "center" },
    particle: { position: "absolute", backgroundColor: "#FFE39A", shadowColor: "#FFD36A", shadowOpacity: 0.9, shadowRadius: 10 },
    ring: { position: "absolute", width: 180, height: 180, borderRadius: 90, borderWidth: 2, borderColor: "#F6B84A" },
    card: {
      width: "100%", maxWidth: 390, alignItems: "center", paddingHorizontal: 25, paddingTop: 28, paddingBottom: 25,
      borderRadius: 30, borderWidth: 1, borderColor: "#D6A64B88", backgroundColor: "#101D31",
      shadowColor: "#E5A83C", shadowOpacity: 0.22, shadowRadius: 34, shadowOffset: { width: 0, height: 12 }, elevation: 22,
    },
    topPill: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, borderWidth: 1, borderColor: "#F4C86A55", backgroundColor: "#E9AD3A20", paddingHorizontal: 13, paddingVertical: 8 },
    eyebrow: { color: "#FFE39A", fontSize: 10, fontWeight: "900", letterSpacing: 1.6 },
    emblemWrap: { width: 126, height: 126, borderRadius: 63, alignItems: "center", justifyContent: "center", marginTop: 26, marginBottom: 16, backgroundColor: "#E9A83A18", borderWidth: 1, borderColor: "#F7C75D66" },
    emblemGlow: { position: "absolute", width: 100, height: 100, borderRadius: 50, backgroundColor: "#F7B94218" },
    emblem: { fontSize: 68, textAlign: "center" },
    milestone: { color: "#FFF4D8", fontSize: 24, fontWeight: "900", textAlign: "center", letterSpacing: -0.5 },
    days: { color: "#FFD36A", fontSize: 72, fontWeight: "900", lineHeight: 82, marginTop: 7, fontVariant: ["tabular-nums"] },
    dayLabel: { color: "#F6DCA5", fontSize: 11, fontWeight: "900", letterSpacing: 2.2, marginTop: -1 },
    description: { color: "#C9D3E1", fontSize: 13, lineHeight: 20, textAlign: "center", marginTop: 15, maxWidth: 285 },
    divider: { width: "100%", height: 1, backgroundColor: "#FFFFFF20", marginTop: 22, marginBottom: 14 },
    subtitle: { color: "#AEBBCD", fontSize: 12, textAlign: "center", lineHeight: 18 },
    button: { minHeight: 49, width: "100%", marginTop: 22, borderRadius: 15, backgroundColor: "#FFD36A", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 },
    buttonText: { color: "#082033", fontSize: 12, fontWeight: "900", letterSpacing: 1.2 },
  });
}

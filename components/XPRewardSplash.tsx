import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { LocalizedText as Text } from "./LocalizedText";
import { useLanguage } from "../lib/language";
import { useTheme } from "../lib/theme";
import Mascot from "./Mascot";
import { subscribeXPRewards, type XPRewardNotice } from "../lib/gamification";

export default function XPRewardSplash() {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  const sv = language === "sv";
  const [notice, setNotice] = useState<XPRewardNotice | null>(null);
  const motion = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const styles = makeStyles(c);

  useEffect(() => {
    const unsubscribe = subscribeXPRewards((next) => {
      if (timer.current) clearTimeout(timer.current);
      setNotice(next);
      motion.stopAnimation();
      motion.setValue(0);
      Animated.spring(motion, { toValue: 1, useNativeDriver: true, damping: 14, stiffness: 170, mass: 0.8 }).start();
      timer.current = setTimeout(() => {
        Animated.timing(motion, { toValue: 0, duration: 220, useNativeDriver: true }).start(({ finished }) => {
          if (finished) setNotice(null);
        });
      }, next.leveledUp ? 4200 : 2400);
    });
    return () => {
      unsubscribe();
      if (timer.current) clearTimeout(timer.current);
      motion.stopAnimation();
    };
  }, [motion]);

  if (!notice) return null;
  const levelUp = notice.leveledUp;
  return (
    <View pointerEvents="none" style={[styles.host, levelUp && styles.levelHost]}>
      <Animated.View style={[styles.card, levelUp && styles.levelCard, {
        opacity: motion,
        transform: [{ translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [-28, 0] }) }, { scale: motion.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) }],
      }]}>
        {levelUp ? <Mascot pose="excited" size={112} celebrate /> : <Mascot pose="cheer" size={58} />}
        <View style={styles.copy}>
          {levelUp ? (
            <>
              <Text style={styles.eyebrow}>{sv ? "NY NIVÅ UPPLÅST!" : "LEVEL UP UNLOCKED!"}</Text>
              <Text style={styles.level}>{sv ? "Nivå" : "Level"} {notice.level}</Text>
              <Text style={styles.levelXp}>+{notice.xp} XP</Text>
              <Text style={styles.sub}>{sv ? "Du klättrar uppåt. Fortsätt så!" : "You're moving up. Keep it going!"}</Text>
            </>
          ) : (
            <>
              <Text style={styles.eyebrow}>{sv ? "XP INTJÄNAT" : "XP EARNED"}</Text>
              <Text style={styles.amount}>+{notice.xp} XP</Text>
              <Text style={styles.sub} numberOfLines={1}>{notice.title}</Text>
            </>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

function makeStyles(c: any) {
  return StyleSheet.create({
    host: { position: "absolute", top: 54, left: 16, right: 16, zIndex: 9999, alignItems: "center" },
    levelHost: { top: 0, bottom: 0, left: 0, right: 0, paddingHorizontal: 22, backgroundColor: "#080817CC", justifyContent: "center" },
    card: { width: "100%", maxWidth: 430, minHeight: 76, borderRadius: 20, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, paddingHorizontal: 15, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
    levelCard: { minHeight: 210, maxWidth: 360, borderColor: c.border, backgroundColor: c.surface, paddingHorizontal: 20, paddingVertical: 24, borderWidth: 1, borderRadius: 26, flexDirection: "column", alignItems: "center" },
    copy: { flex: 1, minWidth: 0, alignItems: "center" },
    eyebrow: { color: c.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.4 },
    amount: { color: c.text, fontSize: 23, fontWeight: "900", marginTop: 1 },
    level: { color: c.text, fontSize: 30, fontWeight: "900", marginTop: 1 },
    levelXp: { color: c.accent, fontSize: 17, fontWeight: "900", marginTop: 3 },
    sub: { color: c.muted, fontSize: 11, fontWeight: "600", marginTop: 2, textAlign: "center" },
  });
}

import { Animated, Easing, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, usePathname } from "expo-router";
import { LocalizedText as Text } from "./LocalizedText";
import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";
import DailyAIUsage from "./DailyAIUsage";

type Item = { href: string; icon: ComponentProps<typeof Ionicons>["name"]; label: string; routes?: string[] };

export default function SidebarNav({ mobileOpen = false, onMobileClose, safeTop = 0 }: { mobileOpen?: boolean; onMobileClose?: () => void; safeTop?: number }) {
  const { colors: c } = useTheme();
  const { width } = useWindowDimensions();
  const { t, language } = useLanguage();
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const drawerMountedRef = useRef(false);
  const sidebarWidth = useRef(new Animated.Value(244)).current;
  const drawerProgress = useRef(new Animated.Value(0)).current;
  const backdropProgress = useRef(new Animated.Value(0)).current;
  const drawerWidth = Math.max(260, Math.min(310, width - 44));
  const mobile = width < 820;
  const compact = !mobile && collapsed;
  useEffect(() => {
    AsyncStorage.getItem("snapstudy:sidebar-collapsed").then(value => {
      if (value === "true") setCollapsed(true);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    Animated.spring(sidebarWidth, { toValue: compact ? 68 : 244, useNativeDriver: false, friction: 9, tension: 95 }).start();
  }, [compact, sidebarWidth]);
  useEffect(() => {
    if (!mobile) {
      drawerMountedRef.current = false;
      setDrawerMounted(false);
      drawerProgress.setValue(0);
      backdropProgress.setValue(0);
      return;
    }
    if (mobileOpen) {
      if (!drawerMountedRef.current) { drawerMountedRef.current = true; setDrawerMounted(true); }
      drawerProgress.setValue(0);
      backdropProgress.setValue(0);
      Animated.parallel([
        Animated.spring(drawerProgress, { toValue: 1, useNativeDriver: true, stiffness: 220, damping: 25, mass: 0.9 }),
        Animated.timing(backdropProgress, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]).start();
    } else if (drawerMountedRef.current) {
      Animated.parallel([
        Animated.timing(drawerProgress, { toValue: 0, duration: 230, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
        Animated.timing(backdropProgress, { toValue: 0, duration: 190, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) { drawerMountedRef.current = false; setDrawerMounted(false); }
      });
    }
  }, [mobile, mobileOpen, drawerProgress, backdropProgress]);
  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    AsyncStorage.setItem("snapstudy:sidebar-collapsed", String(next)).catch(() => {});
  };
  const rtl = language === "ar";
  const main: Item[] = [
    { href: "/", icon: "home-outline", label: "home" },
    { href: "/study-hub", icon: "book-outline", label: "studyHub", routes: ["/study-hub", "/study", "/focus", "/planner", "/weak-topics"] },
    { href: "/library", icon: "library-outline", label: language === "sv" ? "Studiepaket" : language === "ar" ? "مجموعات الدراسة" : "Study Sets" },
    { href: "/ai", icon: "sparkles-outline", label: language === "sv" ? "AI-chatt" : language === "ar" ? "محادثة الذكاء الاصطناعي" : "AI Chat" },
    { href: "/ai-lab", icon: "flask-outline", label: language === "sv" ? "AI-labb" : language === "ar" ? "مختبر الذكاء الاصطناعي" : "AI Lab" },
    { href: "/history", icon: "albums-outline", label: "history" },
  ];
  const community: Item[] = [
    { href: "/friends", icon: "people-outline", label: "Friends", routes: ["/friends", "/chat"] },
    { href: "/leaderboard", icon: "trophy-outline", label: "ranks" },
  ];
  const isActive = (item: Item) => path === item.href || !!item.routes?.includes(path) || (item.href === "/account" && ["/account", "/plus", "/credits"].includes(path));
  const label = (key: string) => key === "AI" ? "AI Studio" : ["home", "studyHub", "history", "friends", "ranks", "account"].includes(key) ? t(key as any) : key;
  const renderItem = (item: Item) => {
    const active = isActive(item);
    return (
      <Animated.View key={item.href} style={mobile ? { opacity: drawerProgress, transform: [{ translateX: drawerProgress.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] } : undefined}>
        <Pressable onPress={() => { router.replace(item.href); if (mobile) onMobileClose?.(); }} accessibilityRole="button" accessibilityLabel={label(item.label)} style={[s.item, active && s.activeItem, compact && s.compactItem]}>
          <View style={[s.iconWrap, active && s.activeIcon]}><Ionicons name={item.icon} size={19} color={active ? c.accent : c.subtle} /></View>
          {!compact ? <Text numberOfLines={1} style={[s.itemLabel, { color: active ? c.accent : c.muted }, active && s.activeLabel]}>{label(item.label)}</Text> : null}
          {!compact && active ? <View style={s.activeMark} /> : null}
        </Pressable>
      </Animated.View>
    );
  };

  if (mobile && !drawerMounted) return null;

  return (
    <>
    {mobile ? <Animated.View pointerEvents={mobileOpen ? "auto" : "none"} style={[s.mobileBackdrop, { opacity: backdropProgress }]}><Pressable onPress={onMobileClose} accessibilityRole="button" accessibilityLabel="Close navigation" style={StyleSheet.absoluteFill} /></Animated.View> : null}
    <Animated.View style={[s.sidebar, mobile && s.mobileDrawer, mobile ? { paddingTop: Math.max(safeTop, 34) } : null, { width: mobile ? drawerWidth : sidebarWidth, borderRightColor: c.border, backgroundColor: c.surface, opacity: mobile ? drawerProgress.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) : 1, transform: mobile ? [{ translateX: drawerProgress.interpolate({ inputRange: [0, 1], outputRange: [-drawerWidth - 12, 0] }) }, { scale: drawerProgress.interpolate({ inputRange: [0, 1], outputRange: [0.975, 1] }) }] : undefined }]}>
      <View style={[s.topRow, compact && s.compactTopRow]}>
      <Pressable onPress={() => mobile ? onMobileClose?.() : toggleSidebar()} style={[s.brand, compact && s.compactBrand]}>
        <View style={s.brandMark}><Ionicons name="sparkles" size={18} color="#FFFFFF" /></View>
        {!compact ? <View style={s.brandText}><Text style={[s.brandName, { color: c.text }]}>SnapStudy</Text><Text style={[s.brandBy, { color: c.muted }]}>by OpenMinde AI</Text></View> : null}
      </Pressable>
      <Pressable onPress={() => mobile ? onMobileClose?.() : toggleSidebar()} accessibilityRole="button" accessibilityLabel={mobile ? "Close sidebar" : collapsed ? "Expand sidebar" : "Collapse sidebar"} style={[s.collapseButton, compact && s.compactCollapseButton]}>
        <Ionicons name={mobile ? "close" : collapsed ? "chevron-forward" : "chevron-back"} size={20} color={c.muted} />
      </Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[s.navContent, compact && s.compactNavContent]}>
        {!compact ? <Text style={[s.sectionLabel, { color: c.subtle }]}>{language === "sv" ? "LÄRANDE" : language === "ar" ? "التعلّم" : "LEARNING"}</Text> : null}
        {main.map(renderItem)}
        {!compact ? <Text style={[s.sectionLabel, s.secondSection, { color: c.subtle }]}>{language === "sv" ? "GEMENSKAP" : language === "ar" ? "المجتمع" : "COMMUNITY"}</Text> : null}
        {community.map(renderItem)}
        {!compact ? <DailyAIUsage /> : null}
      </ScrollView>
      <View style={[s.bottom, compact && s.compactBottom]}>
        {renderItem({ href: "/progress", icon: "stats-chart-outline", label: language === "sv" ? "Framsteg" : language === "ar" ? "التقدم" : "Progress" })}
        {renderItem({ href: "/account", icon: "person-circle-outline", label: language === "sv" ? "Profil" : language === "ar" ? "الملف الشخصي" : "Profile" })}
      </View>
      {!compact && <Text style={[s.footer, { color: c.subtle }]}>OPENMINDE AI  ·  STUDY BETTER</Text>}
    </Animated.View>
    </>
  );
}

const s = StyleSheet.create({
  sidebar: { height: "100%", borderRightWidth: 1, paddingTop: 12, paddingBottom: 12, flexShrink: 0, overflow: "hidden", zIndex: 20 },
  mobileDrawer: { position: "absolute", left: 0, top: 0, bottom: 0, zIndex: 21, elevation: 21, paddingTop: 34, paddingBottom: 16, shadowColor: "#000", shadowOpacity: 0.24, shadowRadius: 24, shadowOffset: { width: 6, height: 0 }, borderTopRightRadius: 22, borderBottomRightRadius: 22 },
  mobileBackdrop: { position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(4,14,24,0.48)", zIndex: 20 },
  topRow: { minHeight: 58, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingRight: 10, marginBottom: 18 },
  compactTopRow: { minHeight: 88, flexDirection: "column", justifyContent: "center", alignItems: "center", paddingRight: 0, gap: 7, marginBottom: 10 },
  collapseButton: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(120,145,163,0.10)" },
  compactCollapseButton: { width: 30, height: 30 },
  brand: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 19, marginBottom: 0 },
  compactBrand: { justifyContent: "center", paddingHorizontal: 0 },
  brandMark: { width: 35, height: 35, borderRadius: 11, backgroundColor: "#167FA6", alignItems: "center", justifyContent: "center" },
  brandText: { gap: 1 },
  brandName: { color: "#102B50", fontSize: 16, fontWeight: "900", letterSpacing: -0.5 },
  brandBy: { color: "#7891A3", fontSize: 8, fontWeight: "800", letterSpacing: 0.6 },
  navContent: { paddingHorizontal: 10, paddingBottom: 12, gap: 4 },
  compactNavContent: { alignItems: "center", paddingHorizontal: 0, paddingBottom: 8, gap: 5 },
  sectionLabel: { color: "#7891A3", fontSize: 9, fontWeight: "900", letterSpacing: 1.2, paddingHorizontal: 11, marginBottom: 7, marginTop: 2 },
  secondSection: { marginTop: 21 },
  item: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 11, borderRadius: 11, position: "relative" },
  compactItem: { width: 48, minHeight: 44, alignSelf: "center", justifyContent: "center", paddingHorizontal: 0 },
  activeItem: { backgroundColor: "rgba(32,191,192,0.10)" },
  iconWrap: { width: 27, height: 27, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  activeIcon: { backgroundColor: "rgba(32,191,192,0.14)" },
  itemLabel: { color: "#526D82", fontSize: 12, fontWeight: "700", flex: 1 },
  activeLabel: { color: "#167FA6", fontWeight: "900" },
  activeMark: { width: 3, height: 19, borderRadius: 3, backgroundColor: "#20BFC0", position: "absolute", right: 0 },
  bottom: { paddingHorizontal: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(120,145,163,0.18)", gap: 4 },
  compactBottom: { alignItems: "center", paddingHorizontal: 0, paddingTop: 8, gap: 5 },
  footer: { color: "#9AAEBC", fontSize: 8, fontWeight: "800", letterSpacing: 0.8, paddingHorizontal: 19, paddingTop: 12 },
});

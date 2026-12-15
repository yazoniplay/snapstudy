import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LocalizedText as Text } from "./LocalizedText";
import { springTo, useReducedMotion } from "../lib/motion";
import { useTheme } from "../lib/theme";

export type SlidingTab<T extends string> = { key: T; label: string; icon?: ComponentProps<typeof Ionicons>["name"] };

type Props<T extends string> = {
  tabs: SlidingTab<T>[];
  active: T;
  onPress: (key: T) => void;
  accessibilityLabel?: string;
};

const TRACK_PAD = 4;
const EDGE_PEEK = 24;

/**
 * Scrollable tab bar with a thumb that slides and resizes to the active tab, and scrolls the active
 * tab into view. For navigation with too many options to share a fixed width (see SegmentedControl).
 */
export default function SlidingTabs<T extends string>({ tabs, active, onPress, accessibilityLabel }: Props<T>) {
  const { colors: c } = useTheme();
  const reduced = useReducedMotion();
  const scroll = useRef<ScrollView>(null);
  const viewport = useRef(0);
  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const left = useRef(new Animated.Value(0)).current;
  const width = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  const target = layouts[active];

  const measure = useCallback((key: string) => (event: LayoutChangeEvent) => {
    const { x, width: w } = event.nativeEvent.layout;
    setLayouts(previous => (previous[key]?.x === x && previous[key]?.width === w ? previous : { ...previous, [key]: { x, width: w } }));
  }, []);

  useEffect(() => {
    if (!target) return;
    if (!placed.current || reduced) {
      left.setValue(target.x);
      width.setValue(target.width);
      placed.current = true;
    } else {
      // Left and width are layout properties, so these springs run on the JS driver.
      springTo(left, target.x, "snappy", { useNativeDriver: false }).start();
      springTo(width, target.width, "snappy", { useNativeDriver: false }).start();
    }
    const from = Math.max(0, target.x - EDGE_PEEK);
    scroll.current?.scrollTo({ x: from, animated: !reduced });
  }, [target?.x, target?.width, reduced, left, width]);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={event => { viewport.current = event.nativeEvent.layout.width; }}
      contentContainerStyle={styles.content}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      <View style={[styles.track, { backgroundColor: c.surface, borderColor: c.border }]}>
        {target ? <Animated.View pointerEvents="none" style={[styles.thumb, { backgroundColor: c.accent, left, width }]} /> : null}
        {tabs.map(tab => {
          const selected = tab.key === active;
          return (
            <Pressable key={tab.key} onLayout={measure(tab.key)} onPress={() => onPress(tab.key)} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected }} style={styles.tab}>
              {tab.icon ? <Ionicons name={tab.icon} size={16} color={selected ? c.onAccent : c.muted} /> : null}
              <Text style={[styles.label, { color: selected ? c.onAccent : c.muted }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 15 },
  track: { flexDirection: "row", alignItems: "center", gap: 2, padding: TRACK_PAD, borderRadius: 18, borderWidth: 1 },
  thumb: { position: "absolute", top: TRACK_PAD, bottom: TRACK_PAD, borderRadius: 14 },
  tab: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 14 },
  label: { fontSize: 12, fontWeight: "800" },
});

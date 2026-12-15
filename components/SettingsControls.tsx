import { Children, useEffect, useRef, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LocalizedText as Text } from "./LocalizedText";
import SpringPressable from "./SpringPressable";
import { springTo, useReducedMotion } from "../lib/motion";
import { useTheme } from "../lib/theme";
import { useState } from "react";

const TRACK_WIDTH = 51;
const TRACK_HEIGHT = 31;
const THUMB = 27;
const THUMB_INSET = 2;

type SwitchRowProps = {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
};

/** A labelled on/off row. The thumb springs across; the track cross-fades to the accent color. */
export function SwitchRow({ label, description, value, onValueChange, disabled }: SwitchRowProps) {
  const { colors: c } = useTheme();
  const reduced = useReducedMotion();
  const position = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { position.setValue(value ? 1 : 0); return; }
    springTo(position, value ? 1 : 0, "snappy").start();
  }, [value, reduced, position]);

  return (
    <SpringPressable
      onPress={() => onValueChange(!value)}
      disabled={disabled}
      pressScale={0.99}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      style={[rowStyle.row, disabled && { opacity: 0.5 }]}
    >
      <View style={rowStyle.copy}>
        <Text style={[rowStyle.label, { color: c.text }]}>{label}</Text>
        {description ? <Text style={[rowStyle.description, { color: c.muted }]}>{description}</Text> : null}
      </View>
      <View style={[rowStyle.track, { backgroundColor: c.border }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.accent, opacity: position }]} />
        <Animated.View
          style={[
            rowStyle.thumb,
            { transform: [{ translateX: position.interpolate({ inputRange: [0, 1], outputRange: [0, TRACK_WIDTH - THUMB - THUMB_INSET * 2] }) }] },
          ]}
        />
      </View>
    </SpringPressable>
  );
}

type LinkRowProps = {
  label: string;
  onPress: () => void;
  tone?: "default" | "danger";
  disabled?: boolean;
  /** Shows a chevron, for rows that open another screen. */
  chevron?: boolean;
};

/** A tappable row for navigation or a one-off action. */
export function LinkRow({ label, onPress, tone = "default", disabled, chevron }: LinkRowProps) {
  const { colors: c } = useTheme();
  const color = tone === "danger" ? c.danger : c.text;
  return (
    <SpringPressable onPress={onPress} disabled={disabled} pressScale={0.99} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} style={[rowStyle.row, disabled && { opacity: 0.45 }]}>
      <Text style={[rowStyle.label, { color, flex: 1 }]}>{label}</Text>
      {chevron ? <Ionicons name="chevron-forward" size={17} color={c.subtle} /> : null}
    </SpringPressable>
  );
}

type SegmentedProps<T extends string | number> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  accessibilityLabel?: string;
};

const SEGMENT_PAD = 3;

/** Equal-width options with one thumb that slides under the selected label. Best for 2 to 5 short options. */
export function SegmentedControl<T extends string | number>({ options, value, onChange, accessibilityLabel }: SegmentedProps<T>) {
  const { colors: c } = useTheme();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex(option => option.value === value));
  const position = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    if (reduced) { position.setValue(index); return; }
    springTo(position, index, "snappy").start();
  }, [index, reduced, position]);
  const segment = width > 0 ? (width - SEGMENT_PAD * 2) / options.length : 0;

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={[segmentStyle.track, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}
    >
      {segment > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            segmentStyle.thumb,
            { width: segment, backgroundColor: c.surface, borderColor: c.border, transform: [{ translateX: position.interpolate({ inputRange: options.map((_, i) => i), outputRange: options.map((_, i) => i * segment) }) }] },
          ]}
        />
      ) : null}
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable key={String(option.value)} onPress={() => onChange(option.value)} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{ selected }} style={segmentStyle.option}>
            <Text numberOfLines={1} style={[segmentStyle.label, { color: selected ? c.text : c.muted, fontWeight: selected ? "700" : "600" }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type GroupProps = { title?: string; footer?: string; children: ReactNode };

/** Rows on one rounded surface with hairline dividers, an optional title above and explanation below. */
export function SettingsGroup({ title, footer, children }: GroupProps) {
  const { colors: c } = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={groupStyle.wrap}>
      {title ? <Text style={[groupStyle.title, { color: c.muted }]}>{title}</Text> : null}
      <View style={[groupStyle.surface, { backgroundColor: c.surface }]}>
        {rows.map((row, index) => (
          <View key={index} style={index > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border } : undefined}>{row}</View>
        ))}
      </View>
      {footer ? <Text style={[groupStyle.footer, { color: c.muted }]}>{footer}</Text> : null}
    </View>
  );
}

const rowStyle = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56, paddingHorizontal: 16, paddingVertical: 12 },
  copy: { flex: 1 },
  label: { fontSize: 15, fontWeight: "600" },
  description: { fontSize: 12.5, lineHeight: 17, marginTop: 2 },
  track: { width: TRACK_WIDTH, height: TRACK_HEIGHT, borderRadius: TRACK_HEIGHT / 2, overflow: "hidden", justifyContent: "center", paddingHorizontal: THUMB_INSET },
  thumb: { width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: "#FFFFFF", shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
});

const segmentStyle = StyleSheet.create({
  track: { flexDirection: "row", borderRadius: 12, borderWidth: 1, padding: SEGMENT_PAD, marginTop: 12 },
  thumb: { position: "absolute", top: SEGMENT_PAD, bottom: SEGMENT_PAD, left: SEGMENT_PAD, borderRadius: 9, borderWidth: StyleSheet.hairlineWidth, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  option: { flex: 1, minHeight: 38, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  label: { fontSize: 13 },
});

const groupStyle = StyleSheet.create({
  wrap: { marginBottom: 20 },
  title: { fontSize: 13, fontWeight: "600", marginBottom: 8, marginLeft: 4 },
  surface: { borderRadius: 16, overflow: "hidden" },
  footer: { fontSize: 12.5, lineHeight: 18, marginTop: 8, marginHorizontal: 4 },
});

import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, View } from "react-native";

export default function SnapStudyMark({ size = 32 }: { size?: number }) {
  return (
    <View style={[styles.mark, { width: size, height: size, borderRadius: size * 0.32 }]}>
      <Ionicons name="book-outline" size={size * 0.57} color="#FFFFFF" />
      <View style={[styles.spark, { width: size * 0.18, height: size * 0.18, borderRadius: size }]} />
      <View style={[styles.glint, { width: size * 0.11, height: size * 0.11, borderRadius: size }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: "#167FA6",
    borderWidth: 1,
    borderColor: "#20BFC0",
    shadowColor: "#167FA6",
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  spark: { position: "absolute", right: "16%", top: "16%", backgroundColor: "#A8E5F2", opacity: 0.95 },
  glint: { position: "absolute", left: "18%", bottom: "18%", backgroundColor: "rgba(255,255,255,0.62)" },
});

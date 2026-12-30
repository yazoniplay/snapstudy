import { Image } from "react-native";

const LOGO = require("../assets/logo.png");

export default function SnapStudyMark({ size = 32 }: { size?: number }) {
  return <Image source={LOGO} style={{ width: size, height: size }} accessibilityLabel="SnapStudy logo" />;
}

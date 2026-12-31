// Register native widget tasks before Expo Router starts its app runtime.
// This is required for Android's cold-start/headless widget process.
import "./widgets/register";
import "expo-router/entry";

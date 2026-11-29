// app.config.js
import { Colors } from './src/constants/theme';

export default {
  expo: {
    name: "daily_grimoire",
    slug: "daily_grimoire",
    version: "1.0.0",
    orientation: "portrait",
    userInterfaceStyle: "dark",
    newArchEnabled: true,
    splash: {
      resizeMode: "contain",
      backgroundColor: Colors.obsidian.base, // Single source of truth from theme.js
    },
    plugins: [
      "expo-router",
      "expo-font"
    ],
    scheme: "daily_grimoire"
  }
};
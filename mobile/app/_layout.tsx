import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { colors } from "../src/theme";
import { ToastProvider } from "../src/toast";

export default function RootLayout() {
  return (
    <ToastProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
    </ToastProvider>
  );
}

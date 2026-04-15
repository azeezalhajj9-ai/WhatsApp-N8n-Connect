import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import type { ConnectionStatus } from "@/context/AppContext";

interface Props {
  status: ConnectionStatus;
  small?: boolean;
}

export function StatusBadge({ status, small = false }: Props) {
  const colors = useColors();

  const config = {
    connected: { label: "Connected", color: colors.online, bg: `${colors.online}22` },
    connecting: { label: "Connecting...", color: colors.connecting, bg: `${colors.connecting}22` },
    qr_ready: { label: "Scan QR", color: colors.info, bg: `${colors.info}22` },
    disconnected: { label: "Offline", color: colors.offline, bg: `${colors.offline}22` },
  };

  const { label, color, bg } = config[status];

  return (
    <View style={[styles.badge, { backgroundColor: bg }, small && styles.small]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color }, small && styles.smallText]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
    gap: 6,
  },
  small: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  smallText: {
    fontSize: 11,
  },
});

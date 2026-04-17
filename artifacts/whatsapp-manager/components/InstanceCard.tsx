import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import type { WhatsAppInstance } from "@/context/AppContext";
import { StatusBadge } from "./StatusBadge";

interface Props {
  instance: WhatsAppInstance;
  onPress: () => void;
  /** kept for API compatibility but no longer renders a trash button — deletion is in the detail sheet */
  onDelete?: () => void;
}

export function InstanceCard({ instance, onPress }: Props) {
  const colors = useColors();
  const isConnected = instance.status === "connected";

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      {/* Avatar */}
      <View
        style={[
          styles.avatar,
          {
            backgroundColor: isConnected
              ? `${colors.primary}22`
              : `${colors.mutedForeground}18`,
          },
        ]}
      >
        <Feather
          name="smartphone"
          size={22}
          color={isConnected ? colors.primary : colors.mutedForeground}
        />
      </View>

      {/* Info */}
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
          {instance.name}
        </Text>
        {instance.phone ? (
          <Text style={[styles.phone, { color: colors.mutedForeground }]}>
            {instance.phone}
          </Text>
        ) : null}
        <View style={styles.statusRow}>
          <StatusBadge status={instance.status} small />
        </View>
      </View>

      {/* Chevron — signals "tap for details" */}
      <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 14,
    marginBottom: 12,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  info: {
    flex: 1,
    gap: 3,
  },
  name: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  phone: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  statusRow: {
    marginTop: 2,
  },
});

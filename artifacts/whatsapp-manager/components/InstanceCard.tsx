import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import type { WhatsAppInstance } from "@/context/AppContext";
import { StatusBadge } from "./StatusBadge";

interface Props {
  instance: WhatsAppInstance;
  onPress: () => void;
  onDelete: () => void;
}

export function InstanceCard({ instance, onPress, onDelete }: Props) {
  const colors = useColors();

  const handleDelete = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onDelete();
  };

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={[styles.avatar, { backgroundColor: `${colors.primary}22` }]}>
        <Feather name="smartphone" size={22} color={colors.primary} />
      </View>
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
          {instance.name}
        </Text>
        {instance.phone ? (
          <Text style={[styles.phone, { color: colors.mutedForeground }]}>{instance.phone}</Text>
        ) : null}
        <View style={styles.statusRow}>
          <StatusBadge status={instance.status} small />
        </View>
      </View>
      <TouchableOpacity
        style={[styles.deleteBtn, { backgroundColor: `${colors.destructive}15` }]}
        onPress={handleDelete}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Feather name="trash-2" size={16} color={colors.destructive} />
      </TouchableOpacity>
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
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
});

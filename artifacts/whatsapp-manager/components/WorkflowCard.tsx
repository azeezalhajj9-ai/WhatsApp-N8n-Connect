import { Feather } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import * as Haptics from "expo-haptics";
import React from "react";
import { StyleSheet, Switch, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import type { N8NWorkflow } from "@/context/AppContext";

type FeatherName = ComponentProps<typeof Feather>["name"];
const ICON_MAP: Record<string, FeatherName> = {
  shield: "shield",
  "message-square": "message-square",
  radio: "radio",
  users: "users",
  cpu: "cpu",
  target: "target",
  zap: "zap",
  settings: "settings",
  link: "link",
};
function getIcon(name: string): FeatherName {
  return ICON_MAP[name] ?? "zap";
}

interface Props {
  workflow: N8NWorkflow;
  onPress: () => void;
  onToggle: (active: boolean) => void;
}

const categoryColors: Record<string, string> = {
  Moderation: "#58a6ff",
  Automation: "#25D366",
  Marketing: "#d29922",
  Integration: "#bc8cff",
  AI: "#ff7b72",
};

export function WorkflowCard({ workflow, onPress, onToggle }: Props) {
  const colors = useColors();
  const catColor = categoryColors[workflow.category] ?? colors.primary;

  const handleToggle = (val: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onToggle(val);
  };

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.78}
    >
      <View style={styles.header}>
        <View style={[styles.iconWrap, { backgroundColor: `${catColor}22` }]}>
          <Feather name={getIcon(workflow.icon)} size={20} color={catColor} />
        </View>
        <View style={styles.titleBlock}>
          <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
            {workflow.name}
          </Text>
          <View style={[styles.catBadge, { backgroundColor: `${catColor}18` }]}>
            <Text style={[styles.catText, { color: catColor }]}>{workflow.category}</Text>
          </View>
        </View>
        <Switch
          value={workflow.active}
          onValueChange={handleToggle}
          trackColor={{ false: colors.border, true: `${colors.primary}88` }}
          thumbColor={workflow.active ? colors.primary : colors.mutedForeground}
          ios_backgroundColor={colors.border}
        />
      </View>
      <Text style={[styles.desc, { color: colors.mutedForeground }]} numberOfLines={2}>
        {workflow.description}
      </Text>
      {workflow.instanceId ? (
        <View style={styles.footer}>
          <Feather name="link" size={12} color={colors.mutedForeground} />
          <Text style={[styles.linked, { color: colors.mutedForeground }]}>Connected to instance</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
    marginBottom: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  titleBlock: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  catBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  catText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  desc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 19,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 2,
  },
  linked: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
});

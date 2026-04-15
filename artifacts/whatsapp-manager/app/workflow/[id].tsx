import { Feather } from "@expo/vector-icons";
import type { ComponentProps } from "react";

type FeatherName = ComponentProps<typeof Feather>["name"];
const ICON_MAP: Record<string, FeatherName> = {
  shield: "shield",
  "message-square": "message-square",
  radio: "radio",
  users: "users",
  cpu: "cpu",
  target: "target",
  zap: "zap",
};
function getIcon(name: string): FeatherName {
  return ICON_MAP[name] ?? "zap";
}
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

const categoryColors: Record<string, string> = {
  Moderation: "#58a6ff",
  Automation: "#25D366",
  Marketing: "#d29922",
  Integration: "#bc8cff",
  AI: "#ff7b72",
};

export default function WorkflowDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { workflows, updateWorkflow, instances, settings } = useApp();

  const workflow = workflows.find((w) => w.id === id);
  const [localSettings, setLocalSettings] = useState<Record<string, string | boolean | number>>(
    workflow?.settings ?? {}
  );
  const [saved, setSaved] = useState(false);

  if (!workflow) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <Text style={[styles.notFound, { color: colors.mutedForeground }]}>Workflow not found</Text>
      </View>
    );
  }

  const catColor = categoryColors[workflow.category] ?? colors.primary;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const handleSave = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    updateWorkflow(id!, { settings: localSettings });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleToggle = (active: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (active && !workflow.instanceId) {
      Alert.alert(
        "No Instance",
        "Connect this workflow to a WhatsApp instance first.",
        [{ text: "OK" }]
      );
      return;
    }
    updateWorkflow(id!, { active });
  };

  const handleLinkInstance = () => {
    if (instances.length === 0) {
      Alert.alert("No Instances", "Add a WhatsApp instance first from the home screen.");
      return;
    }
    Alert.alert(
      "Link Instance",
      "Choose a WhatsApp instance:",
      instances.map((inst) => ({
        text: `${inst.name} (${inst.status})`,
        onPress: () => updateWorkflow(id!, { instanceId: inst.id }),
      })).concat([{ text: "Cancel", onPress: () => {}, style: "cancel" } as any])
    );
  };

  const handleTrigger = async () => {
    if (!settings.n8nUrl || !settings.n8nApiKey) {
      Alert.alert("n8n Not Configured", "Please set up your n8n URL and API key in Settings.");
      return;
    }
    if (!workflow.webhookUrl) {
      Alert.alert("No Webhook", "This workflow does not have a webhook URL set. Configure one in settings.");
      return;
    }
    try {
      const res = await fetch(workflow.webhookUrl, { method: "POST" });
      if (res.ok) {
        Alert.alert("Success", "Workflow triggered successfully!");
      } else {
        Alert.alert("Error", `Webhook responded with ${res.status}`);
      }
    } catch (e) {
      Alert.alert("Error", "Could not reach the webhook URL.");
    }
  };

  const renderSettingField = (key: string, value: string | boolean | number) => {
    if (typeof value === "boolean") {
      return (
        <View key={key} style={[styles.settingRow, { borderColor: colors.border }]}>
          <Text style={[styles.settingKey, { color: colors.foreground }]}>
            {key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}
          </Text>
          <Switch
            value={localSettings[key] as boolean}
            onValueChange={(v) => setLocalSettings((p) => ({ ...p, [key]: v }))}
            trackColor={{ false: colors.border, true: `${colors.primary}88` }}
            thumbColor={localSettings[key] ? colors.primary : colors.mutedForeground}
            ios_backgroundColor={colors.border}
          />
        </View>
      );
    }
    return (
      <View key={key} style={styles.settingField}>
        <Text style={[styles.settingKey, { color: colors.mutedForeground }]}>
          {key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}
        </Text>
        <TextInput
          style={[styles.settingInput, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
          value={String(localSettings[key] ?? value)}
          onChangeText={(v) => setLocalSettings((p) => ({ ...p, [key]: typeof value === "number" ? Number(v) || 0 : v }))}
          keyboardType={typeof value === "number" ? "numeric" : "default"}
          autoCapitalize="none"
        />
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 16 }]}>
        <TouchableOpacity
          style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => router.back()}
        >
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
          {workflow.name}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 40 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Card */}
        <View style={[styles.heroCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.heroIcon, { backgroundColor: `${catColor}22` }]}>
            <Feather name={getIcon(workflow.icon)} size={30} color={catColor} />
          </View>
          <Text style={[styles.heroTitle, { color: colors.foreground }]}>{workflow.name}</Text>
          <Text style={[styles.heroDesc, { color: colors.mutedForeground }]}>{workflow.description}</Text>
          <View style={[styles.catBadge, { backgroundColor: `${catColor}18` }]}>
            <Text style={[styles.catText, { color: catColor }]}>{workflow.category}</Text>
          </View>
        </View>

        {/* Toggle */}
        <View style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.rowLeft}>
            <Feather name="power" size={18} color={workflow.active ? colors.primary : colors.mutedForeground} />
            <View>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>Workflow Active</Text>
              <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                {workflow.active ? "Running and processing messages" : "Paused"}
              </Text>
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

        {/* Linked Instance */}
        <TouchableOpacity
          style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={handleLinkInstance}
        >
          <View style={styles.rowLeft}>
            <Feather name="smartphone" size={18} color={workflow.instanceId ? colors.primary : colors.mutedForeground} />
            <View>
              <Text style={[styles.rowTitle, { color: colors.foreground }]}>WhatsApp Instance</Text>
              <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                {workflow.instanceId
                  ? `Linked: ${instances.find((i) => i.id === workflow.instanceId)?.name ?? workflow.instanceId}`
                  : "Tap to link an instance"}
              </Text>
            </View>
          </View>
          <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
        </TouchableOpacity>

        {/* Webhook URL */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Webhook URL</Text>
          <Text style={[styles.sectionDesc, { color: colors.mutedForeground }]}>
            Paste your n8n webhook trigger URL here to connect this workflow.
          </Text>
          <TextInput
            style={[styles.settingInput, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
            placeholder="https://your-n8n.com/webhook/..."
            placeholderTextColor={colors.mutedForeground}
            value={workflow.webhookUrl ?? ""}
            onChangeText={(v) => updateWorkflow(id!, { webhookUrl: v })}
            autoCapitalize="none"
            keyboardType="url"
          />
          <TouchableOpacity
            style={[styles.triggerBtn, { borderColor: colors.info }]}
            onPress={handleTrigger}
          >
            <Feather name="send" size={14} color={colors.info} />
            <Text style={[styles.triggerText, { color: colors.info }]}>Trigger Workflow</Text>
          </TouchableOpacity>
        </View>

        {/* Settings */}
        {Object.keys(localSettings).length > 0 && (
          <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Configuration</Text>
            {Object.entries(localSettings).map(([k, v]) => renderSettingField(k, v))}
          </View>
        )}

        {/* Save */}
        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: saved ? colors.success : colors.primary }]}
          onPress={handleSave}
        >
          <Feather name={saved ? "check" : "save"} size={18} color={colors.primaryForeground} />
          <Text style={[styles.saveBtnText, { color: colors.primaryForeground }]}>
            {saved ? "Saved!" : "Save Changes"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  notFound: { flex: 1, textAlign: "center", marginTop: 100, fontSize: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
    textAlign: "center",
  },
  content: {
    paddingHorizontal: 20,
    gap: 12,
  },
  heroCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  heroDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
    maxWidth: 280,
  },
  catBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  catText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
  },
  rowSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  section: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  sectionDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 19,
    marginTop: -4,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  settingField: {
    gap: 6,
  },
  settingKey: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  settingInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  triggerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  triggerText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 4,
  },
  saveBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
});

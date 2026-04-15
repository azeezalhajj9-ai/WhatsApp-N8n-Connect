import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  secret?: boolean;
  hint?: string;
}

function SettingField({ label, value, onChange, placeholder, secret, hint }: FieldProps) {
  const colors = useColors();
  const [showSecret, setShowSecret] = useState(false);

  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: colors.input,
              color: colors.foreground,
              borderColor: colors.border,
              flex: 1,
            },
          ]}
          placeholder={placeholder}
          placeholderTextColor={colors.mutedForeground}
          value={value}
          onChangeText={onChange}
          secureTextEntry={secret && !showSecret}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType={secret ? "default" : "url"}
        />
        {secret && (
          <TouchableOpacity
            style={[styles.eyeBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => setShowSecret((v) => !v)}
          >
            <Feather name={showSecret ? "eye-off" : "eye"} size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      </View>
      {hint ? <Text style={[styles.hint, { color: colors.mutedForeground }]}>{hint}</Text> : null}
    </View>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings, updateSettings } = useApp();
  const [local, setLocal] = useState({ ...settings });
  const [saved, setSaved] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const handleSave = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await updateSettings(local);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const testEvolution = async () => {
    if (!local.evolutionApiUrl || !local.evolutionApiKey) {
      Alert.alert("Missing Config", "Please fill in the Evolution API URL and key.");
      return;
    }
    try {
      const base = local.evolutionApiUrl.replace(/\/$/, "");
      const res = await fetch(`${base}/instance/fetchInstances`, {
        headers: { apikey: local.evolutionApiKey },
      });
      if (res.ok) {
        Alert.alert("Success", "Evolution API connection is working!");
      } else {
        Alert.alert("Error", `API responded with status ${res.status}`);
      }
    } catch (e) {
      Alert.alert("Connection Failed", "Could not reach Evolution API. Check URL and key.");
    }
  };

  const testN8n = async () => {
    if (!local.n8nUrl || !local.n8nApiKey) {
      Alert.alert("Missing Config", "Please fill in the n8n URL and API key.");
      return;
    }
    try {
      const base = local.n8nUrl.replace(/\/$/, "");
      const res = await fetch(`${base}/api/v1/workflows`, {
        headers: { "X-N8N-API-KEY": local.n8nApiKey },
      });
      if (res.ok) {
        Alert.alert("Success", "n8n connection is working!");
      } else {
        Alert.alert("Error", `n8n responded with status ${res.status}`);
      }
    } catch (e) {
      Alert.alert("Connection Failed", "Could not reach n8n. Check URL and key.");
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 16 }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Settings</Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Evolution API Section */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIcon, { backgroundColor: `${colors.primary}22` }]}>
              <Feather name="zap" size={18} color={colors.primary} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Evolution API</Text>
          </View>
          <Text style={[styles.sectionDesc, { color: colors.mutedForeground }]}>
            Connect to your Evolution API instance to manage WhatsApp connections.
          </Text>

          <SettingField
            label="API URL"
            value={local.evolutionApiUrl}
            onChange={(v) => setLocal((p) => ({ ...p, evolutionApiUrl: v }))}
            placeholder="https://your-evolution-api.com"
            hint="The base URL of your Evolution API server"
          />
          <SettingField
            label="API Key"
            value={local.evolutionApiKey}
            onChange={(v) => setLocal((p) => ({ ...p, evolutionApiKey: v }))}
            placeholder="your-api-key"
            secret
          />

          <TouchableOpacity
            style={[styles.testBtn, { borderColor: colors.primary }]}
            onPress={testEvolution}
          >
            <Feather name="activity" size={14} color={colors.primary} />
            <Text style={[styles.testBtnText, { color: colors.primary }]}>Test Connection</Text>
          </TouchableOpacity>
        </View>

        {/* n8n Section */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIcon, { backgroundColor: `${colors.info}22` }]}>
              <Feather name="git-branch" size={18} color={colors.info} />
            </View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>n8n Workflows</Text>
          </View>
          <Text style={[styles.sectionDesc, { color: colors.mutedForeground }]}>
            Connect to your n8n instance to trigger and manage automation workflows.
          </Text>

          <SettingField
            label="n8n URL"
            value={local.n8nUrl}
            onChange={(v) => setLocal((p) => ({ ...p, n8nUrl: v }))}
            placeholder="https://your-n8n.com"
            hint="The base URL of your n8n instance"
          />
          <SettingField
            label="n8n API Key"
            value={local.n8nApiKey}
            onChange={(v) => setLocal((p) => ({ ...p, n8nApiKey: v }))}
            placeholder="your-n8n-api-key"
            secret
          />

          <TouchableOpacity
            style={[styles.testBtn, { borderColor: colors.info }]}
            onPress={testN8n}
          >
            <Feather name="activity" size={14} color={colors.info} />
            <Text style={[styles.testBtnText, { color: colors.info }]}>Test Connection</Text>
          </TouchableOpacity>
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[
            styles.saveBtn,
            { backgroundColor: saved ? colors.success : colors.primary },
          ]}
          onPress={handleSave}
        >
          <Feather name={saved ? "check" : "save"} size={18} color={colors.primaryForeground} />
          <Text style={[styles.saveBtnText, { color: colors.primaryForeground }]}>
            {saved ? "Saved!" : "Save Settings"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
  },
  content: {
    paddingHorizontal: 20,
    gap: 16,
  },
  section: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
  },
  sectionDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 19,
    marginTop: -6,
  },
  fieldWrap: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  inputRow: {
    flexDirection: "row",
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  eyeBtn: {
    width: 46,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  hint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  testBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    alignSelf: "flex-start",
    marginTop: 2,
  },
  testBtnText: {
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

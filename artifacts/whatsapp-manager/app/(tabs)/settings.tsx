import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  ActivityIndicator,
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
  const { settings, updateSettings, syncStatus, fetchEvolutionInstances, fetchN8nWorkflows } = useApp();
  const [local, setLocal] = useState({ ...settings });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const evolutionReady = !!(local.evolutionApiUrl && local.evolutionApiKey);
  const n8nReady = !!(local.n8nUrl && local.n8nApiKey);

  const handleSave = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSaving(true);
    await updateSettings(local);
    setSaved(true);
    setSaving(false);
    setTimeout(() => setSaved(false), 3000);

    // Auto-fetch after saving if credentials are present
    const promises: Promise<void>[] = [];
    if (local.evolutionApiUrl && local.evolutionApiKey) {
      promises.push(fetchEvolutionInstances(local.evolutionApiUrl, local.evolutionApiKey));
    }
    if (local.n8nUrl && local.n8nApiKey) {
      promises.push(fetchN8nWorkflows(local.n8nUrl, local.n8nApiKey));
    }
    await Promise.all(promises);
  };

  const handleSyncEvolution = async () => {
    if (!evolutionReady) {
      Alert.alert("Missing Config", "Fill in the Evolution API URL and key first.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await fetchEvolutionInstances(local.evolutionApiUrl, local.evolutionApiKey);
  };

  const handleSyncN8n = async () => {
    if (!n8nReady) {
      Alert.alert("Missing Config", "Fill in the n8n URL and API key first.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await fetchN8nWorkflows(local.n8nUrl, local.n8nApiKey);
  };

  const evState = syncStatus.evolution;
  const n8State = syncStatus.n8n;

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
        {/* ── Evolution API ─────────────────────────── */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIcon, { backgroundColor: `${colors.primary}22` }]}>
              <Feather name="zap" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Evolution API</Text>
              <Text style={[styles.sectionDesc, { color: colors.mutedForeground }]}>
                Connect to manage WhatsApp instances.
              </Text>
            </View>
          </View>

          <SettingField
            label="API URL"
            value={local.evolutionApiUrl}
            onChange={(v) => setLocal((p) => ({ ...p, evolutionApiUrl: v }))}
            placeholder="https://your-evolution-api.com"
            hint="Base URL of your Evolution API server"
          />
          <SettingField
            label="API Key"
            value={local.evolutionApiKey}
            onChange={(v) => setLocal((p) => ({ ...p, evolutionApiKey: v }))}
            placeholder="your-api-key"
            secret
          />

          {/* Sync status banner */}
          {evState !== "idle" && (
            <SyncBanner
              state={evState}
              loadingText="Fetching instances..."
              successText={`${syncStatus.evolutionCount ?? 0} instance${(syncStatus.evolutionCount ?? 0) !== 1 ? "s" : ""} fetched`}
              errorText={syncStatus.evolutionError}
              colors={colors}
            />
          )}

          <TouchableOpacity
            style={[
              styles.actionBtn,
              { borderColor: colors.primary, opacity: evolutionReady ? 1 : 0.45 },
            ]}
            onPress={handleSyncEvolution}
            disabled={evState === "loading"}
          >
            {evState === "loading" ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Feather name="refresh-cw" size={14} color={colors.primary} />
            )}
            <Text style={[styles.actionBtnText, { color: colors.primary }]}>
              {evState === "loading" ? "Fetching..." : "Fetch Instances"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── n8n ───────────────────────────────────── */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIcon, { backgroundColor: `${colors.info}22` }]}>
              <Feather name="git-branch" size={18} color={colors.info} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>n8n Workflows</Text>
              <Text style={[styles.sectionDesc, { color: colors.mutedForeground }]}>
                Import workflows from your n8n instance.
              </Text>
            </View>
          </View>

          <SettingField
            label="n8n URL"
            value={local.n8nUrl}
            onChange={(v) => setLocal((p) => ({ ...p, n8nUrl: v }))}
            placeholder="https://your-n8n.com"
            hint="Base URL of your n8n instance"
          />
          <SettingField
            label="n8n API Key"
            value={local.n8nApiKey}
            onChange={(v) => setLocal((p) => ({ ...p, n8nApiKey: v }))}
            placeholder="your-n8n-api-key"
            secret
          />

          {n8State !== "idle" && (
            <SyncBanner
              state={n8State}
              loadingText="Fetching workflows..."
              successText={`${syncStatus.n8nCount ?? 0} workflow${(syncStatus.n8nCount ?? 0) !== 1 ? "s" : ""} imported`}
              errorText={syncStatus.n8nError}
              colors={colors}
            />
          )}

          <TouchableOpacity
            style={[
              styles.actionBtn,
              { borderColor: colors.info, opacity: n8nReady ? 1 : 0.45 },
            ]}
            onPress={handleSyncN8n}
            disabled={n8State === "loading"}
          >
            {n8State === "loading" ? (
              <ActivityIndicator size="small" color={colors.info} />
            ) : (
              <Feather name="refresh-cw" size={14} color={colors.info} />
            )}
            <Text style={[styles.actionBtnText, { color: colors.info }]}>
              {n8State === "loading" ? "Fetching..." : "Fetch Workflows"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Save ─────────────────────────────────── */}
        <TouchableOpacity
          style={[
            styles.saveBtn,
            {
              backgroundColor: saved ? colors.success : colors.primary,
              opacity: saving ? 0.7 : 1,
            },
          ]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.primaryForeground} />
          ) : (
            <Feather name={saved ? "check" : "save"} size={18} color={colors.primaryForeground} />
          )}
          <Text style={[styles.saveBtnText, { color: colors.primaryForeground }]}>
            {saving ? "Saving..." : saved ? "Saved & Synced!" : "Save & Sync"}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function SyncBanner({
  state,
  loadingText,
  successText,
  errorText,
  colors,
}: {
  state: string;
  loadingText: string;
  successText: string;
  errorText?: string;
  colors: any;
}) {
  if (state === "loading") {
    return (
      <View style={[styles.banner, { backgroundColor: `${colors.info}18`, borderColor: `${colors.info}40` }]}>
        <ActivityIndicator size="small" color={colors.info} />
        <Text style={[styles.bannerText, { color: colors.info }]}>{loadingText}</Text>
      </View>
    );
  }
  if (state === "success") {
    return (
      <View style={[styles.banner, { backgroundColor: `${colors.success}18`, borderColor: `${colors.success}40` }]}>
        <Feather name="check-circle" size={14} color={colors.success} />
        <Text style={[styles.bannerText, { color: colors.success }]}>{successText}</Text>
      </View>
    );
  }
  if (state === "error") {
    return (
      <View style={[styles.banner, { backgroundColor: `${colors.destructive}15`, borderColor: `${colors.destructive}40` }]}>
        <Feather name="alert-circle" size={14} color={colors.destructive} />
        <Text style={[styles.bannerText, { color: colors.destructive }]} numberOfLines={2}>
          {errorText ?? "Connection failed"}
        </Text>
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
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
    alignItems: "flex-start",
    gap: 10,
  },
  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
  },
  sectionDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
    marginTop: 2,
  },
  fieldWrap: { gap: 6 },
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
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  bannerText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    flex: 1,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  actionBtnText: {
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

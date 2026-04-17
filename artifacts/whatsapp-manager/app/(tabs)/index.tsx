import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { InstanceCard } from "@/components/InstanceCard";
import { InstanceDetailModal } from "@/components/InstanceDetailModal";
import { QRModal } from "@/components/QRModal";
import { useApp, type WhatsAppInstance } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

/** Slugify a display name for use as an Evolution API instance name */
function toInstanceKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-_]/g, "")
    .slice(0, 40);
}

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const {
    instances,
    addInstance,
    updateInstance,
    settings,
    syncStatus,
    fetchEvolutionInstances,
  } = useApp();

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newKey, setNewKey] = useState("");
  const [creating, setCreating] = useState(false);

  // Detail sheet — always shown on card tap
  const [detailTarget, setDetailTarget] = useState<WhatsAppInstance | null>(null);
  // QR modal — for pairing
  const [qrTarget, setQrTarget] = useState<WhatsAppInstance | null>(null);

  const [refreshing, setRefreshing] = useState(false);

  const connectedCount = instances.filter((i) => i.status === "connected").length;
  const isEvolutionConfigured = !!(settings.evolutionApiUrl && settings.evolutionApiKey);
  const isSyncing = syncStatus.evolution === "loading";

  const handleRefresh = async () => {
    if (!isEvolutionConfigured) return;
    setRefreshing(true);
    await fetchEvolutionInstances();
    setRefreshing(false);
  };

  const handleCardPress = (inst: WhatsAppInstance) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDetailTarget(inst);
  };

  const handleOpenQR = (inst: WhatsAppInstance) => {
    if (!settings.evolutionApiUrl) {
      Alert.alert(
        "Setup Required",
        "Configure your Evolution API URL and key in Settings first.",
        [
          { text: "Go to Settings", onPress: () => router.push("/(tabs)/settings") },
          { text: "Cancel", style: "cancel" },
        ]
      );
      return;
    }
    if (inst.status !== "connected") {
      updateInstance(inst.id, { status: "connecting" });
    }
    setQrTarget(inst);
  };

  /**
   * Create instance locally (and optionally on Evolution API).
   * If Evolution API is configured the QR modal will handle creation
   * automatically on first connect — so we just save locally here.
   */
  const handleAddInstance = async () => {
    const displayName = newName.trim();
    if (!displayName) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Instance key = API name. Use custom key if given, else derive from name.
    const instanceKey = newKey.trim()
      ? newKey.trim()
      : toInstanceKey(displayName);

    // Avoid duplicate keys
    if (instances.some((i) => i.instanceKey === instanceKey)) {
      Alert.alert(
        "Duplicate Key",
        `An instance with key "${instanceKey}" already exists. Use a different name or key.`
      );
      return;
    }

    const newInst: WhatsAppInstance = {
      id: instanceKey,
      name: displayName,
      instanceKey,
      status: "disconnected",
    };

    setCreating(true);

    // If Evolution API is configured, try to pre-create on the API
    if (isEvolutionConfigured) {
      try {
        const base = settings.evolutionApiUrl.replace(/\/$/, "");
        const res = await fetch(`${base}/instance/create`, {
          method: "POST",
          headers: {
            apikey: settings.evolutionApiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            instanceName: instanceKey,
            qrcode: false,           // we'll get QR via the connect flow
            integration: "WHATSAPP-BAILEYS",
          }),
        });

        if (res.ok) {
          // Instance created on API — mark fromApi so it syncs on refresh
          newInst.fromApi = true;
        }
        // If create fails (e.g. already exists), we still continue locally
      } catch {
        // Network error — continue locally
      }
    }

    addInstance(newInst);
    setNewName("");
    setNewKey("");
    setShowAdd(false);
    setCreating(false);

    // Immediately prompt to connect via QR
    setTimeout(() => {
      setQrTarget(newInst);
    }, 400);
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 16 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Instances</Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            {connectedCount} of {instances.length} connected
          </Text>
        </View>
        <View style={styles.headerBtns}>
          {isEvolutionConfigured && (
            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={handleRefresh}
              disabled={isSyncing}
            >
              {isSyncing ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Feather name="refresh-cw" size={17} color={colors.primary} />
              )}
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
            onPress={() => {
              setShowAdd((v) => !v);
              if (showAdd) {
                setNewName("");
                setNewKey("");
              }
            }}
          >
            <Feather name={showAdd ? "x" : "plus"} size={20} color={colors.primaryForeground} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Sync status strip */}
      {syncStatus.evolution === "success" && syncStatus.evolutionCount !== undefined && (
        <View style={[styles.strip, { backgroundColor: `${colors.success}18` }]}>
          <Feather name="check-circle" size={13} color={colors.success} />
          <Text style={[styles.stripText, { color: colors.success }]}>
            {syncStatus.evolutionCount} instance{syncStatus.evolutionCount !== 1 ? "s" : ""} synced
          </Text>
        </View>
      )}
      {syncStatus.evolution === "error" && (
        <View style={[styles.strip, { backgroundColor: `${colors.destructive}15` }]}>
          <Feather name="alert-circle" size={13} color={colors.destructive} />
          <Text style={[styles.stripText, { color: colors.destructive }]} numberOfLines={1}>
            Sync failed: {syncStatus.evolutionError}
          </Text>
        </View>
      )}

      {/* Add Instance form */}
      {showAdd && (
        <View style={[styles.addCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.addTitle, { color: colors.foreground }]}>New Instance</Text>

          <View style={styles.fieldWrap}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
              Display name
            </Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border },
              ]}
              placeholder="e.g. Sales Bot"
              placeholderTextColor={colors.mutedForeground}
              value={newName}
              onChangeText={setNewName}
              autoFocus
            />
          </View>

          <View style={styles.fieldWrap}>
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
              Instance key{" "}
              <Text style={{ fontFamily: "Inter_400Regular", fontSize: 11 }}>
                (optional — auto-generated if blank)
              </Text>
            </Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border },
              ]}
              placeholder={newName ? toInstanceKey(newName) : "sales-bot"}
              placeholderTextColor={colors.mutedForeground}
              value={newKey}
              onChangeText={setNewKey}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={[styles.fieldHint, { color: colors.mutedForeground }]}>
              Must match the instance name on your Evolution API server.
            </Text>
          </View>

          {isEvolutionConfigured && (
            <View
              style={[
                styles.infoBanner,
                { backgroundColor: `${colors.info}15`, borderColor: `${colors.info}30` },
              ]}
            >
              <Feather name="zap" size={13} color={colors.info} />
              <Text style={[styles.infoBannerText, { color: colors.info }]}>
                Evolution API is configured. The instance will be created on your server
                and the QR code will open automatically.
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.createBtn,
              { backgroundColor: colors.primary, opacity: newName.trim() && !creating ? 1 : 0.5 },
            ]}
            onPress={handleAddInstance}
            disabled={!newName.trim() || creating}
          >
            {creating ? (
              <ActivityIndicator size="small" color={colors.primaryForeground} />
            ) : (
              <Feather name="plus" size={16} color={colors.primaryForeground} />
            )}
            <Text style={[styles.createBtnText, { color: colors.primaryForeground }]}>
              {creating ? "Creating..." : "Create & Connect"}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Instance list */}
      <ScrollView
        style={styles.list}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 90 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          isEvolutionConfigured ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          ) : undefined
        }
      >
        {instances.length === 0 ? (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: `${colors.primary}15` }]}>
              <Feather name="smartphone" size={36} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              No instances yet
            </Text>
            <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
              {isEvolutionConfigured
                ? "Pull down to sync from Evolution API, or tap + to create a new instance."
                : "Configure your Evolution API in Settings, or tap + to add an instance manually."}
            </Text>
            <View style={styles.emptyActions}>
              <TouchableOpacity
                style={[
                  styles.emptyBtn,
                  { backgroundColor: colors.primary },
                ]}
                onPress={() => setShowAdd(true)}
              >
                <Feather name="plus" size={15} color={colors.primaryForeground} />
                <Text style={[styles.emptyBtnText, { color: colors.primaryForeground }]}>
                  Create Instance
                </Text>
              </TouchableOpacity>
              {isEvolutionConfigured && (
                <TouchableOpacity
                  style={[
                    styles.emptyBtn,
                    {
                      backgroundColor: `${colors.primary}18`,
                      borderWidth: 1,
                      borderColor: `${colors.primary}44`,
                    },
                  ]}
                  onPress={handleRefresh}
                >
                  <Feather name="refresh-cw" size={15} color={colors.primary} />
                  <Text style={[styles.emptyBtnText, { color: colors.primary }]}>
                    Sync from API
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : (
          instances.map((inst) => (
            <InstanceCard
              key={inst.id}
              instance={inst}
              onPress={() => handleCardPress(inst)}
            />
          ))
        )}
      </ScrollView>

      {/* Detail sheet */}
      {detailTarget && (
        <InstanceDetailModal
          visible={!!detailTarget}
          instance={detailTarget}
          onClose={() => setDetailTarget(null)}
          onRequestQR={() => {
            const inst = instances.find((i) => i.id === detailTarget?.id) ?? detailTarget;
            setDetailTarget(null);
            setTimeout(() => handleOpenQR(inst), 350);
          }}
        />
      )}

      {/* QR modal */}
      {qrTarget && (
        <QRModal
          visible={!!qrTarget}
          instanceId={qrTarget.id}
          instanceKey={qrTarget.instanceKey}
          instanceName={qrTarget.name}
          onClose={() => {
            const current = instances.find((i) => i.id === qrTarget?.id);
            if (current?.status === "connecting" || current?.status === "qr_ready") {
              updateInstance(qrTarget.id, { status: "disconnected" });
            }
            setQrTarget(null);
          }}
          onConnected={() => {
            setQrTarget(null);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
  },
  headerSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  headerBtns: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  strip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  stripText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    flex: 1,
  },
  addCard: {
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
  },
  addTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  fieldWrap: { gap: 6 },
  fieldLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  fieldHint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
  },
  infoBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  infoBannerText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    flex: 1,
    lineHeight: 18,
  },
  createBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 2,
  },
  createBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  list: { flex: 1 },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  empty: {
    alignItems: "center",
    paddingTop: 60,
    gap: 16,
    paddingHorizontal: 32,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
  },
  emptyHint: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 21,
  },
  emptyActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
    flexWrap: "wrap",
    justifyContent: "center",
  },
  emptyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyBtnText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
});

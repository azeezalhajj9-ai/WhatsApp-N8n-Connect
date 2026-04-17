import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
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

  // Detail sheet — shown when tapping any instance (connected or not)
  const [detailTarget, setDetailTarget] = useState<WhatsAppInstance | null>(null);
  // QR modal — shown only for instances that need pairing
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

  /** Tapping an instance always opens the detail sheet first */
  const handleCardPress = (inst: WhatsAppInstance) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setDetailTarget(inst);
  };

  /** Called from the detail sheet when user wants to connect */
  const handleOpenQR = (inst: WhatsAppInstance) => {
    if (!settings.evolutionApiUrl) {
      router.push("/(tabs)/settings");
      return;
    }
    // Mark as connecting (only if not already connected)
    if (inst.status !== "connected") {
      updateInstance(inst.id, { status: "connecting" });
    }
    setQrTarget(inst);
  };

  const handleAddInstance = () => {
    if (!newName.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const id =
      newKey.trim() ||
      newName.trim().toLowerCase().replace(/\s+/g, "-") + "-" + Date.now();
    addInstance({
      id,
      name: newName.trim(),
      instanceKey: id,
      status: "disconnected",
    });
    setNewName("");
    setNewKey("");
    setShowAdd(false);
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
            onPress={() => setShowAdd((v) => !v)}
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

      {/* Add Instance Form */}
      {showAdd && (
        <View style={[styles.addCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.addTitle, { color: colors.foreground }]}>New Instance</Text>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border },
            ]}
            placeholder="Instance name (e.g. Sales Bot)"
            placeholderTextColor={colors.mutedForeground}
            value={newName}
            onChangeText={setNewName}
            autoFocus
          />
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border },
            ]}
            placeholder="Instance key / name on Evolution API (optional)"
            placeholderTextColor={colors.mutedForeground}
            value={newKey}
            onChangeText={setNewKey}
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={[styles.createBtn, { backgroundColor: colors.primary, opacity: newName.trim() ? 1 : 0.5 }]}
            onPress={handleAddInstance}
            disabled={!newName.trim()}
          >
            <Text style={[styles.createBtnText, { color: colors.primaryForeground }]}>
              Create Instance
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Instance List */}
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
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No instances yet</Text>
            <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
              {isEvolutionConfigured
                ? "Pull down to sync from Evolution API, or tap + to add manually."
                : "Configure your Evolution API in Settings to auto-import instances, or tap + to add manually."}
            </Text>
            {isEvolutionConfigured && (
              <TouchableOpacity
                style={[
                  styles.syncBtn,
                  { backgroundColor: `${colors.primary}18`, borderColor: `${colors.primary}44` },
                ]}
                onPress={handleRefresh}
              >
                <Feather name="refresh-cw" size={15} color={colors.primary} />
                <Text style={[styles.syncBtnText, { color: colors.primary }]}>
                  Sync from Evolution API
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          instances.map((inst) => (
            <InstanceCard
              key={inst.id}
              instance={inst}
              onPress={() => handleCardPress(inst)}
              onDelete={() => {
                /* delete handled inside detail modal */
              }}
            />
          ))
        )}
      </ScrollView>

      {/* Detail sheet — always opens first on card tap */}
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

      {/* QR pairing modal */}
      {qrTarget && (
        <QRModal
          visible={!!qrTarget}
          instanceId={qrTarget.id}
          instanceKey={qrTarget.instanceKey}
          instanceName={qrTarget.name}
          onClose={() => {
            // If still in connecting state (user closed without scanning), revert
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
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  addTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    marginBottom: 2,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
  },
  createBtn: {
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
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
  syncBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  syncBtnText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
});

import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp, type WhatsAppInstance } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { StatusBadge } from "./StatusBadge";

interface Props {
  visible: boolean;
  instance: WhatsAppInstance;
  onClose: () => void;
  onRequestQR: () => void;
}

interface InstanceDetail {
  instanceName: string;
  status: string;
  number?: string;
  profileName?: string;
  profilePicUrl?: string;
  serverUrl?: string;
  integration?: string;
}

export function InstanceDetailModal({ visible, instance, onClose, onRequestQR }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings, updateInstance, removeInstance } = useApp();
  const [detail, setDetail] = useState<InstanceDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [connectionState, setConnectionState] = useState<string | null>(null);

  const fetchDetail = useCallback(async () => {
    if (!settings.evolutionApiUrl || !settings.evolutionApiKey) return;
    setLoading(true);
    try {
      const base = settings.evolutionApiUrl.replace(/\/$/, "");
      const headers = { apikey: settings.evolutionApiKey };

      // Fetch instance info
      const [infoRes, stateRes] = await Promise.all([
        fetch(`${base}/instance/fetchInstances`, { headers }),
        fetch(`${base}/instance/connectionState/${instance.instanceKey}`, { headers }),
      ]);

      if (infoRes.ok) {
        const all = await infoRes.json();
        const list = Array.isArray(all) ? all : all?.data ?? [];
        const match = list.find(
          (item: any) =>
            (item.instance?.instanceName ?? item.instanceName) === instance.instanceKey
        );
        if (match) {
          const inst = match.instance ?? match;
          setDetail({
            instanceName: inst.instanceName ?? inst.name ?? instance.name,
            status: inst.connectionStatus ?? inst.status ?? "unknown",
            number: inst.number ?? inst.phoneNumber,
            profileName: inst.profileName,
            profilePicUrl: inst.profilePicUrl,
            serverUrl: inst.serverUrl,
            integration: inst.integration,
          });
          // Also update the local instance with fresh data
          updateInstance(instance.id, {
            phone: inst.number ?? inst.phoneNumber ?? instance.phone,
          });
        }
      }

      if (stateRes.ok) {
        const stateData = await stateRes.json();
        const rawState =
          stateData?.instance?.state ??
          stateData?.state ??
          stateData?.connectionStatus;
        setConnectionState(rawState ?? null);
        // Sync status
        if (rawState === "open") {
          updateInstance(instance.id, { status: "connected" });
        } else if (rawState === "close" || rawState === "closed") {
          updateInstance(instance.id, { status: "disconnected" });
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [settings, instance]);

  useEffect(() => {
    if (visible) {
      setDetail(null);
      setConnectionState(null);
      fetchDetail();
    }
  }, [visible]);

  const handleDisconnect = () => {
    Alert.alert(
      "Disconnect Instance",
      `Disconnect "${instance.name}" from WhatsApp?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Disconnect",
          style: "destructive",
          onPress: async () => {
            setDisconnecting(true);
            try {
              const base = settings.evolutionApiUrl.replace(/\/$/, "");
              await fetch(`${base}/instance/logout/${instance.instanceKey}`, {
                method: "DELETE",
                headers: { apikey: settings.evolutionApiKey },
              });
            } catch {
              // ignore
            }
            updateInstance(instance.id, { status: "disconnected" });
            setDisconnecting(false);
            onClose();
          },
        },
      ]
    );
  };

  const handleDelete = () => {
    Alert.alert(
      "Delete Instance",
      `Delete "${instance.name}" permanently from Evolution API?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const base = settings.evolutionApiUrl.replace(/\/$/, "");
              await fetch(`${base}/instance/delete/${instance.instanceKey}`, {
                method: "DELETE",
                headers: { apikey: settings.evolutionApiKey },
              });
            } catch {
              // ignore
            }
            removeInstance(instance.id);
            onClose();
          },
        },
      ]
    );
  };

  const isConnected =
    instance.status === "connected" || connectionState === "open";

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              paddingBottom: (Platform.OS === "web" ? 24 : insets.bottom) + 24,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          {/* Header */}
          <View style={styles.topRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
                {instance.name}
              </Text>
              {instance.phone ? (
                <Text style={[styles.phone, { color: colors.mutedForeground }]}>
                  {instance.phone}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.muted }]}
            >
              <Feather name="x" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16 }}>
            {/* Status card */}
            <View style={[styles.infoCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Row
                icon="wifi"
                label="Connection"
                value={
                  loading ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <StatusBadge status={instance.status} small />
                  )
                }
                colors={colors}
              />
              {detail?.number && (
                <Row icon="phone" label="Phone" value={detail.number} colors={colors} />
              )}
              {detail?.profileName && (
                <Row icon="user" label="Profile" value={detail.profileName} colors={colors} />
              )}
              {detail?.integration && (
                <Row icon="layers" label="Integration" value={detail.integration} colors={colors} />
              )}
              {instance.lastConnected && (
                <Row
                  icon="clock"
                  label="Last connected"
                  value={new Date(instance.lastConnected).toLocaleString()}
                  colors={colors}
                />
              )}
            </View>

            {/* Actions */}
            <View style={styles.actions}>
              {!isConnected && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: colors.primary }]}
                  onPress={() => {
                    onClose();
                    setTimeout(onRequestQR, 300);
                  }}
                >
                  <Feather name="link" size={16} color={colors.primaryForeground} />
                  <Text style={[styles.actionBtnText, { color: colors.primaryForeground }]}>
                    Connect via QR
                  </Text>
                </TouchableOpacity>
              )}

              {isConnected && (
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: `${colors.warning}18`, borderWidth: 1, borderColor: `${colors.warning}44` }]}
                  onPress={handleDisconnect}
                  disabled={disconnecting}
                >
                  {disconnecting ? (
                    <ActivityIndicator size="small" color={colors.warning} />
                  ) : (
                    <Feather name="log-out" size={16} color={colors.warning} />
                  )}
                  <Text style={[styles.actionBtnText, { color: colors.warning }]}>
                    {disconnecting ? "Disconnecting..." : "Disconnect WhatsApp"}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.actionBtn, { borderWidth: 1, borderColor: colors.border }]}
                onPress={fetchDetail}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color={colors.mutedForeground} />
                ) : (
                  <Feather name="refresh-cw" size={16} color={colors.mutedForeground} />
                )}
                <Text style={[styles.actionBtnText, { color: colors.mutedForeground }]}>
                  Refresh Status
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, { borderWidth: 1, borderColor: `${colors.destructive}44` }]}
                onPress={handleDelete}
              >
                <Feather name="trash-2" size={16} color={colors.destructive} />
                <Text style={[styles.actionBtnText, { color: colors.destructive }]}>
                  Delete Instance
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Row({
  icon,
  label,
  value,
  colors,
}: {
  icon: string;
  label: string;
  value: string | React.ReactNode;
  colors: any;
}) {
  return (
    <View style={styles.row}>
      <Feather name={icon as any} size={15} color={colors.mutedForeground} style={{ width: 20 }} />
      <Text style={[styles.rowLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {typeof value === "string" ? (
        <Text style={[styles.rowValue, { color: colors.foreground }]} numberOfLines={1}>
          {value}
        </Text>
      ) : (
        <View style={{ marginLeft: "auto" }}>{value}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingTop: 16,
    maxHeight: "85%",
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 20,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
  },
  phone: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  infoCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    flex: 1,
  },
  rowValue: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    textAlign: "right",
    maxWidth: "55%",
  },
  actions: {
    gap: 10,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 12,
    paddingVertical: 14,
  },
  actionBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});

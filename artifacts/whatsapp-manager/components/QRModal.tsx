import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

interface Props {
  visible: boolean;
  instanceId: string;      // local app id
  instanceKey: string;     // Evolution API instance name / key
  instanceName: string;
  onClose: () => void;
  onConnected: () => void;
}

type ModalStatus = "loading" | "qr" | "connected" | "already_connected" | "error";

/** Pull the base64 QR image out of various Evolution API response shapes */
function extractQR(data: any): string | null {
  if (!data) return null;
  // Shape 1: { base64: "data:image/png;base64,..." }
  if (typeof data.base64 === "string") return data.base64;
  // Shape 2: { qrcode: { base64: "..." } }
  if (typeof data.qrcode?.base64 === "string") return data.qrcode.base64;
  // Shape 3: { code: "..." } — raw QR string, not image
  return null;
}

/** Check if the API says this instance is already connected */
function isAlreadyConnected(data: any): boolean {
  const state =
    data?.instance?.state ??
    data?.state ??
    data?.connectionStatus ??
    data?.instance?.connectionStatus;
  return state === "open" || state === "connected";
}

export function QRModal({
  visible,
  instanceId,
  instanceKey,
  instanceName,
  onClose,
  onConnected,
}: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings, updateInstance } = useApp();
  const [qrData, setQrData] = useState<string | null>(null);
  const [status, setStatus] = useState<ModalStatus>("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }, []);

  const checkConnectionState = useCallback(async (): Promise<boolean> => {
    if (!settings.evolutionApiUrl || !settings.evolutionApiKey) return false;
    try {
      const base = settings.evolutionApiUrl.replace(/\/$/, "");
      const res = await fetch(`${base}/instance/connectionState/${instanceKey}`, {
        headers: { apikey: settings.evolutionApiKey },
      });
      if (!res.ok) return false;
      const data = await res.json();
      const state =
        data?.instance?.state ??
        data?.state ??
        data?.connectionStatus ??
        data?.instance?.connectionStatus;
      return state === "open" || state === "connected";
    } catch {
      return false;
    }
  }, [settings, instanceKey]);

  const handleConnected = useCallback(() => {
    stopPolling();
    setStatus("connected");
    updateInstance(instanceId, {
      status: "connected",
      lastConnected: new Date().toISOString(),
    });
    setTimeout(() => {
      onConnected();
      onClose();
    }, 1800);
  }, [instanceId, onConnected, onClose, stopPolling, updateInstance]);

  const startPolling = useCallback(() => {
    stopPolling();
    pollingRef.current = setInterval(async () => {
      const connected = await checkConnectionState();
      if (connected) handleConnected();
    }, 3000);
  }, [checkConnectionState, handleConnected, stopPolling]);

  const fetchQR = useCallback(async () => {
    if (!settings.evolutionApiUrl || !settings.evolutionApiKey) {
      setStatus("error");
      setErrorMsg("Configure the Evolution API URL and key in Settings first.");
      return;
    }

    stopPolling();
    setStatus("loading");
    setQrData(null);
    setErrorMsg("");

    try {
      const base = settings.evolutionApiUrl.replace(/\/$/, "");
      const headers = { apikey: settings.evolutionApiKey };

      // First check if already connected
      const alreadyConnected = await checkConnectionState();
      if (alreadyConnected) {
        setStatus("already_connected");
        updateInstance(instanceId, { status: "connected" });
        return;
      }

      // Request QR code
      const res = await fetch(`${base}/instance/connect/${instanceKey}`, { headers });
      const data = await res.json();

      // Check if the API returned "already connected" instead of QR
      if (isAlreadyConnected(data)) {
        setStatus("already_connected");
        updateInstance(instanceId, { status: "connected" });
        return;
      }

      const qr = extractQR(data);
      if (qr) {
        const src = qr.startsWith("data:") ? qr : `data:image/png;base64,${qr}`;
        setQrData(src);
        setStatus("qr");
        updateInstance(instanceId, { status: "qr_ready" });
        startPolling();
      } else {
        // No QR in response — might be a different API version
        setStatus("error");
        setErrorMsg(
          `API responded with status ${res.status} but no QR code was found. ` +
            "Make sure the instance is not already connected."
        );
      }
    } catch (e: any) {
      setStatus("error");
      setErrorMsg(e?.message?.includes("Network") || !e?.message
        ? "Network error — check your Evolution API URL."
        : e.message);
    }
  }, [
    settings,
    instanceId,
    instanceKey,
    checkConnectionState,
    startPolling,
    stopPolling,
    updateInstance,
  ]);

  // Start on open, clean up on close
  useEffect(() => {
    if (!visible) {
      stopPolling();
      setQrData(null);
      setStatus("loading");
      setErrorMsg("");
      return;
    }
    fetchQR();
    return stopPolling;
  }, [visible]);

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
            <Text style={[styles.title, { color: colors.foreground }]}>
              Connect {instanceName}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.muted }]}
            >
              <Feather name="x" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          {/* Loading */}
          {status === "loading" && (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                Requesting QR code...
              </Text>
            </View>
          )}

          {/* QR code */}
          {status === "qr" && qrData && (
            <View style={styles.center}>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                Scan with WhatsApp on your phone
              </Text>
              <View style={[styles.qrBox, { borderColor: colors.border, backgroundColor: "#fff" }]}>
                {Platform.OS === "web" ? (
                  // @ts-ignore - web only
                  <img
                    src={qrData}
                    style={{ width: 220, height: 220, objectFit: "contain" }}
                    alt="QR Code"
                  />
                ) : (
                  <Image
                    source={{ uri: qrData }}
                    style={{ width: 220, height: 220 }}
                    resizeMode="contain"
                  />
                )}
              </View>

              {/* Steps */}
              <View style={styles.stepsRow}>
                {["Open WhatsApp", "Tap Linked Devices", "Scan QR code"].map((s, i) => (
                  <View key={i} style={styles.step}>
                    <View style={[styles.stepNum, { backgroundColor: colors.primary }]}>
                      <Text style={[styles.stepNumText, { color: colors.primaryForeground }]}>
                        {i + 1}
                      </Text>
                    </View>
                    <Text style={[styles.stepText, { color: colors.mutedForeground }]}>{s}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.waitingRow}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.waitingText, { color: colors.mutedForeground }]}>
                  Waiting for scan...
                </Text>
              </View>

              <TouchableOpacity
                onPress={fetchQR}
                style={[styles.refreshBtn, { borderColor: colors.border }]}
              >
                <Feather name="refresh-cw" size={14} color={colors.mutedForeground} />
                <Text style={[styles.refreshText, { color: colors.mutedForeground }]}>
                  Refresh QR
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Already connected */}
          {status === "already_connected" && (
            <View style={styles.center}>
              <View style={[styles.successIcon, { backgroundColor: `${colors.primary}22` }]}>
                <Feather name="check-circle" size={48} color={colors.primary} />
              </View>
              <Text style={[styles.successText, { color: colors.foreground }]}>
                Already Connected
              </Text>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                This instance is already linked to WhatsApp.
              </Text>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.retryBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.retryText, { color: colors.primaryForeground }]}>Done</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Connected */}
          {status === "connected" && (
            <View style={styles.center}>
              <View style={[styles.successIcon, { backgroundColor: `${colors.primary}22` }]}>
                <Feather name="check-circle" size={48} color={colors.primary} />
              </View>
              <Text style={[styles.successText, { color: colors.foreground }]}>Connected!</Text>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                WhatsApp is now linked to this instance.
              </Text>
            </View>
          )}

          {/* Error */}
          {status === "error" && (
            <View style={styles.center}>
              <View style={[styles.errorIcon, { backgroundColor: `${colors.destructive}15` }]}>
                <Feather name="wifi-off" size={40} color={colors.destructive} />
              </View>
              <Text style={[styles.errorText, { color: colors.destructive }]}>
                Connection Failed
              </Text>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>{errorMsg}</Text>
              <TouchableOpacity
                onPress={fetchQR}
                style={[styles.retryBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.retryText, { color: colors.primaryForeground }]}>
                  Try Again
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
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
    minHeight: 440,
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
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  title: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
    marginRight: 10,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    alignItems: "center",
    gap: 16,
    paddingVertical: 8,
  },
  hint: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    maxWidth: 290,
    lineHeight: 20,
  },
  qrBox: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  stepsRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  step: {
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
  },
  stepText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
  },
  waitingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  waitingText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  refreshText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  successIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: "center",
    justifyContent: "center",
  },
  successText: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  errorIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
  },
  retryBtn: {
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 4,
  },
  retryText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});

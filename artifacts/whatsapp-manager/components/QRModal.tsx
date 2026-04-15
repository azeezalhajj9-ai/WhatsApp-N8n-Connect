import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";

interface Props {
  visible: boolean;
  instanceId: string;
  instanceName: string;
  onClose: () => void;
  onConnected: () => void;
}

export function QRModal({ visible, instanceId, instanceName, onClose, onConnected }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings, updateInstance } = useApp();
  const [qrData, setQrData] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "qr" | "connected" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [polling, setPolling] = useState(false);

  useEffect(() => {
    if (!visible) {
      setQrData(null);
      setStatus("loading");
      setErrorMsg("");
      return;
    }
    fetchQR();
  }, [visible]);

  useEffect(() => {
    if (status !== "qr") return;
    const interval = setInterval(checkStatus, 3000);
    setPolling(true);
    return () => {
      clearInterval(interval);
      setPolling(false);
    };
  }, [status]);

  const fetchQR = async () => {
    if (!settings.evolutionApiUrl || !settings.evolutionApiKey) {
      setStatus("error");
      setErrorMsg("Please configure the Evolution API URL and key in Settings first.");
      return;
    }

    try {
      setStatus("loading");
      const base = settings.evolutionApiUrl.replace(/\/$/, "");
      const res = await fetch(`${base}/instance/connect/${instanceId}`, {
        headers: { apikey: settings.evolutionApiKey },
      });
      const data = await res.json();
      if (data?.base64) {
        setQrData(data.base64);
        setStatus("qr");
        updateInstance(instanceId, { status: "qr_ready" });
      } else {
        setStatus("error");
        setErrorMsg("Could not get QR code. Check your API configuration.");
      }
    } catch (e) {
      setStatus("error");
      setErrorMsg("Network error. Check your Evolution API URL.");
    }
  };

  const checkStatus = async () => {
    if (!settings.evolutionApiUrl || !settings.evolutionApiKey) return;
    try {
      const base = settings.evolutionApiUrl.replace(/\/$/, "");
      const res = await fetch(`${base}/instance/connectionState/${instanceId}`, {
        headers: { apikey: settings.evolutionApiKey },
      });
      const data = await res.json();
      const state = data?.instance?.state;
      if (state === "open" || state === "connected") {
        setStatus("connected");
        updateInstance(instanceId, {
          status: "connected",
          lastConnected: new Date().toISOString(),
        });
        setTimeout(() => {
          onConnected();
          onClose();
        }, 1500);
      }
    } catch (e) {
      // ignore polling errors
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.overlay]}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.card, paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.topRow}>
            <Text style={[styles.title, { color: colors.foreground }]}>Connect {instanceName}</Text>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.muted }]}>
              <Feather name="x" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          {status === "loading" && (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                Connecting to Evolution API...
              </Text>
            </View>
          )}

          {status === "qr" && qrData && (
            <View style={styles.center}>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                Scan this QR code with WhatsApp
              </Text>
              <View style={[styles.qrBox, { borderColor: colors.border, backgroundColor: "#ffffff" }]}>
                {Platform.OS === "web" ? (
                  <img
                    src={qrData}
                    style={{ width: 220, height: 220, objectFit: "contain" }}
                    alt="QR Code"
                  />
                ) : (
                  // eslint-disable-next-line @typescript-eslint/no-var-requires
                  (() => {
                    const { Image } = require("react-native");
                    return <Image source={{ uri: qrData }} style={{ width: 220, height: 220 }} resizeMode="contain" />;
                  })()
                )}
              </View>
              <View style={styles.stepsRow}>
                {["Open WhatsApp", "Tap Linked Devices", "Scan QR code"].map((s, i) => (
                  <View key={i} style={styles.step}>
                    <View style={[styles.stepNum, { backgroundColor: colors.primary }]}>
                      <Text style={[styles.stepNumText, { color: colors.primaryForeground }]}>{i + 1}</Text>
                    </View>
                    <Text style={[styles.stepText, { color: colors.mutedForeground }]}>{s}</Text>
                  </View>
                ))}
              </View>
              <TouchableOpacity onPress={fetchQR} style={[styles.refreshBtn, { borderColor: colors.border }]}>
                <Feather name="refresh-cw" size={14} color={colors.mutedForeground} />
                <Text style={[styles.refreshText, { color: colors.mutedForeground }]}>Refresh QR</Text>
              </TouchableOpacity>
            </View>
          )}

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

          {status === "error" && (
            <View style={styles.center}>
              <View style={[styles.errorIcon, { backgroundColor: `${colors.destructive}15` }]}>
                <Feather name="wifi-off" size={40} color={colors.destructive} />
              </View>
              <Text style={[styles.errorText, { color: colors.destructive }]}>Connection Failed</Text>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>{errorMsg}</Text>
              <TouchableOpacity
                onPress={fetchQR}
                style={[styles.retryBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.retryText, { color: colors.primaryForeground }]}>Try Again</Text>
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
    minHeight: 420,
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
    maxWidth: 280,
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

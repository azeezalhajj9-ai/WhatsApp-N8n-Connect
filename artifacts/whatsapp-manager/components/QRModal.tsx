import { Feather } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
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
  instanceId: string;    // local app id
  instanceKey: string;   // Evolution API instance name
  instanceName: string;
  onClose: () => void;
  onConnected: () => void;
}

type ModalStatus =
  | "loading"
  | "creating"   // creating on Evolution API
  | "qr"
  | "connected"
  | "already_connected"
  | "error";

/** Extract base64 QR image from any Evolution API response shape */
function extractQR(data: any): string | null {
  if (!data) return null;
  // Shape A — /instance/connect:  { base64: "data:image/png;base64,..." }
  if (typeof data.base64 === "string" && data.base64.length > 10) return data.base64;
  // Shape B — /instance/create:   { qrcode: { base64: "..." } }
  if (typeof data.qrcode?.base64 === "string" && data.qrcode.base64.length > 10)
    return data.qrcode.base64;
  // Shape C — /instance/connect v2: { code: "...", base64: "..." }
  if (typeof data.code === "string" && data.code.startsWith("data:"))
    return data.code;
  return null;
}

/** Ensure image URI starts with data: prefix */
function toDataUri(raw: string): string {
  return raw.startsWith("data:") ? raw : `data:image/png;base64,${raw}`;
}

/** True when the API reports this instance is already open/connected */
function detectAlreadyConnected(data: any): boolean {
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
  const [loadingLabel, setLoadingLabel] = useState("Checking instance...");
  const [errorMsg, setErrorMsg] = useState("");
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const base = (settings.evolutionApiUrl ?? "").replace(/\/$/, "");
  const apiKey = settings.evolutionApiKey ?? "";
  const headers = { apikey: apiKey, "Content-Type": "application/json" };

  // ── helpers ──────────────────────────────────────────────────────────────

  const stopPolling = useCallback(() => {
    if (pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }, []);

  const markConnected = useCallback(() => {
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
      if (!base || !apiKey) return;
      try {
        const res = await fetch(`${base}/instance/connectionState/${instanceKey}`, {
          headers,
        });
        if (!res.ok) return;
        const data = await res.json();
        const state =
          data?.instance?.state ??
          data?.state ??
          data?.connectionStatus ??
          data?.instance?.connectionStatus;
        if (state === "open" || state === "connected") markConnected();
      } catch {
        // ignore transient errors during polling
      }
    }, 3000);
  }, [base, apiKey, instanceKey, headers, markConnected, stopPolling]);

  // ── main fetch flow ───────────────────────────────────────────────────────

  const fetchQR = useCallback(async () => {
    if (!base || !apiKey) {
      setStatus("error");
      setErrorMsg("Configure Evolution API URL and key in Settings first.");
      return;
    }

    stopPolling();
    setStatus("loading");
    setQrData(null);
    setErrorMsg("");

    try {
      // ── Step 1: Check if already connected ─────────────────────────────
      setLoadingLabel("Checking connection status...");
      try {
        const stateRes = await fetch(
          `${base}/instance/connectionState/${instanceKey}`,
          { headers }
        );
        if (stateRes.ok) {
          const stateData = await stateRes.json();
          if (detectAlreadyConnected(stateData)) {
            updateInstance(instanceId, { status: "connected" });
            setStatus("already_connected");
            return;
          }
        }
      } catch {
        // If state check fails, proceed to connect attempt
      }

      // ── Step 2: Request QR code from existing instance ──────────────────
      setLoadingLabel("Requesting QR code...");
      const connectRes = await fetch(
        `${base}/instance/connect/${instanceKey}`,
        { headers }
      );

      if (connectRes.ok) {
        const connectData = await connectRes.json();

        // Already connected?
        if (detectAlreadyConnected(connectData)) {
          updateInstance(instanceId, { status: "connected" });
          setStatus("already_connected");
          return;
        }

        const qr = extractQR(connectData);
        if (qr) {
          setQrData(toDataUri(qr));
          setStatus("qr");
          updateInstance(instanceId, { status: "qr_ready" });
          startPolling();
          return;
        }
      }

      // ── Step 3: Instance doesn't exist on API (404) → create it ────────
      if (connectRes.status === 404 || connectRes.status === 400) {
        setStatus("creating");
        setLoadingLabel(`Creating instance "${instanceKey}" on Evolution API...`);

        const createRes = await fetch(`${base}/instance/create`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            instanceName: instanceKey,
            qrcode: true,
            integration: "WHATSAPP-BAILEYS",
          }),
        });

        const createData = await createRes.json();

        if (!createRes.ok) {
          throw new Error(
            createData?.message ??
              createData?.error ??
              `Create failed with status ${createRes.status}`
          );
        }

        // The create endpoint may return the QR immediately
        const qrFromCreate = extractQR(createData);
        if (qrFromCreate) {
          setQrData(toDataUri(qrFromCreate));
          setStatus("qr");
          updateInstance(instanceId, { status: "qr_ready" });
          startPolling();
          return;
        }

        // If create didn't return QR, do a follow-up connect call
        setLoadingLabel("Instance created — fetching QR code...");
        await new Promise((r) => setTimeout(r, 1500)); // brief wait for API to settle

        const retryRes = await fetch(
          `${base}/instance/connect/${instanceKey}`,
          { headers }
        );
        if (retryRes.ok) {
          const retryData = await retryRes.json();
          const retryQR = extractQR(retryData);
          if (retryQR) {
            setQrData(toDataUri(retryQR));
            setStatus("qr");
            updateInstance(instanceId, { status: "qr_ready" });
            startPolling();
            return;
          }
        }

        // Still no QR after create + connect — show error
        throw new Error(
          "Instance was created but no QR code was returned. " +
            "Try tapping 'Retry' to fetch the QR code again."
        );
      }

      // ── Some other HTTP error from /instance/connect ────────────────────
      throw new Error(
        `API responded with status ${connectRes.status}. ` +
          "Check that your Evolution API URL and key are correct."
      );
    } catch (e: any) {
      stopPolling();
      setStatus("error");
      setErrorMsg(e?.message ?? "Unknown error. Check your API configuration.");
    }
  }, [
    base,
    apiKey,
    instanceId,
    instanceKey,
    updateInstance,
    startPolling,
    stopPolling,
  ]);

  // Start on open, clean up on close
  useEffect(() => {
    if (!visible) {
      stopPolling();
      setQrData(null);
      setStatus("loading");
      setLoadingLabel("Checking instance...");
      setErrorMsg("");
      return;
    }
    fetchQR();
    return stopPolling;
  }, [visible]);

  // ── render ───────────────────────────────────────────────────────────────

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
            <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
              {status === "creating" ? "Creating Instance" : `Connect ${instanceName}`}
            </Text>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.muted }]}
            >
              <Feather name="x" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Loading / Creating */}
            {(status === "loading" || status === "creating") && (
              <View style={styles.center}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                  {loadingLabel}
                </Text>
                {status === "creating" && (
                  <View
                    style={[
                      styles.infoBanner,
                      {
                        backgroundColor: `${colors.info}15`,
                        borderColor: `${colors.info}40`,
                      },
                    ]}
                  >
                    <Feather name="info" size={14} color={colors.info} />
                    <Text style={[styles.infoBannerText, { color: colors.info }]}>
                      Instance not found on Evolution API — creating it automatically.
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* QR code */}
            {status === "qr" && qrData && (
              <View style={styles.center}>
                <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                  Scan with WhatsApp on your phone
                </Text>

                <View
                  style={[
                    styles.qrBox,
                    { borderColor: colors.border, backgroundColor: "#fff" },
                  ]}
                >
                  {Platform.OS === "web" ? (
                    // @ts-ignore web only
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
                        <Text
                          style={[styles.stepNumText, { color: colors.primaryForeground }]}
                        >
                          {i + 1}
                        </Text>
                      </View>
                      <Text style={[styles.stepText, { color: colors.mutedForeground }]}>
                        {s}
                      </Text>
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
                  style={[styles.ghostBtn, { borderColor: colors.border }]}
                >
                  <Feather name="refresh-cw" size={14} color={colors.mutedForeground} />
                  <Text style={[styles.ghostBtnText, { color: colors.mutedForeground }]}>
                    Refresh QR
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Already connected */}
            {status === "already_connected" && (
              <View style={styles.center}>
                <View style={[styles.bigIcon, { backgroundColor: `${colors.primary}22` }]}>
                  <Feather name="check-circle" size={48} color={colors.primary} />
                </View>
                <Text style={[styles.bigTitle, { color: colors.foreground }]}>
                  Already Connected
                </Text>
                <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                  This instance is already linked to WhatsApp.
                </Text>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>
                    Done
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Connected after scan */}
            {status === "connected" && (
              <View style={styles.center}>
                <View style={[styles.bigIcon, { backgroundColor: `${colors.primary}22` }]}>
                  <Feather name="check-circle" size={48} color={colors.primary} />
                </View>
                <Text style={[styles.bigTitle, { color: colors.foreground }]}>Connected!</Text>
                <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                  WhatsApp is now linked to this instance.
                </Text>
              </View>
            )}

            {/* Error */}
            {status === "error" && (
              <View style={styles.center}>
                <View
                  style={[
                    styles.bigIcon,
                    { backgroundColor: `${colors.destructive}15` },
                  ]}
                >
                  <Feather name="wifi-off" size={40} color={colors.destructive} />
                </View>
                <Text style={[styles.errorTitle, { color: colors.destructive }]}>
                  Failed
                </Text>
                <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                  {errorMsg}
                </Text>
                <TouchableOpacity
                  onPress={fetchQR}
                  style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                >
                  <Feather name="refresh-cw" size={16} color={colors.primaryForeground} />
                  <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>
                    Retry
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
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
    paddingTop: 16,
    maxHeight: "90%",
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
    marginBottom: 20,
    gap: 12,
  },
  title: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingBottom: 8,
  },
  center: {
    alignItems: "center",
    gap: 16,
    paddingVertical: 12,
  },
  hint: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    maxWidth: 300,
    lineHeight: 20,
  },
  infoBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    maxWidth: 300,
  },
  infoBannerText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    flex: 1,
    lineHeight: 18,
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
  ghostBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  ghostBtnText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  bigIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: "center",
    justifyContent: "center",
  },
  bigTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  errorTitle: {
    fontSize: 20,
    fontFamily: "Inter_600SemiBold",
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 28,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});

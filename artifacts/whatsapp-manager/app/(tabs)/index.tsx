import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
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
import { InstanceCard } from "@/components/InstanceCard";
import { QRModal } from "@/components/QRModal";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { instances, addInstance, removeInstance, updateInstance, settings } = useApp();
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newKey, setNewKey] = useState("");
  const [qrModal, setQrModal] = useState<{ id: string; name: string } | null>(null);

  const connectedCount = instances.filter((i) => i.status === "connected").length;

  const handleAddInstance = async () => {
    if (!newName.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const id = newKey.trim() || newName.trim().toLowerCase().replace(/\s+/g, "-") + "-" + Date.now();
    const instance = {
      id,
      name: newName.trim(),
      instanceKey: id,
      status: "disconnected" as const,
    };
    addInstance(instance);
    setNewName("");
    setNewKey("");
    setShowAdd(false);
  };

  const handleConnect = (id: string, name: string) => {
    if (!settings.evolutionApiUrl) {
      Alert.alert(
        "Setup Required",
        "Please configure your Evolution API URL in Settings before connecting.",
        [
          { text: "Go to Settings", onPress: () => router.push("/(tabs)/settings") },
          { text: "Cancel", style: "cancel" },
        ]
      );
      return;
    }
    updateInstance(id, { status: "connecting" });
    setQrModal({ id, name });
  };

  const handleDelete = (id: string, name: string) => {
    Alert.alert("Remove Instance", `Remove "${name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          removeInstance(id);
        },
      },
    ]);
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 16 }]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>WhatsApp</Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            {connectedCount} of {instances.length} instance{instances.length !== 1 ? "s" : ""} connected
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={() => setShowAdd((v) => !v)}
        >
          <Feather name={showAdd ? "x" : "plus"} size={20} color={colors.primaryForeground} />
        </TouchableOpacity>
      </View>

      {showAdd && (
        <View style={[styles.addCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.addTitle, { color: colors.foreground }]}>New Instance</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
            placeholder="Instance name (e.g. Sales Bot)"
            placeholderTextColor={colors.mutedForeground}
            value={newName}
            onChangeText={setNewName}
            autoFocus
          />
          <TextInput
            style={[styles.input, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
            placeholder="Instance key (optional, auto-generated)"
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
            <Text style={[styles.createBtnText, { color: colors.primaryForeground }]}>Create Instance</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[
          styles.list,
          { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 90 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {instances.length === 0 ? (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: `${colors.primary}15` }]}>
              <Feather name="smartphone" size={36} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No instances yet</Text>
            <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
              Add your first WhatsApp instance to get started. Tap the + button above.
            </Text>
          </View>
        ) : (
          instances.map((inst) => (
            <InstanceCard
              key={inst.id}
              instance={inst}
              onPress={() => handleConnect(inst.id, inst.name)}
              onDelete={() => handleDelete(inst.id, inst.name)}
            />
          ))
        )}
      </ScrollView>

      {qrModal && (
        <QRModal
          visible={!!qrModal}
          instanceId={qrModal.id}
          instanceName={qrModal.name}
          onClose={() => {
            setQrModal(null);
            // Reset to disconnected if user closes without connecting
            const inst = instances.find((i) => i.id === qrModal.id);
            if (inst && inst.status === "connecting") {
              updateInstance(qrModal.id, { status: "disconnected" });
            }
          }}
          onConnected={() => {
            // handled inside modal
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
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
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  addCard: {
    margin: 20,
    marginTop: 0,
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
  list: {
    paddingHorizontal: 20,
    paddingTop: 8,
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
});

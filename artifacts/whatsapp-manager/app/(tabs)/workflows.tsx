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
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WorkflowCard } from "@/components/WorkflowCard";
import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

const CATEGORIES = ["All", "Moderation", "Automation", "Marketing", "Integration", "AI", "n8n"];

export default function WorkflowsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { workflows, updateWorkflow, settings, syncStatus, fetchN8nWorkflows } = useApp();
  const [selectedCat, setSelectedCat] = useState("All");
  const [refreshing, setRefreshing] = useState(false);

  const isN8nConfigured = !!(settings.n8nUrl && settings.n8nApiKey);
  const isSyncing = syncStatus.n8n === "loading";

  const filtered =
    selectedCat === "All"
      ? workflows
      : workflows.filter((w) => w.category === selectedCat);

  const activeCount = workflows.filter((w) => w.active).length;
  const n8nCount = workflows.filter((w) => w.fromN8n).length;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const handleRefresh = async () => {
    if (!isN8nConfigured) return;
    setRefreshing(true);
    await fetchN8nWorkflows();
    setRefreshing(false);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Fixed header */}
      <View style={{ paddingTop: topPad + 16 }}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>Workflows</Text>
            <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
              {activeCount} active · {n8nCount > 0 ? `${n8nCount} from n8n` : "built-in templates"}
            </Text>
          </View>
          {isN8nConfigured && (
            <TouchableOpacity
              style={[styles.iconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={handleRefresh}
              disabled={isSyncing}
            >
              {isSyncing ? (
                <ActivityIndicator size="small" color={colors.info} />
              ) : (
                <Feather name="refresh-cw" size={17} color={colors.info} />
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Sync status banner */}
        {syncStatus.n8n === "success" && syncStatus.n8nCount !== undefined && (
          <View style={[styles.strip, { backgroundColor: `${colors.success}18` }]}>
            <Feather name="check-circle" size={13} color={colors.success} />
            <Text style={[styles.stripText, { color: colors.success }]}>
              {syncStatus.n8nCount} workflow{syncStatus.n8nCount !== 1 ? "s" : ""} imported from n8n
            </Text>
          </View>
        )}
        {syncStatus.n8n === "error" && (
          <View style={[styles.strip, { backgroundColor: `${colors.destructive}15` }]}>
            <Feather name="alert-circle" size={13} color={colors.destructive} />
            <Text style={[styles.stripText, { color: colors.destructive }]} numberOfLines={1}>
              Sync failed: {syncStatus.n8nError}
            </Text>
          </View>
        )}

        {/* Category pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.catsScroll}
          contentContainerStyle={styles.catsContent}
          keyboardShouldPersistTaps="handled"
        >
          {CATEGORIES.filter((c) => {
            // Only show "n8n" tab if there are n8n workflows
            if (c === "n8n") return n8nCount > 0;
            return true;
          }).map((cat) => {
            const active = selectedCat === cat;
            return (
              <TouchableOpacity
                key={cat}
                activeOpacity={0.7}
                style={[
                  styles.catPill,
                  active
                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                    : { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                onPress={() => {
                  Haptics.selectionAsync();
                  setSelectedCat(cat);
                }}
              >
                <Text
                  style={[
                    styles.catText,
                    { color: active ? colors.primaryForeground : colors.mutedForeground },
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Workflow cards */}
      <ScrollView
        style={styles.list}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 90 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          isN8nConfigured ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.info}
              colors={[colors.info]}
            />
          ) : undefined
        }
      >
        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: `${colors.info}15` }]}>
              <Feather name="git-branch" size={32} color={colors.info} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No workflows</Text>
            <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
              {isN8nConfigured
                ? "Pull down to sync workflows from n8n."
                : "Configure n8n in Settings to import your workflows."}
            </Text>
          </View>
        ) : (
          <>
            {/* Group: n8n imported */}
            {filtered.some((w) => w.fromN8n) && (
              <>
                <View style={styles.groupLabel}>
                  <Feather name="git-branch" size={13} color={colors.info} />
                  <Text style={[styles.groupLabelText, { color: colors.info }]}>From n8n</Text>
                </View>
                {filtered
                  .filter((w) => w.fromN8n)
                  .map((wf) => (
                    <WorkflowCard
                      key={wf.id}
                      workflow={wf}
                      onPress={() =>
                        router.push({ pathname: "/workflow/[id]", params: { id: wf.id } })
                      }
                      onToggle={(active) => updateWorkflow(wf.id, { active })}
                    />
                  ))}
              </>
            )}

            {/* Group: built-in templates */}
            {filtered.some((w) => !w.fromN8n) && (
              <>
                {filtered.some((w) => w.fromN8n) && (
                  <View style={styles.groupLabel}>
                    <Feather name="layers" size={13} color={colors.mutedForeground} />
                    <Text style={[styles.groupLabelText, { color: colors.mutedForeground }]}>
                      Built-in templates
                    </Text>
                  </View>
                )}
                {filtered
                  .filter((w) => !w.fromN8n)
                  .map((wf) => (
                    <WorkflowCard
                      key={wf.id}
                      workflow={wf}
                      onPress={() =>
                        router.push({ pathname: "/workflow/[id]", params: { id: wf.id } })
                      }
                      onToggle={(active) => updateWorkflow(wf.id, { active })}
                    />
                  ))}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingBottom: 10,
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
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    marginTop: 4,
  },
  strip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 8,
    marginBottom: 4,
  },
  stripText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    flex: 1,
  },
  catsScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  catsContent: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    flexDirection: "row",
  },
  catPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 100,
    borderWidth: 1,
    marginRight: 8,
  },
  catText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  list: { flex: 1 },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  groupLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
    marginTop: 4,
  },
  groupLabelText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  empty: {
    alignItems: "center",
    paddingTop: 60,
    gap: 14,
    paddingHorizontal: 32,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
  },
  emptyHint: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 21,
  },
});

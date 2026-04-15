import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Platform,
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

const CATEGORIES = ["All", "Moderation", "Automation", "Marketing", "Integration", "AI"];

export default function WorkflowsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { workflows, updateWorkflow } = useApp();
  const [selectedCat, setSelectedCat] = useState("All");

  const filtered =
    selectedCat === "All"
      ? workflows
      : workflows.filter((w) => w.category === selectedCat);

  const activeCount = workflows.filter((w) => w.active).length;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Fixed header — never scrolls */}
      <View style={{ paddingTop: topPad + 16 }}>
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Workflows</Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            {activeCount} active workflow{activeCount !== 1 ? "s" : ""}
          </Text>
        </View>

        {/* Category filter pills — fixed row, does NOT re-layout on selection */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.catsScroll}
          contentContainerStyle={styles.catsContent}
          keyboardShouldPersistTaps="handled"
        >
          {CATEGORIES.map((cat) => {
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

      {/* Cards list — flex:1 so it fills remaining space below header + pills */}
      <ScrollView
        style={styles.list}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 90 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {filtered.map((wf) => (
          <WorkflowCard
            key={wf.id}
            workflow={wf}
            onPress={() =>
              router.push({ pathname: "/workflow/[id]", params: { id: wf.id } })
            }
            onToggle={(active) => updateWorkflow(wf.id, { active })}
          />
        ))}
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
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
});

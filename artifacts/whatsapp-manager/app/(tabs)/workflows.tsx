import { Feather } from "@expo/vector-icons";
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

  const filtered = selectedCat === "All"
    ? workflows
    : workflows.filter((w) => w.category === selectedCat);

  const activeCount = workflows.filter((w) => w.active).length;
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 16 }]}>
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Workflows</Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            {activeCount} active workflow{activeCount !== 1 ? "s" : ""}
          </Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cats}
      >
        {CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[
              styles.catPill,
              {
                backgroundColor: selectedCat === cat ? colors.primary : colors.card,
                borderColor: selectedCat === cat ? colors.primary : colors.border,
              },
            ]}
            onPress={() => {
              Haptics.selectionAsync();
              setSelectedCat(cat);
            }}
          >
            <Text
              style={[
                styles.catText,
                { color: selectedCat === cat ? colors.primaryForeground : colors.mutedForeground },
              ]}
            >
              {cat}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        contentContainerStyle={[
          styles.list,
          { paddingBottom: (Platform.OS === "web" ? 34 : insets.bottom) + 90 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {filtered.map((wf) => (
          <WorkflowCard
            key={wf.id}
            workflow={wf}
            onPress={() => router.push({ pathname: "/workflow/[id]", params: { id: wf.id } })}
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
  cats: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 8,
  },
  catPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 100,
    borderWidth: 1,
  },
  catText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  list: {
    paddingHorizontal: 20,
    paddingTop: 4,
  },
});

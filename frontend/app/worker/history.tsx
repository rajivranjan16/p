import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Image, RefreshControl, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Log {
  id: string;
  day: string;
  before_photo?: string;
  after_photo?: string;
  completed_at: string;
  vehicle: { license_plate?: string; society?: string; parking_spot?: string; make?: string; model?: string; };
}

export default function History() {
  const [rows, setRows] = useState<Log[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  async function load() {
    const { data } = await api.get<Log[]>("/worker/history");
    setRows(data);
  }
  useFocusEffect(useCallback(() => { load(); }, []));
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <Text style={styles.kicker}>COMPLETED WORK</Text>
        <Text style={styles.h1}>History</Text>

        <View style={styles.statBox}>
          <Text style={styles.statBig}>{rows.length}</Text>
          <Text style={styles.statLabel}>Total washes completed</Text>
        </View>

        {rows.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name="document-outline" size={40} color={colors.textSecondary} />
            <Text style={styles.emptyText}>No completed washes yet.</Text>
          </View>
        )}

        {rows.map((r) => (
          <View key={r.id} style={styles.card}>
            <View style={styles.cardHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.day}>{new Date(r.day).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</Text>
                <Text style={styles.plate}>{r.vehicle?.license_plate || "—"}</Text>
                <Text style={styles.meta}>{r.vehicle?.make} {r.vehicle?.model} · {r.vehicle?.society} · {r.vehicle?.parking_spot}</Text>
              </View>
              <View style={styles.pill}>
                <Ionicons name="checkmark" size={12} color="#065F46" />
                <Text style={styles.pillText}>DONE</Text>
              </View>
            </View>
            {r.before_photo && r.after_photo && (
              <View style={styles.grid}>
                <Image source={{ uri: r.before_photo }} style={styles.img} />
                <Image source={{ uri: r.after_photo }} style={styles.img} />
              </View>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 36, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4 },
  statBox: { padding: spacing.lg, borderRadius: radius.xl, backgroundColor: colors.surfaceInverse },
  statBig: { color: "#fff", fontSize: 56, fontWeight: "900", letterSpacing: -2 },
  statLabel: { color: "#A1A1AA", fontSize: 12, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase", marginTop: 4 },
  empty: { padding: spacing.xxl, alignItems: "center", gap: 8 },
  emptyText: { color: colors.textSecondary },
  card: { padding: spacing.md, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, gap: 8 },
  cardHead: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  day: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, color: colors.textSecondary, textTransform: "uppercase" },
  plate: { fontSize: 20, fontWeight: "900", letterSpacing: 3, marginTop: 4, color: colors.textPrimary, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  meta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  pill: { flexDirection: "row", gap: 3, backgroundColor: colors.successBg, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.full, alignItems: "center" },
  pillText: { fontSize: 10, fontWeight: "900", color: "#065F46", letterSpacing: 1 },
  grid: { flexDirection: "row", gap: 8 },
  img: { flex: 1, aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: colors.bgSecondary },
});

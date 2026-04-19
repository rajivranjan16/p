import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Image, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Dispute {
  feedback: { rating: number; comment: string; created_at: string };
  log: { before_photo?: string; after_photo?: string; day: string };
  vehicle: { make: string; model: string; license_plate: string };
  customer: { name: string; phone: string };
  worker: { name: string; phone: string };
}

export default function Disputes() {
  const [items, setItems] = useState<Dispute[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    try {
      const { data } = await api.get("/admin/disputes");
      setItems(data);
    } catch {}
  }

  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <Text style={styles.kicker}>QUALITY</Text>
        <Text style={styles.h1}>Disputes</Text>

        {items.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name="shield-checkmark" size={48} color={colors.success} />
            <Text style={styles.emptyText}>No disputes. Great work!</Text>
          </View>
        )}

        {items.map((d, i) => (
          <View key={i} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.starBox}>
                {Array.from({ length: 5 }).map((_, n) => (
                  <Ionicons key={n} name={n < d.feedback.rating ? "star" : "star-outline"} size={18} color={n < d.feedback.rating ? "#F59E0B" : colors.textSecondary} />
                ))}
              </View>
              <Text style={styles.day}>{d.log?.day}</Text>
            </View>
            {d.feedback.comment ? <Text style={styles.comment}>"{d.feedback.comment}"</Text> : null}
            <Text style={styles.vehicle}>{d.vehicle?.make} {d.vehicle?.model} · {d.vehicle?.license_plate}</Text>
            <Text style={styles.people}>Customer: {d.customer?.name} · Worker: {d.worker?.name}</Text>
            {d.log?.before_photo && d.log?.after_photo && (
              <View style={styles.grid}>
                <Image source={{ uri: d.log.before_photo }} style={styles.img} />
                <Image source={{ uri: d.log.after_photo }} style={styles.img} />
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
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: 120 },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 38, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4, marginBottom: spacing.sm },
  empty: { alignItems: "center", paddingVertical: spacing.xxl, gap: spacing.sm },
  emptyText: { color: colors.textSecondary, fontWeight: "700" },
  card: { padding: spacing.md, borderWidth: 1.5, borderColor: colors.errorBg, borderRadius: radius.xl, backgroundColor: "#fff", gap: 6 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  starBox: { flexDirection: "row", gap: 2 },
  day: { fontSize: 11, fontWeight: "900", letterSpacing: 1, color: colors.textSecondary },
  comment: { fontSize: 15, fontStyle: "italic", color: colors.textPrimary, fontWeight: "600" },
  vehicle: { fontSize: 13, fontWeight: "800", color: colors.textPrimary, marginTop: 4 },
  people: { fontSize: 12, color: colors.textSecondary },
  grid: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  img: { flex: 1, aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: colors.bgSecondary },
});

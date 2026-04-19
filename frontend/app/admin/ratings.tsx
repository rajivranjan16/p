import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface WorkerRating { worker_id: string; worker_name: string; worker_phone: string; avg_rating: number; rating_count: number; low_ratings: number; }
interface CustRating { customer_id: string; customer_name: string; customer_phone: string; avg_rating: number; rating_count: number; recent_notes: { rating: number; note: string }[]; }

export default function AdminRatings() {
  const router = useRouter();
  const [tab, setTab] = useState<"worker" | "customer">("worker");
  const [workers, setWorkers] = useState<WorkerRating[]>([]);
  const [customers, setCustomers] = useState<CustRating[]>([]);

  async function load() {
    try {
      const [w, c] = await Promise.all([
        api.get<WorkerRating[]>("/admin/worker-ratings"),
        api.get<CustRating[]>("/admin/customer-ratings"),
      ]);
      setWorkers(w.data);
      setCustomers(c.data);
    } catch {}
  }

  useFocusEffect(useCallback(() => { load(); }, []));

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Ratings</Text>
        <View style={{ width: 24 }} />
      </View>
      <View style={styles.tabs}>
        <TouchableOpacity style={[styles.tab, tab === "worker" && styles.tabActive]} onPress={() => setTab("worker")}>
          <Text style={[styles.tabText, tab === "worker" && { color: "#fff" }]}>Workers (by customers)</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, tab === "customer" && styles.tabActive]} onPress={() => setTab("customer")}>
          <Text style={[styles.tabText, tab === "customer" && { color: "#fff" }]}>Customers (by workers)</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {tab === "worker" ? (
          workers.length === 0 ? (
            <Text style={styles.empty}>No worker ratings yet.</Text>
          ) : (
            workers.map((w) => (
              <View key={w.worker_id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.name}>{w.worker_name}</Text>
                  <View style={styles.ratePill}>
                    <Ionicons name="star" size={14} color="#F59E0B" />
                    <Text style={styles.ratePillText}>{w.avg_rating.toFixed(1)}</Text>
                  </View>
                </View>
                <Text style={styles.sub}>{w.worker_phone}</Text>
                <View style={styles.statsRow}>
                  <View style={styles.stat}><Text style={styles.statNum}>{w.rating_count}</Text><Text style={styles.statLbl}>Ratings</Text></View>
                  <View style={styles.stat}><Text style={[styles.statNum, { color: colors.error }]}>{w.low_ratings}</Text><Text style={styles.statLbl}>Low</Text></View>
                </View>
              </View>
            ))
          )
        ) : customers.length === 0 ? (
          <Text style={styles.empty}>No customer ratings yet.</Text>
        ) : (
          customers.map((c) => (
            <View key={c.customer_id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.name}>{c.customer_name}</Text>
                <View style={styles.ratePill}>
                  <Ionicons name="star" size={14} color="#F59E0B" />
                  <Text style={styles.ratePillText}>{c.avg_rating.toFixed(1)}</Text>
                </View>
              </View>
              <Text style={styles.sub}>{c.customer_phone} · {c.rating_count} rating{c.rating_count === 1 ? "" : "s"}</Text>
              {c.recent_notes.map((n, i) => (
                <View key={i} style={styles.noteBox}>
                  <Text style={styles.noteRate}>{"★".repeat(n.rating)}</Text>
                  <Text style={styles.noteText}>{n.note}</Text>
                </View>
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  topTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  tabs: { flexDirection: "row", gap: 8, paddingHorizontal: spacing.lg, marginBottom: spacing.sm },
  tab: { flex: 1, padding: 10, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, alignItems: "center" },
  tabActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  tabText: { fontWeight: "800", fontSize: 12, color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: 80, gap: spacing.sm },
  empty: { color: colors.textSecondary, textAlign: "center", padding: spacing.xl },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.md, gap: 4 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  name: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  sub: { fontSize: 12, color: colors.textSecondary },
  ratePill: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#FEF3C7", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  ratePillText: { fontWeight: "900", color: "#854D0E", fontSize: 13 },
  statsRow: { flexDirection: "row", gap: 12, marginTop: 6 },
  stat: {},
  statNum: { fontSize: 20, fontWeight: "900", color: colors.textPrimary },
  statLbl: { fontSize: 10, fontWeight: "800", color: colors.textSecondary, letterSpacing: 1, textTransform: "uppercase" },
  noteBox: { backgroundColor: colors.bgSecondary, padding: 8, borderRadius: radius.md, marginTop: 4 },
  noteRate: { color: "#F59E0B", fontWeight: "900", fontSize: 12 },
  noteText: { fontSize: 13, color: colors.textPrimary, marginTop: 2 },
});

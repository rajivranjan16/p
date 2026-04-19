import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Stats {
  total_customers: number;
  total_workers: number;
  active_subs: number;
  todays_logs: number;
  completed_today: number;
  pending_today: number;
  revenue: number;
  disputes: number;
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    try {
      const { data } = await api.get("/admin/stats");
      setStats(data);
    } catch (e: any) {
      console.log("stats error", e?.response?.data || e.message);
    }
  }

  useFocusEffect(
    useCallback(() => {
      load();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const completionRate = stats && stats.active_subs > 0
    ? Math.round((stats.completed_today / stats.active_subs) * 100)
    : 0;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.kicker}>OPERATIONS</Text>
        <Text style={styles.h1}>Dashboard</Text>
        <Text style={styles.sub}>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</Text>

        <View style={styles.grid}>
          <Kpi
            big={`₹${((stats?.revenue || 0) / 1000).toFixed(1)}K`}
            label="Monthly Revenue"
            tint={colors.surfaceInverse}
            fg="#fff"
            testID="admin-kpi-revenue"
          />
          <Kpi big={String(stats?.active_subs ?? "—")} label="Active Subs" />
        </View>
        <View style={styles.grid}>
          <Kpi big={String(stats?.completed_today ?? "—")} label="Completed today" tint={colors.successBg} fg="#065F46" />
          <Kpi big={String(stats?.pending_today ?? "—")} label="Pending today" tint={colors.pendingBg} fg="#9A3412" />
        </View>

        <View style={styles.bigCard}>
          <Text style={styles.bigCardLabel}>TODAY'S COMPLETION</Text>
          <Text style={styles.bigCardValue}>{completionRate}%</Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${completionRate}%` }]} />
          </View>
          <Text style={styles.bigCardSub}>{stats?.completed_today || 0} of {stats?.active_subs || 0} washes completed</Text>
        </View>

        <View style={styles.row}>
          <MiniCard icon="people" value={String(stats?.total_customers ?? "—")} label="Customers" />
          <MiniCard icon="briefcase-outline" value={String(stats?.total_workers ?? "—")} label="Workers" />
          <MiniCard icon="warning-outline" value={String(stats?.disputes ?? "—")} label="Disputes" color={colors.error} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Kpi({ big, label, tint, fg, testID }: { big: string; label: string; tint?: string; fg?: string; testID?: string }) {
  return (
    <View style={[styles.kpi, tint ? { backgroundColor: tint } : null]} testID={testID}>
      <Text style={[styles.kpiBig, fg ? { color: fg } : null]}>{big}</Text>
      <Text style={[styles.kpiLabel, fg ? { color: fg === "#fff" ? "#A1A1AA" : fg } : null]}>{label}</Text>
    </View>
  );
}

function MiniCard({ icon, value, label, color }: { icon: any; value: string; label: string; color?: string }) {
  return (
    <View style={styles.mini}>
      <Ionicons name={icon} size={22} color={color || colors.textPrimary} />
      <Text style={[styles.miniValue, color ? { color } : null]}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.sm },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 40, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4 },
  sub: { color: colors.textSecondary, fontSize: 14, marginBottom: spacing.md },
  grid: { flexDirection: "row", gap: spacing.sm },
  kpi: { flex: 1, backgroundColor: colors.bgSecondary, padding: spacing.lg, borderRadius: radius.xl, minHeight: 110, justifyContent: "space-between" },
  kpiBig: { fontSize: 32, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1 },
  kpiLabel: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, color: colors.textSecondary, textTransform: "uppercase", marginTop: spacing.sm },
  bigCard: { backgroundColor: colors.surfaceInverse, padding: spacing.lg, borderRadius: radius.xl, marginTop: spacing.sm },
  bigCardLabel: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: "#A1A1AA" },
  bigCardValue: { fontSize: 56, fontWeight: "900", color: "#fff", letterSpacing: -2, marginTop: 4 },
  progressTrack: { height: 8, backgroundColor: "#27272A", borderRadius: 4, marginTop: spacing.sm, overflow: "hidden" },
  progressFill: { height: 8, backgroundColor: colors.brand, borderRadius: 4 },
  bigCardSub: { color: "#A1A1AA", marginTop: spacing.sm, fontSize: 13, fontWeight: "600" },
  row: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  mini: { flex: 1, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, gap: 4 },
  miniValue: { fontSize: 22, fontWeight: "900", color: colors.textPrimary, letterSpacing: -0.5 },
  miniLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1, color: colors.textSecondary, textTransform: "uppercase" },
});

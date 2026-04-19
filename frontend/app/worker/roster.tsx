import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Platform, Switch, Linking, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { useAuth } from "../../src/lib/auth";
import { colors, radius, spacing } from "../../src/lib/theme";

interface RosterItem {
  id: string;
  make: string;
  model: string;
  license_plate: string;
  parking_spot: string;
  society: string;
  color: string;
  customer_name: string;
  customer_phone: string;
  customer_lat?: number;
  customer_lng?: number;
  customer_address?: string;
  time_slot: string;
  status: "pending" | "in_progress" | "completed";
  log_id?: string;
}

export default function Roster() {
  const [items, setItems] = useState<RosterItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const { user } = useAuth();
  const router = useRouter();

  async function load() {
    try {
      const [{ data: roster }, { data: avail }] = await Promise.all([
        api.get("/worker/roster"),
        api.get<{ is_active: boolean }>("/worker/availability"),
      ]);
      setItems(roster);
      setIsActive(avail.is_active);
    } catch (e: any) {
      // eslint-disable-next-line no-console
      console.log("roster error", e?.response?.data || e.message);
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

  async function toggleActive(value: boolean) {
    setIsActive(value);
    try {
      await api.patch("/worker/availability", { is_active: value });
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
      setIsActive(!value);
    }
  }

  function openNavigation(item: RosterItem) {
    const { customer_lat, customer_lng, society, parking_spot } = item;
    let url: string;
    if (customer_lat != null && customer_lng != null) {
      url = `https://www.google.com/maps/dir/?api=1&destination=${customer_lat},${customer_lng}`;
    } else {
      const q = encodeURIComponent(`${society} ${parking_spot}`);
      url = `https://www.google.com/maps/search/?api=1&query=${q}`;
    }
    Linking.openURL(url).catch(() => {});
  }

  function callCustomer(phone: string) {
    Linking.openURL(`tel:${phone}`).catch(() => {});
  }

  const completed = items.filter((i) => i.status === "completed").length;
  const pending = items.length - completed;

  const grouped: Record<string, RosterItem[]> = {};
  for (const it of items) {
    (grouped[it.society] = grouped[it.society] || []).push(it);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.kicker}>
          SHIFT · {new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
        </Text>
        <Text style={styles.h1}>Hi, {user?.name?.split(" ")[0]}</Text>

        {/* Active toggle */}
        <View style={[styles.toggleCard, isActive ? styles.toggleActive : styles.toggleInactive]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleTitle}>{isActive ? "You're online" : "You're offline"}</Text>
            <Text style={styles.toggleSub}>
              {isActive ? "Receiving new assignments" : "Not accepting new jobs"}
            </Text>
          </View>
          <Switch
            value={isActive}
            onValueChange={toggleActive}
            trackColor={{ false: "#D4D4D8", true: "#22C55E" }}
            thumbColor="#fff"
            testID="worker-availability-toggle"
          />
        </View>

        <View style={styles.statsRow}>
          <Stat big={String(items.length)} label="Today" />
          <Stat big={String(completed)} label="Done" color={colors.success} />
          <Stat big={String(pending)} label="Pending" color={colors.pending} />
        </View>

        {Object.entries(grouped).map(([society, list]) => (
          <View key={society} style={styles.group}>
            <View style={styles.societyRow}>
              <Ionicons name="location" size={16} color={colors.brand} />
              <Text style={styles.societyName}>{society}</Text>
              <Text style={styles.societyCount}>{list.length} CARS</Text>
            </View>
            {list.map((it, idx) => (
              <View key={it.id} style={styles.rosterItem} testID="worker-roster-item">
                <View style={styles.topLine}>
                  <View style={styles.routeNumberBox}>
                    <Text style={styles.routeNumber}>{String(idx + 1).padStart(2, "0")}</Text>
                  </View>
                  <View style={styles.timePill}>
                    <Ionicons name="time-outline" size={12} color={colors.brand} />
                    <Text style={styles.timeText}>{it.time_slot}</Text>
                  </View>
                  <StatusIcon status={it.status} />
                </View>

                <Text style={styles.spot}>{it.parking_spot}</Text>
                <Text style={styles.plate}>{it.license_plate}</Text>
                <Text style={styles.carText}>
                  {it.color} {it.make} {it.model} · {it.customer_name}
                </Text>

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.detailsBtn]}
                    onPress={() =>
                      router.push({ pathname: "/worker/booking", params: { vehicle_id: it.id, slot_id: it.slot_id } })
                    }
                    testID="roster-details-btn"
                  >
                    <Ionicons name="information-circle" size={14} color={colors.textPrimary} />
                    <Text style={[styles.actionText, { color: colors.textPrimary }]}>Details</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.actionBtn} onPress={() => openNavigation(it)} testID="navigate-btn">
                    <Ionicons name="navigate" size={14} color="#fff" />
                    <Text style={styles.actionText}>Navigate</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.actionBtn, styles.callBtn]} onPress={() => callCustomer(it.customer_phone)}>
                    <Ionicons name="call" size={14} color={colors.textPrimary} />
                    <Text style={[styles.actionText, { color: colors.textPrimary }]}>Call</Text>
                  </TouchableOpacity>
                  {it.status !== "completed" && (
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.startBtn]}
                      onPress={() =>
                        router.push({
                          pathname: "/worker/workflow",
                          params: {
                            vehicle_id: it.id,
                            log_id: it.log_id || "",
                            plate: it.license_plate,
                            make: it.make,
                            model: it.model,
                            spot: it.parking_spot,
                            society: it.society,
                            customer: it.customer_name,
                            color: it.color,
                          },
                        })
                      }
                    >
                      <Ionicons name="play" size={14} color="#fff" />
                      <Text style={styles.actionText}>{it.status === "in_progress" ? "Resume" : "Start"}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))}
          </View>
        ))}

        {items.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>
              {isActive ? "No vehicles assigned today." : "You're offline — switch on to get assignments."}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ big, label, color }: { big: string; label: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statBig, color ? { color } : null]}>{big}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function StatusIcon({ status }: { status: string }) {
  if (status === "completed") return <Ionicons name="checkmark-circle" size={26} color={colors.success} />;
  if (status === "in_progress") return <Ionicons name="time" size={26} color={colors.brand} />;
  return <Ionicons name="ellipse-outline" size={24} color={colors.textSecondary} />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 36, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4 },
  toggleCard: { flexDirection: "row", alignItems: "center", padding: spacing.md, borderRadius: radius.lg, borderWidth: 1.5 },
  toggleActive: { backgroundColor: "#F0FDF4", borderColor: "#BBF7D0" },
  toggleInactive: { backgroundColor: colors.bgSecondary, borderColor: colors.border },
  toggleTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  toggleSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  statsRow: { flexDirection: "row", gap: spacing.sm },
  stat: { flex: 1, backgroundColor: colors.bgSecondary, padding: spacing.md, borderRadius: radius.lg },
  statBig: { fontSize: 32, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1 },
  statLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1.5, color: colors.textSecondary, textTransform: "uppercase", marginTop: 2 },
  group: { gap: spacing.sm },
  societyRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginTop: spacing.md },
  societyName: { fontSize: 15, fontWeight: "900", color: colors.textPrimary, flex: 1 },
  societyCount: { fontSize: 10, fontWeight: "900", letterSpacing: 1.5, color: colors.textSecondary },
  rosterItem: { padding: spacing.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.lg, gap: 4 },
  topLine: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  routeNumberBox: { width: 36, height: 36, backgroundColor: colors.textPrimary, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  routeNumber: { color: "#fff", fontWeight: "900", fontSize: 14 },
  timePill: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.brandLight, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.full, alignSelf: "flex-start" },
  timeText: { fontSize: 12, fontWeight: "900", color: colors.brand, letterSpacing: 1 },
  spot: { fontSize: 11, fontWeight: "900", letterSpacing: 1, color: colors.textSecondary, textTransform: "uppercase", marginTop: 8 },
  plate: { fontSize: 20, fontWeight: "900", letterSpacing: 3, color: colors.textPrimary, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }), marginTop: 2 },
  carText: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  actionsRow: { flexDirection: "row", gap: 6, marginTop: spacing.sm, flexWrap: "wrap" },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.brand },
  actionText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  callBtn: { backgroundColor: colors.bgSecondary },
  detailsBtn: { backgroundColor: colors.bgSecondary },
  startBtn: { backgroundColor: colors.textPrimary },
  empty: { padding: spacing.xl, alignItems: "center" },
  emptyText: { color: colors.textSecondary, textAlign: "center" },
});

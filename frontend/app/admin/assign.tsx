import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Booking {
  id: string; time_slot: string; status: string; worker_id?: string;
  vehicle?: { license_plate?: string; parking_spot?: string; society?: string; make?: string; model?: string };
  customer?: { name?: string; phone?: string };
  worker?: { name?: string } | null;
}
interface Worker { id: string; name: string; phone: string; is_active?: boolean; assigned_here?: boolean; assigned_count_on_date: number; assigned_societies?: string[]; }
interface SocietyGroup { society: string; bookings: Booking[]; workers: Worker[]; }

function todayKey() { return new Date().toISOString().slice(0, 10); }

export default function AssignBySociety() {
  const router = useRouter();
  const [date, setDate] = useState(todayKey());
  const [groups, setGroups] = useState<SocietyGroup[]>([]);
  const [assignFor, setAssignFor] = useState<{ society: string; booking: Booking; workers: Worker[] } | null>(null);

  async function load() {
    try {
      const { data } = await api.get<SocietyGroup[]>(`/admin/slots-by-society?date=${date}`);
      setGroups(data);
    } catch {}
  }
  useFocusEffect(useCallback(() => { load(); }, [date]));

  async function allocate(slotId: string, workerId: string) {
    try {
      await api.patch("/admin/slots/allocate", { slot_id: slotId, worker_id: workerId });
      setAssignFor(null);
      await load();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    }
  }

  const nextDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() + i);
    return { key: d.toISOString().slice(0, 10), label: i === 0 ? "Today" : d.toLocaleDateString("en-IN", { weekday: "short" }), sub: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) };
  });

  const totalBookings = groups.reduce((n, g) => n + g.bookings.length, 0);
  const unassigned = groups.reduce((n, g) => n + g.bookings.filter(b => !b.worker_id).length, 0);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}><Ionicons name="arrow-back" size={24} color={colors.textPrimary} /></TouchableOpacity>
        <Text style={styles.topTitle}>Assign by society</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.statsRow}>
          <Stat big={String(groups.length)} label="Societies" />
          <Stat big={String(totalBookings)} label="Bookings" />
          <Stat big={String(unassigned)} label="Unassigned" color={unassigned ? colors.error : colors.success} />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {nextDays.map((d) => (
            <TouchableOpacity key={d.key} style={[styles.dateBox, date === d.key && styles.dateBoxActive]} onPress={() => setDate(d.key)}>
              <Text style={[styles.dateLabel, date === d.key && { color: "#fff" }]}>{d.label}</Text>
              <Text style={[styles.dateSub, date === d.key && { color: "#E5E7EB" }]}>{d.sub}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {groups.length === 0 && <Text style={styles.empty}>No bookings for this date.</Text>}

        {groups.map((g) => (
          <View key={g.society} style={styles.group}>
            <View style={styles.groupHeader}>
              <Ionicons name="business" size={16} color={colors.brand} />
              <Text style={styles.societyName}>{g.society}</Text>
              <Text style={styles.groupCount}>{g.bookings.length} BOOKING{g.bookings.length === 1 ? "" : "S"}</Text>
            </View>
            {g.bookings.map((b) => (
              <View key={b.id} style={styles.booking} testID="society-booking">
                <View style={{ flex: 1 }}>
                  <Text style={styles.time}>{b.time_slot}</Text>
                  <Text style={styles.plate}>{b.vehicle?.license_plate || "—"}</Text>
                  <Text style={styles.sub}>{b.vehicle?.parking_spot} · {b.customer?.name}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.assignBtn, !b.worker_id && styles.assignBtnEmpty]}
                  onPress={() => setAssignFor({ society: g.society, booking: b, workers: g.workers })}
                  testID="society-assign-btn"
                >
                  <Ionicons name={b.worker_id ? "swap-horizontal" : "person-add"} size={14} color={b.worker_id ? colors.textPrimary : "#fff"} />
                  <Text style={[styles.assignText, !b.worker_id && { color: "#fff" }]}>
                    {b.worker?.name || "Assign"}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>

      <Modal visible={!!assignFor} transparent animationType="slide" onRequestClose={() => setAssignFor(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Assign to {assignFor?.society}</Text>
            <Text style={styles.modalSub}>
              {assignFor?.booking?.time_slot} · {assignFor?.booking?.vehicle?.license_plate}
            </Text>
            <ScrollView contentContainerStyle={{ gap: 8 }}>
              {assignFor?.workers.map((w) => {
                const conflict = w.assigned_count_on_date >= 6;
                const disabled = w.is_active === false || conflict;
                return (
                  <TouchableOpacity
                    key={w.id}
                    disabled={disabled}
                    style={[styles.workerRow, disabled && { opacity: 0.45 }]}
                    onPress={() => assignFor && allocate(assignFor.booking.id, w.id)}
                    testID={`assign-worker-${w.id}`}
                  >
                    <View style={[styles.dot, { backgroundColor: w.is_active === false ? colors.textSecondary : colors.success }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.workerName}>{w.name} {w.assigned_here && <Text style={styles.workerTag}>· preferred</Text>}</Text>
                      <Text style={styles.workerSub}>
                        {w.is_active === false ? "Offline" : `Load: ${w.assigned_count_on_date} today`}
                        {conflict ? " · over capacity" : ""}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
            <TouchableOpacity onPress={() => setAssignFor(null)} style={{ alignItems: "center", padding: 10 }}>
              <Text style={{ color: colors.textSecondary, fontWeight: "700" }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  topTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: 80, gap: spacing.md },
  statsRow: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, backgroundColor: colors.bgSecondary, padding: spacing.md, borderRadius: radius.lg },
  statBig: { fontSize: 26, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1 },
  statLabel: { fontSize: 10, fontWeight: "900", letterSpacing: 1.5, color: colors.textSecondary, textTransform: "uppercase", marginTop: 2 },
  dateBox: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, minWidth: 70, alignItems: "center" },
  dateBoxActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  dateLabel: { fontSize: 12, fontWeight: "900", color: colors.textPrimary },
  dateSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  empty: { color: colors.textSecondary, textAlign: "center", padding: spacing.xl },
  group: { gap: 8 },
  groupHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  societyName: { flex: 1, fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  groupCount: { fontSize: 10, fontWeight: "900", letterSpacing: 1.5, color: colors.textSecondary },
  booking: { flexDirection: "row", alignItems: "center", gap: 8, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg },
  time: { fontSize: 13, fontWeight: "900", color: colors.brand, letterSpacing: 0.5 },
  plate: { fontSize: 16, fontWeight: "900", letterSpacing: 2, color: colors.textPrimary, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }), marginTop: 2 },
  sub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  assignBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.bgSecondary, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.md },
  assignBtnEmpty: { backgroundColor: colors.error },
  assignText: { fontWeight: "800", fontSize: 12, color: colors.textPrimary },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: 10, maxHeight: "80%" },
  handle: { width: 48, height: 5, backgroundColor: colors.bgTertiary, borderRadius: 999, alignSelf: "center" },
  modalTitle: { fontSize: 20, fontWeight: "900", color: colors.textPrimary },
  modalSub: { fontSize: 13, color: colors.textSecondary },
  workerRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, backgroundColor: colors.bgSecondary, borderRadius: radius.md },
  dot: { width: 10, height: 10, borderRadius: 5 },
  workerName: { fontWeight: "900", color: colors.textPrimary, fontSize: 14 },
  workerTag: { color: colors.brand, fontWeight: "800", fontSize: 11 },
  workerSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
});

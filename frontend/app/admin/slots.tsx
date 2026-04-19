import { useCallback, useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput, Modal, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Slot { id: string; date: string; time_slot: string; status: string; vehicle?: any; customer?: any; worker?: any; worker_id?: string; }
interface Worker { id: string; name: string; is_active?: boolean; }

function todayKey() { return new Date().toISOString().slice(0, 10); }

export default function AdminSlots() {
  const [date, setDate] = useState(todayKey());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [timeSlots, setTimeSlots] = useState<string[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [newSlot, setNewSlot] = useState("");
  const [assignFor, setAssignFor] = useState<Slot | null>(null);

  async function load() {
    try {
      const [s, w, t] = await Promise.all([
        api.get<Slot[]>(`/admin/slots?date=${date}`),
        api.get<Worker[]>("/admin/workers"),
        api.get<{ time_slots: string[] }>("/admin/time-slots"),
      ]);
      setSlots(s.data);
      setWorkers(w.data);
      setTimeSlots(t.data.time_slots);
    } catch {}
  }

  useFocusEffect(useCallback(() => { load(); }, []));
  useEffect(() => { load(); }, [date]);

  async function addTimeSlot() {
    if (!/^\d{2}:\d{2}-\d{2}:\d{2}$/.test(newSlot)) {
      Alert.alert("Invalid", "Use HH:MM-HH:MM format (e.g., 12:00-13:00)");
      return;
    }
    try {
      const { data } = await api.post<{ time_slots: string[] }>("/admin/time-slots", { time_slot: newSlot });
      setTimeSlots(data.time_slots);
      setAddOpen(false);
      setNewSlot("");
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    }
  }

  async function removeTimeSlot(ts: string) {
    Alert.alert("Remove slot", `Remove ${ts}? Existing bookings stay.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove", style: "destructive", onPress: async () => {
          try {
            const { data } = await api.delete<{ time_slots: string[] }>(`/admin/time-slots/${ts}`);
            setTimeSlots(data.time_slots);
          } catch (e: any) { Alert.alert("Error", e?.response?.data?.detail || e.message); }
        }
      }
    ]);
  }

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

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.kicker}>OPS · SCHEDULE</Text>
        <Text style={styles.h1}>Slots</Text>

        {/* Time slot management */}
        <View style={styles.section}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Time slots</Text>
            <TouchableOpacity style={styles.addBtn} onPress={() => setAddOpen(true)} testID="add-time-slot-btn">
              <Ionicons name="add" size={16} color="#fff" />
              <Text style={styles.addBtnText}>Add</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.tsRow}>
            {timeSlots.map((t) => (
              <TouchableOpacity key={t} style={styles.tsChip} onLongPress={() => removeTimeSlot(t)}>
                <Text style={styles.tsChipText}>{t}</Text>
                <TouchableOpacity onPress={() => removeTimeSlot(t)} hitSlop={10}>
                  <Ionicons name="close" size={14} color={colors.error} />
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.hint}>Long-press or tap × to remove. Changes apply to new bookings.</Text>
        </View>

        <Text style={styles.sectionTitle}>Bookings</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {nextDays.map((d) => (
            <TouchableOpacity key={d.key} style={[styles.dateBox, date === d.key && styles.dateBoxActive]} onPress={() => setDate(d.key)}>
              <Text style={[styles.dateLabel, date === d.key && { color: "#fff" }]}>{d.label}</Text>
              <Text style={[styles.dateSub, date === d.key && { color: "#E5E7EB" }]}>{d.sub}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {slots.length === 0 && <Text style={styles.empty}>No bookings on this date.</Text>}
        {slots.map((s) => (
          <View key={s.id} style={styles.bookingCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.timeSlot}>{s.time_slot}</Text>
              <View style={[styles.pill, { backgroundColor: s.status === "completed" ? colors.successBg : colors.brandLight }]}>
                <Text style={[styles.pillText, { color: s.status === "completed" ? "#065F46" : colors.brand }]}>{s.status.toUpperCase()}</Text>
              </View>
            </View>
            <Text style={styles.plate}>{s.vehicle?.license_plate || "—"}</Text>
            <Text style={styles.sub}>{s.vehicle?.society} · {s.vehicle?.parking_spot}</Text>
            <Text style={styles.sub}>Customer: {s.customer?.name}</Text>
            <TouchableOpacity style={styles.assignBtn} onPress={() => setAssignFor(s)} testID="assign-worker-btn">
              <Ionicons name="person-circle-outline" size={16} color={colors.textPrimary} />
              <Text style={styles.assignText}>Worker: {s.worker?.name || "Unassigned — tap to assign"}</Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>

      {/* Add time-slot modal */}
      <Modal visible={addOpen} transparent animationType="slide" onRequestClose={() => setAddOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Add time slot</Text>
            <TextInput
              style={styles.input}
              value={newSlot}
              onChangeText={setNewSlot}
              placeholder="HH:MM-HH:MM (e.g., 12:00-13:00)"
              placeholderTextColor={colors.textSecondary}
              keyboardType={Platform.OS === "ios" ? "numbers-and-punctuation" : "default"}
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={addTimeSlot}
              testID="confirm-add-slot"
            >
              <Text style={styles.primaryBtnText}>Add</Text>
            </TouchableOpacity>
            <Text style={styles.hint}>Use 24-hour format range, e.g., 12:00-13:00</Text>
            <TouchableOpacity onPress={() => setAddOpen(false)} style={{ alignItems: "center", padding: 10 }}>
              <Text style={{ color: colors.textSecondary, fontWeight: "700" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Assign worker modal */}
      <Modal visible={!!assignFor} transparent animationType="slide" onRequestClose={() => setAssignFor(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Assign worker</Text>
            <Text style={{ color: colors.textSecondary }}>Choose an active worker.</Text>
            {workers.map((w) => (
              <TouchableOpacity
                key={w.id}
                style={[styles.workerRow, w.is_active === false && { opacity: 0.5 }]}
                onPress={() => assignFor && allocate(assignFor.id, w.id)}
                disabled={w.is_active === false}
              >
                <View style={[styles.dot, { backgroundColor: w.is_active === false ? colors.textSecondary : colors.success }]} />
                <Text style={styles.workerName}>{w.name}</Text>
                <Text style={styles.workerStatus}>{w.is_active === false ? "offline" : "online"}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity onPress={() => setAssignFor(null)} style={{ alignItems: "center", padding: 10 }}>
              <Text style={{ color: colors.textSecondary, fontWeight: "700" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 36, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4, marginBottom: spacing.sm },
  section: { gap: 6 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.textPrimary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.md },
  addBtnText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  tsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tsChip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.bgSecondary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md },
  tsChipText: { fontWeight: "900", color: colors.textPrimary, fontSize: 13 },
  hint: { fontSize: 11, color: colors.textSecondary, marginTop: 4 },
  dateBox: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, minWidth: 70, alignItems: "center" },
  dateBoxActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  dateLabel: { fontSize: 12, fontWeight: "900", color: colors.textPrimary },
  dateSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  bookingCard: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.md, gap: 4 },
  timeSlot: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  plate: { fontSize: 18, fontWeight: "900", letterSpacing: 2, color: colors.textPrimary, marginTop: 2, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  sub: { fontSize: 12, color: colors.textSecondary },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  pillText: { fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  assignBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.bgSecondary, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.md, marginTop: 6 },
  assignText: { fontWeight: "800", fontSize: 13, color: colors.textPrimary },
  empty: { color: colors.textSecondary, textAlign: "center", padding: spacing.xl },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: spacing.sm },
  handle: { width: 48, height: 5, backgroundColor: colors.bgTertiary, borderRadius: 999, alignSelf: "center" },
  modalTitle: { fontSize: 22, fontWeight: "900", color: colors.textPrimary },
  input: { backgroundColor: colors.bgSecondary, borderRadius: radius.lg, padding: spacing.md, fontSize: 18, fontWeight: "900", letterSpacing: 2, color: colors.textPrimary },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: 14, borderRadius: radius.lg, alignItems: "center" },
  primaryBtnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  workerRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, backgroundColor: colors.bgSecondary, borderRadius: radius.md },
  dot: { width: 10, height: 10, borderRadius: 5 },
  workerName: { flex: 1, fontWeight: "800", color: colors.textPrimary },
  workerStatus: { fontSize: 11, fontWeight: "800", color: colors.textSecondary, textTransform: "uppercase", letterSpacing: 1 },
});

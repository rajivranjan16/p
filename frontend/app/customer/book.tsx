import { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Vehicle { id: string; make: string; model: string; license_plate: string; society: string; parking_spot: string; }
interface Slot { id: string; vehicle_id: string; date: string; time_slot: string; status: string; vehicle?: Vehicle; }

function nextDays(n: number) {
  const out: { key: string; label: string; sub: string; isToday: boolean }[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    out.push({
      key: d.toISOString().slice(0, 10),
      label: i === 0 ? "Today" : d.toLocaleDateString("en-IN", { weekday: "short" }),
      sub: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      isToday: i === 0,
    });
  }
  return out;
}

export default function BookSlot() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [mySlots, setMySlots] = useState<Slot[]>([]);
  const [activeVehicle, setActiveVehicle] = useState<string | null>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [availability, setAvailability] = useState<{ time_slot: string; available: number; capacity: number }[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resched, setResched] = useState<Slot | null>(null);

  const days = nextDays(7);

  async function loadVehicles() {
    const { data } = await api.get<Vehicle[]>("/vehicles");
    setVehicles(data);
    if (data.length && !activeVehicle) setActiveVehicle(data[0].id);
  }

  async function loadSlots() {
    const { data } = await api.get<Slot[]>("/slots/mine");
    setMySlots(data);
  }

  async function loadAvailability() {
    const { data } = await api.get(`/slots/available?date=${date}`);
    setAvailability(data);
  }

  useFocusEffect(
    useCallback(() => {
      loadVehicles();
      loadSlots();
    }, [])
  );

  useEffect(() => { loadAvailability(); }, [date]);

  async function book() {
    if (!activeVehicle || !selectedSlot) return;
    setLoading(true);
    try {
      await api.post("/slots", { vehicle_id: activeVehicle, date, time_slot: selectedSlot });
      setSelectedSlot(null);
      await loadSlots();
      await loadAvailability();
      Alert.alert("Slot booked", `${date} · ${selectedSlot}`);
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setLoading(false);
    }
  }

  async function doReschedule(newDate: string, newTime: string) {
    if (!resched) return;
    try {
      await api.patch(`/slots/${resched.id}/reschedule`, { date: newDate, time_slot: newTime });
      setResched(null);
      await loadSlots();
      Alert.alert("Rescheduled", `${newDate} · ${newTime}`);
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    }
  }

  async function cancelSlot(s: Slot) {
    try {
      await api.delete(`/slots/${s.id}`);
      await loadSlots();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.kicker}>SCHEDULE</Text>
        <Text style={styles.h1}>Book a wash</Text>

        {vehicles.length === 0 ? (
          <View style={styles.empty}><Text style={styles.emptyText}>Add a vehicle first to book slots.</Text></View>
        ) : (
          <>
            <Text style={styles.label}>Vehicle</Text>
            <View style={styles.chipRow}>
              {vehicles.map((v) => (
                <TouchableOpacity
                  key={v.id}
                  style={[styles.chip, activeVehicle === v.id && styles.chipActive]}
                  onPress={() => setActiveVehicle(v.id)}
                >
                  <Text style={[styles.chipText, activeVehicle === v.id && { color: "#fff" }]}>{v.license_plate}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Date</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {days.map((d) => (
                <TouchableOpacity
                  key={d.key}
                  style={[styles.dateBox, date === d.key && styles.dateBoxActive]}
                  onPress={() => setDate(d.key)}
                >
                  <Text style={[styles.dateLabel, date === d.key && { color: "#fff" }]}>{d.label}</Text>
                  <Text style={[styles.dateSub, date === d.key && { color: "#E5E7EB" }]}>{d.sub}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.label}>Time slot</Text>
            <View style={styles.slotsGrid}>
              {availability.map((s) => {
                const disabled = s.available <= 0;
                const active = selectedSlot === s.time_slot;
                return (
                  <TouchableOpacity
                    key={s.time_slot}
                    disabled={disabled}
                    style={[styles.slotBox, active && styles.slotBoxActive, disabled && styles.slotBoxDisabled]}
                    onPress={() => setSelectedSlot(s.time_slot)}
                    testID={`slot-${s.time_slot}`}
                  >
                    <Text style={[styles.slotTime, active && { color: "#fff" }, disabled && { color: colors.textSecondary }]}>{s.time_slot}</Text>
                    <Text style={[styles.slotCap, active && { color: "#D1D5DB" }]}>
                      {disabled ? "Full" : `${s.available} left`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, (!selectedSlot || loading) && styles.btnDisabled]}
              onPress={book}
              disabled={!selectedSlot || loading}
              testID="book-slot-btn"
            >
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Confirm booking</Text>}
            </TouchableOpacity>

            <Text style={[styles.label, { marginTop: spacing.xl }]}>My bookings</Text>
            {mySlots.length === 0 && <Text style={styles.emptyText}>No bookings yet.</Text>}
            {mySlots.map((s) => (
              <View key={s.id} style={styles.bookingCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.bookDate}>{new Date(s.date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })} · {s.time_slot}</Text>
                  <Text style={styles.bookPlate}>{s.vehicle?.license_plate}</Text>
                  <View style={[styles.pill, { backgroundColor: s.status === "completed" ? colors.successBg : colors.brandLight }]}>
                    <Text style={[styles.pillText, { color: s.status === "completed" ? "#065F46" : colors.brand }]}>{s.status.toUpperCase()}</Text>
                  </View>
                </View>
                {s.status !== "completed" && (
                  <View style={{ gap: 6 }}>
                    <TouchableOpacity style={styles.actionBtn} onPress={() => setResched(s)}>
                      <Ionicons name="swap-horizontal" size={16} color={colors.textPrimary} />
                      <Text style={styles.actionText}>Reschedule</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: colors.errorBg }]}
                      onPress={() => cancelSlot(s)}
                    >
                      <Text style={[styles.actionText, { color: colors.error }]}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))}
          </>
        )}
      </ScrollView>

      <Modal visible={!!resched} transparent animationType="slide" onRequestClose={() => setResched(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Reschedule</Text>
            <RescheduleForm onDone={doReschedule} onCancel={() => setResched(null)} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function RescheduleForm({ onDone, onCancel }: { onDone: (d: string, t: string) => void; onCancel: () => void }) {
  const days = nextDays(7);
  const [date, setDate] = useState(days[0].key);
  const [time, setTime] = useState<string | null>(null);
  const [avail, setAvail] = useState<any[]>([]);
  useEffect(() => {
    api.get(`/slots/available?date=${date}`).then((r) => setAvail(r.data));
  }, [date]);
  return (
    <View style={{ gap: 12 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {days.map((d) => (
          <TouchableOpacity key={d.key} style={[styles.dateBox, date === d.key && styles.dateBoxActive]} onPress={() => setDate(d.key)}>
            <Text style={[styles.dateLabel, date === d.key && { color: "#fff" }]}>{d.label}</Text>
            <Text style={[styles.dateSub, date === d.key && { color: "#E5E7EB" }]}>{d.sub}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={styles.slotsGrid}>
        {avail.map((s) => (
          <TouchableOpacity
            key={s.time_slot}
            disabled={s.available <= 0}
            style={[styles.slotBox, time === s.time_slot && styles.slotBoxActive, s.available <= 0 && styles.slotBoxDisabled]}
            onPress={() => setTime(s.time_slot)}
          >
            <Text style={[styles.slotTime, time === s.time_slot && { color: "#fff" }]}>{s.time_slot}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity
        style={[styles.primaryBtn, !time && styles.btnDisabled]}
        disabled={!time}
        onPress={() => time && onDone(date, time)}
      >
        <Text style={styles.primaryBtnText}>Confirm</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onCancel} style={{ alignItems: "center", padding: 10 }}>
        <Text style={{ color: colors.textSecondary, fontWeight: "700" }}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.sm },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 38, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4, marginBottom: spacing.md },
  label: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, textTransform: "uppercase", color: colors.textPrimary, marginTop: spacing.md, marginBottom: 6 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.border },
  chipActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  chipText: { fontWeight: "800", color: colors.textPrimary, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  dateBox: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, minWidth: 74, alignItems: "center" },
  dateBoxActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  dateLabel: { fontSize: 13, fontWeight: "900", color: colors.textPrimary },
  dateSub: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  slotsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  slotBox: { flexBasis: "23%", flexGrow: 1, paddingVertical: 14, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.border, alignItems: "center" },
  slotBoxActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  slotBoxDisabled: { backgroundColor: colors.bgSecondary, borderColor: colors.bgSecondary },
  slotTime: { fontSize: 15, fontWeight: "900", color: colors.textPrimary },
  slotCap: { fontSize: 10, fontWeight: "700", color: colors.textSecondary, marginTop: 2 },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: spacing.md + 2, borderRadius: radius.lg, alignItems: "center", marginTop: spacing.md },
  primaryBtnText: { color: "#fff", fontSize: 17, fontWeight: "800" },
  btnDisabled: { opacity: 0.4 },
  bookingCard: { flexDirection: "row", gap: 10, padding: spacing.md, borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.border, marginTop: 8, alignItems: "center" },
  bookDate: { fontSize: 14, fontWeight: "900", color: colors.textPrimary },
  bookPlate: { fontSize: 15, fontWeight: "900", letterSpacing: 3, color: colors.textPrimary, marginTop: 4, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  pill: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, marginTop: 6 },
  pillText: { fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.md, backgroundColor: colors.bgSecondary },
  actionText: { fontSize: 12, fontWeight: "800", color: colors.textPrimary },
  empty: { padding: spacing.xl, alignItems: "center" },
  emptyText: { color: colors.textSecondary },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: spacing.md },
  handle: { width: 48, height: 5, backgroundColor: colors.bgTertiary, borderRadius: 999, alignSelf: "center" },
  modalTitle: { fontSize: 22, fontWeight: "900", color: colors.textPrimary, textAlign: "center" },
});

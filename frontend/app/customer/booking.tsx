import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Image, ActivityIndicator, TouchableOpacity, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

function fmtTime(iso?: string | null) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

export default function CustomerBookingDetail() {
  const { log_id, slot_id } = useLocalSearchParams<{ log_id?: string; slot_id?: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [log, setLog] = useState<any>(null);
  const [slot, setSlot] = useState<any>(null);
  const [vehicle, setVehicle] = useState<any>(null);
  const [worker, setWorker] = useState<any>(null);

  async function load() {
    setLoading(true);
    try {
      const [logsRes, slotsRes, vehRes] = await Promise.all([
        api.get("/customer/history"),
        api.get("/slots/mine"),
        api.get("/vehicles"),
      ]);
      const l = (logsRes.data || []).find((x: any) => x.id === log_id) || null;
      const s = (slotsRes.data || []).find((x: any) => x.id === slot_id || x.id === l?.slot_id) || null;
      const vid = l?.vehicle_id || s?.vehicle_id;
      const v = (vehRes.data || []).find((x: any) => x.id === vid);
      setLog(l);
      setSlot(s || (l ? { date: l.day, time_slot: "—", vehicle_id: l.vehicle_id, worker_id: l.worker_id } : null));
      setVehicle(v || s?.vehicle || null);
    } catch {}
    setLoading(false);
  }

  useFocusEffect(useCallback(() => { load(); }, [log_id, slot_id]));

  if (loading) {
    return (
      <SafeAreaView style={styles.container}><ActivityIndicator style={{ flex: 1 }} color={colors.brand} /></SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.topTitle}>Booking details</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <Text style={styles.plate}>{vehicle?.license_plate || "—"}</Text>
          <Text style={styles.meta}>{vehicle?.color} {vehicle?.make} {vehicle?.model}</Text>
          <View style={styles.badgeRow}>
            <View style={[styles.pill, styles.pillBrand]}>
              <Ionicons name="calendar" size={12} color={colors.brand} />
              <Text style={styles.pillText}>{slot?.date || log?.day || "—"}</Text>
            </View>
            <View style={[styles.pill, styles.pillBrand]}>
              <Ionicons name="time" size={12} color={colors.brand} />
              <Text style={styles.pillText}>{slot?.time_slot || "—"}</Text>
            </View>
          </View>
        </View>

        <Section title="Service location">
          <Row icon="business" label="Society" value={vehicle?.society || "—"} />
          <Row icon="location" label="Parking / Spot" value={vehicle?.parking_spot || "—"} />
          {vehicle?.parking_lat != null && vehicle?.parking_lng != null && (
            <Row icon="navigate" label="GPS" value={`${vehicle.parking_lat.toFixed(5)}, ${vehicle.parking_lng.toFixed(5)}`} />
          )}
        </Section>

        <Section title="Proof of service">
          {log?.status === "completed" && log?.before_photo && log?.after_photo ? (
            <>
              <View style={styles.photoPairRow}>
                <View style={styles.photoCol}>
                  <Image source={{ uri: log.before_photo }} style={styles.photo} />
                  <Text style={styles.photoLabel}>BEFORE</Text>
                  <View style={styles.tsRow}>
                    <Ionicons name="time-outline" size={11} color={colors.textSecondary} />
                    <Text style={styles.tsText}>{fmtTime(log.started_at)}</Text>
                  </View>
                </View>
                <View style={styles.photoCol}>
                  <Image source={{ uri: log.after_photo }} style={styles.photo} />
                  <Text style={styles.photoLabel}>AFTER</Text>
                  <View style={styles.tsRow}>
                    <Ionicons name="time-outline" size={11} color={colors.textSecondary} />
                    <Text style={styles.tsText}>{fmtTime(log.completed_at)}</Text>
                  </View>
                </View>
              </View>
              <View style={styles.metaCard}>
                <Text style={styles.metaLabel}>Captured and uploaded by your worker</Text>
                <Text style={styles.metaValue}>Status: Completed · Verified</Text>
              </View>
            </>
          ) : log?.status === "in_progress" ? (
            <View style={styles.statusBox}>
              <ActivityIndicator color={colors.brand} />
              <Text style={styles.statusText}>Worker is washing your car · Started {fmtTime(log?.started_at)}</Text>
            </View>
          ) : (
            <View style={[styles.statusBox, { backgroundColor: colors.pendingBg }]}>
              <Ionicons name="time-outline" size={22} color={colors.pending} />
              <Text style={[styles.statusText, { color: "#9A3412" }]}>
                {slot?.status === "cancelled" ? "Cancelled" : "Scheduled · Proof photos will appear here once the wash is done."}
              </Text>
            </View>
          )}
        </Section>

        {!!worker && (
          <Section title="Your worker">
            <Row icon="person" label="Name" value={worker.name || "—"} />
            <Row icon="call" label="Phone" value={worker.phone || "—"} />
          </Section>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}
function Row({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={colors.brand} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  topTitle: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: 80, gap: spacing.md },
  hero: { backgroundColor: colors.bgSecondary, padding: spacing.lg, borderRadius: radius.xl, alignItems: "center", gap: 4 },
  plate: { fontSize: 30, fontWeight: "900", letterSpacing: 4, color: colors.textPrimary, fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  meta: { fontSize: 14, fontWeight: "700", color: colors.textSecondary },
  badgeRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.full },
  pillBrand: { backgroundColor: colors.brandLight },
  pillText: { color: colors.brand, fontWeight: "900", fontSize: 12, letterSpacing: 0.5 },
  section: { gap: 8 },
  sectionTitle: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, color: colors.textSecondary, textTransform: "uppercase" },
  sectionCard: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.md, gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  rowLabel: { fontSize: 11, color: colors.textSecondary, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  rowValue: { fontSize: 14, color: colors.textPrimary, fontWeight: "700", marginTop: 1 },
  photoPairRow: { flexDirection: "row", gap: 8 },
  photoCol: { flex: 1, gap: 4 },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.lg, backgroundColor: colors.bgSecondary },
  photoLabel: { fontSize: 10, fontWeight: "900", letterSpacing: 2, color: colors.textPrimary, marginTop: 4 },
  tsRow: { flexDirection: "row", gap: 4, alignItems: "center" },
  tsText: { fontSize: 11, color: colors.textSecondary, fontWeight: "700" },
  metaCard: { backgroundColor: colors.successBg, padding: 10, borderRadius: radius.md, marginTop: 8 },
  metaLabel: { fontSize: 11, fontWeight: "800", letterSpacing: 1, color: "#065F46", textTransform: "uppercase" },
  metaValue: { fontSize: 13, fontWeight: "800", color: "#065F46", marginTop: 2 },
  statusBox: { flexDirection: "row", gap: 10, alignItems: "center", padding: spacing.md, backgroundColor: colors.brandLight, borderRadius: radius.md },
  statusText: { flex: 1, color: colors.brand, fontWeight: "700" },
});

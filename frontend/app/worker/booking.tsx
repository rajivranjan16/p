import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Image, ActivityIndicator, TouchableOpacity, Platform, Linking } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

function fmtTime(iso?: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

export default function WorkerBookingDetail() {
  const p = useLocalSearchParams<{ vehicle_id?: string; slot_id?: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [item, setItem] = useState<any>(null);

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get("/worker/roster");
      const match = (data || []).find((x: any) => x.id === p.vehicle_id || x.slot_id === p.slot_id);
      setItem(match || null);
    } catch {}
    setLoading(false);
  }

  useFocusEffect(useCallback(() => { load(); }, [p.vehicle_id, p.slot_id]));

  function openNavigation() {
    if (!item) return;
    const url = item.customer_lat != null && item.customer_lng != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${item.customer_lat},${item.customer_lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.society} ${item.parking_spot}`)}`;
    Linking.openURL(url).catch(() => {});
  }
  function callCustomer() { if (item?.customer_phone) Linking.openURL(`tel:${item.customer_phone}`).catch(() => {}); }

  if (loading) return <SafeAreaView style={styles.container}><ActivityIndicator style={{ flex: 1 }} color={colors.brand} /></SafeAreaView>;
  if (!item) return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}><Ionicons name="arrow-back" size={24} color={colors.textPrimary} /></TouchableOpacity>
        <Text style={styles.topTitle}>Booking</Text><View style={{ width: 24 }} />
      </View>
      <Text style={{ textAlign: "center", marginTop: 60, color: colors.textSecondary }}>Booking not found on your roster.</Text>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}><Ionicons name="arrow-back" size={24} color={colors.textPrimary} /></TouchableOpacity>
        <Text style={styles.topTitle}>Booking details</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <View style={styles.timeChip}>
            <Ionicons name="time" size={14} color="#fff" />
            <Text style={styles.timeChipText}>{item.time_slot}</Text>
          </View>
          <Text style={styles.plate}>{item.license_plate}</Text>
          <Text style={styles.meta}>{item.color} {item.make} {item.model}</Text>
        </View>

        <Section title="Customer">
          <Row icon="person" label="Name" value={item.customer_name || "—"} />
          <Row icon="call" label="Phone" value={item.customer_phone || "—"} onPress={callCustomer} />
          {item.customer_address && <Row icon="home" label="Address" value={item.customer_address} />}
        </Section>

        <Section title="Service location">
          <Row icon="business" label="Society" value={item.society || "—"} />
          <Row icon="location" label="Parking / Spot" value={item.parking_spot || "—"} />
          {item.customer_lat != null && item.customer_lng != null && (
            <Row icon="navigate" label="GPS" value={`${Number(item.customer_lat).toFixed(5)}, ${Number(item.customer_lng).toFixed(5)}`} />
          )}
          <TouchableOpacity style={styles.navBtn} onPress={openNavigation} testID="booking-navigate-btn">
            <Ionicons name="navigate" size={16} color="#fff" />
            <Text style={styles.navBtnText}>Open in Google Maps</Text>
          </TouchableOpacity>
        </Section>

        <Section title="Vehicle">
          <Row icon="car" label="Plate" value={item.license_plate} mono />
          <Row icon="pricetag" label="Make / Model" value={`${item.make} ${item.model}`} />
          <Row icon="color-palette" label="Color" value={item.color || "—"} />
          {!!item.declared_damage?.length && (
            <Row icon="warning" label="Declared damage" value={`${item.declared_damage.length} item(s) on file`} />
          )}
        </Section>

        <Section title="Service">
          <Row icon="calendar" label="Date" value={new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} />
          <Row icon="time" label="Slot" value={item.time_slot} />
          <Row icon="sparkles" label="Service type" value="Daily doorstep wash" />
          <Row icon="flag" label="Status" value={(item.status || "pending").toUpperCase()} />
          {item.log_id && (
            <Text style={styles.hint}>Started: {fmtTime((item as any).started_at)}</Text>
          )}
        </Section>

        {item.status !== "completed" && (
          <TouchableOpacity
            style={styles.primaryBtn}
            testID="booking-start-workflow"
            onPress={() =>
              router.push({
                pathname: "/worker/workflow",
                params: {
                  vehicle_id: item.id,
                  log_id: item.log_id || "",
                  plate: item.license_plate,
                  make: item.make,
                  model: item.model,
                  spot: item.parking_spot,
                  society: item.society,
                  customer: item.customer_name,
                  color: item.color,
                },
              })
            }
          >
            <Ionicons name="play" size={18} color="#fff" />
            <Text style={styles.primaryBtnText}>{item.status === "in_progress" ? "Resume wash" : "Start wash"}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}
function Row({ icon, label, value, mono, onPress }: { icon: any; label: string; value: string; mono?: boolean; onPress?: () => void }) {
  const content = (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={colors.brand} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={[styles.rowValue, mono && { fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }), letterSpacing: 2 }]}>{value}</Text>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} /> : null}
    </View>
  );
  return onPress ? <TouchableOpacity onPress={onPress}>{content}</TouchableOpacity> : content;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  topTitle: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  scroll: { padding: spacing.lg, paddingBottom: 80, gap: spacing.md },
  hero: { backgroundColor: colors.textPrimary, padding: spacing.lg, borderRadius: radius.xl, alignItems: "center", gap: 6 },
  timeChip: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.brand, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  timeChipText: { color: "#fff", fontWeight: "900", fontSize: 13 },
  plate: { fontSize: 32, fontWeight: "900", letterSpacing: 6, color: "#fff", fontFamily: Platform.select({ ios: "Menlo", android: "monospace" }) },
  meta: { fontSize: 14, fontWeight: "700", color: "#A1A1AA" },
  sectionTitle: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, color: colors.textSecondary, textTransform: "uppercase" },
  sectionCard: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.md, gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  rowLabel: { fontSize: 11, color: colors.textSecondary, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  rowValue: { fontSize: 14, color: colors.textPrimary, fontWeight: "700", marginTop: 1 },
  hint: { fontSize: 11, color: colors.textSecondary, marginTop: 4 },
  navBtn: { flexDirection: "row", gap: 6, backgroundColor: colors.brand, padding: 12, borderRadius: radius.md, justifyContent: "center", alignItems: "center", marginTop: 4 },
  navBtnText: { color: "#fff", fontWeight: "900" },
  primaryBtn: { flexDirection: "row", gap: 8, backgroundColor: colors.textPrimary, padding: 16, borderRadius: radius.lg, alignItems: "center", justifyContent: "center", marginTop: spacing.md },
  primaryBtnText: { color: "#fff", fontWeight: "900", fontSize: 16 },
});

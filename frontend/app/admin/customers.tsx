import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Customer {
  id: string; name: string; phone: string; email?: string; society?: string; building?: string; house_number?: string;
  vehicle_count: number; subscription?: { plan_code: string; amount: number; end_date: string; paused: boolean };
}

export default function AdminCustomers() {
  const [items, setItems] = useState<Customer[]>([]);
  async function load() { const { data } = await api.get<Customer[]>("/admin/customers"); setItems(data); }
  useFocusEffect(useCallback(() => { load(); }, []));
  async function remove(c: Customer) {
    Alert.alert("Remove customer", `Remove ${c.name}? This deletes their vehicles and subscription.`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => { await api.delete(`/admin/customers/${c.id}`); load(); } },
    ]);
  }
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.kicker}>USERS</Text>
        <Text style={styles.h1}>Customers</Text>
        {items.map((c) => (
          <View key={c.id} style={styles.card}>
            <View style={styles.avatar}><Ionicons name="person" size={20} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{c.name}</Text>
              <Text style={styles.phone}>{c.phone}</Text>
              {c.email && <Text style={styles.phone}>{c.email}</Text>}
              <Text style={styles.addr}>{[c.society, c.building, c.house_number].filter(Boolean).join(" · ") || "—"}</Text>
              <View style={styles.chips}>
                <Chip text={`${c.vehicle_count} vehicle${c.vehicle_count !== 1 ? "s" : ""}`} />
                {c.subscription && (
                  <Chip
                    text={`${c.subscription.plan_code.toUpperCase()} ₹${c.subscription.amount}`}
                    color={c.subscription.paused ? colors.warning : colors.brand}
                  />
                )}
              </View>
            </View>
            <TouchableOpacity onPress={() => remove(c)} hitSlop={10}>
              <Ionicons name="trash-outline" size={18} color={colors.error} />
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
function Chip({ text, color }: { text: string; color?: string }) {
  return (
    <View style={[styles.chip, color ? { backgroundColor: color + "22", borderColor: color + "55" } : null]}>
      <Text style={[styles.chipText, color ? { color } : null]}>{text}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: spacing.lg, paddingBottom: 120, gap: spacing.md },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 36, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4 },
  card: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.textPrimary, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  phone: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  addr: { fontSize: 12, color: colors.brand, fontWeight: "700", marginTop: 4 },
  chips: { flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" },
  chip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.full, backgroundColor: colors.bgSecondary, borderWidth: 1, borderColor: colors.border },
  chipText: { fontSize: 10, fontWeight: "900", color: colors.textPrimary, letterSpacing: 0.5 },
});

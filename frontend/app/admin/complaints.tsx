import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Complaint { id: string; user_name: string; user_role: string; user_phone: string; type: string; subject: string; description: string; photo?: string; status: string; created_at: string; }

export default function AdminComplaints() {
  const [rows, setRows] = useState<Complaint[]>([]);
  const router = useRouter();
  async function load() { const { data } = await api.get<Complaint[]>("/admin/complaints"); setRows(data); }
  useFocusEffect(useCallback(() => { load(); }, []));
  async function resolve(id: string) {
    try {
      await api.patch(`/admin/complaints/${id}/resolve`);
      load();
    } catch (e: any) { Alert.alert("Error", e?.response?.data?.detail || e.message); }
  }
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="arrow-back" size={24} color={colors.textPrimary} /></TouchableOpacity>
        <Text style={styles.topTitle}>Complaints</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        {rows.length === 0 && <View style={styles.empty}><Ionicons name="shield-checkmark" size={40} color={colors.success} /><Text style={styles.emptyText}>All clear!</Text></View>}
        {rows.map((c) => (
          <View key={c.id} style={styles.card}>
            <View style={styles.row}>
              <View style={[styles.rolePill, { backgroundColor: c.user_role === "worker" ? colors.warningBg : colors.brandLight }]}>
                <Text style={[styles.rolePillText, { color: c.user_role === "worker" ? "#854D0E" : colors.brand }]}>{c.user_role.toUpperCase()}</Text>
              </View>
              <View style={[styles.pill, { backgroundColor: c.status === "resolved" ? colors.successBg : colors.errorBg }]}>
                <Text style={[styles.pillText, { color: c.status === "resolved" ? "#065F46" : colors.error }]}>{c.status.toUpperCase()}</Text>
              </View>
            </View>
            <Text style={styles.subject}>{c.subject}</Text>
            <Text style={styles.by}>{c.user_name} · {c.user_phone} · {c.type}</Text>
            <Text style={styles.desc}>{c.description}</Text>
            {c.photo && <Image source={{ uri: c.photo }} style={styles.photo} />}
            {c.status !== "resolved" && (
              <TouchableOpacity style={styles.resolveBtn} onPress={() => resolve(c.id)}>
                <Ionicons name="checkmark" size={16} color="#fff" />
                <Text style={styles.resolveText}>Mark resolved</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  topTitle: { fontSize: 18, fontWeight: "900", color: colors.textPrimary },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: 80 },
  empty: { padding: spacing.xxl, alignItems: "center", gap: spacing.sm },
  emptyText: { color: colors.success, fontWeight: "800" },
  card: { padding: spacing.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.xl, gap: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rolePill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.full },
  rolePillText: { fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  pill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.full },
  pillText: { fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  subject: { fontSize: 16, fontWeight: "900", color: colors.textPrimary, marginTop: 4 },
  by: { fontSize: 12, color: colors.textSecondary },
  desc: { fontSize: 14, color: colors.textPrimary, lineHeight: 20 },
  photo: { width: "100%", height: 160, borderRadius: radius.md, backgroundColor: colors.bgSecondary },
  resolveBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, backgroundColor: colors.success, padding: 12, borderRadius: radius.lg, marginTop: 4 },
  resolveText: { color: "#fff", fontWeight: "800" },
});

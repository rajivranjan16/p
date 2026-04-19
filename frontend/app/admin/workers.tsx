import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, Alert, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Worker {
  id: string; name: string; phone: string; completed_today: number; societies: string[];
  location?: { lat: number; lng: number; updated_at: string };
}

export default function AdminWorkers() {
  const [items, setItems] = useState<Worker[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("+91");
  const [saving, setSaving] = useState(false);

  async function load() {
    const { data } = await api.get<Worker[]>("/admin/workers");
    setItems(data);
  }
  useFocusEffect(useCallback(() => { load(); }, []));

  async function create() {
    if (!name || phone.length < 10) return;
    setSaving(true);
    try {
      await api.post("/admin/workers", { name, phone });
      setOpen(false);
      setName(""); setPhone("+91");
      load();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(w: Worker) {
    Alert.alert("Remove worker", `Remove ${w.name}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => { await api.delete(`/admin/workers/${w.id}`); load(); } },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>TEAM</Text>
            <Text style={styles.h1}>Workers</Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={() => setOpen(true)} testID="add-worker-btn">
            <Ionicons name="add" size={20} color="#fff" />
            <Text style={styles.addText}>Add</Text>
          </TouchableOpacity>
        </View>

        {items.map((w) => (
          <View key={w.id} style={styles.card}>
            <View style={styles.avatar}><Ionicons name="person" size={20} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{w.name}</Text>
              <Text style={styles.phone}>{w.phone}</Text>
              <Text style={styles.society}>{w.societies.join(" · ") || "No assignments"}</Text>
              {w.location && (
                <View style={styles.locRow}>
                  <Ionicons name="radio" size={12} color={colors.success} />
                  <Text style={styles.locText}>Live · {w.location.lat.toFixed(3)}, {w.location.lng.toFixed(3)}</Text>
                </View>
              )}
            </View>
            <View style={{ alignItems: "flex-end", gap: 6 }}>
              <View style={styles.completedBox}>
                <Text style={styles.completedBig}>{w.completed_today}</Text>
                <Text style={styles.completedLabel}>DONE</Text>
              </View>
              <TouchableOpacity onPress={() => remove(w)} hitSlop={10}>
                <Ionicons name="trash-outline" size={18} color={colors.error} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Add worker</Text>
            <Text style={styles.fieldLabel}>Name</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Worker name" placeholderTextColor={colors.textSecondary} />
            <Text style={styles.fieldLabel}>Phone</Text>
            <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="+91 98111 11111" keyboardType="phone-pad" placeholderTextColor={colors.textSecondary} />
            <TouchableOpacity style={styles.primaryBtn} onPress={create} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>Create</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setOpen(false)} style={{ alignItems: "center", padding: 10 }}>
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
  header: { flexDirection: "row", alignItems: "flex-end" },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.textSecondary },
  h1: { fontSize: 36, fontWeight: "900", color: colors.textPrimary, letterSpacing: -1, marginTop: 4 },
  addBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.textPrimary, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.lg },
  addText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  card: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.textPrimary, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 16, fontWeight: "900", color: colors.textPrimary },
  phone: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  society: { fontSize: 12, color: colors.brand, fontWeight: "700", marginTop: 4 },
  locRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  locText: { fontSize: 11, fontWeight: "700", color: colors.success },
  completedBox: { alignItems: "center", backgroundColor: colors.successBg, paddingVertical: 6, paddingHorizontal: 12, borderRadius: radius.md },
  completedBig: { fontSize: 18, fontWeight: "900", color: "#065F46" },
  completedLabel: { fontSize: 9, fontWeight: "900", letterSpacing: 1, color: "#065F46" },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#fff", borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: spacing.lg, gap: 10 },
  handle: { width: 48, height: 5, backgroundColor: colors.bgTertiary, borderRadius: 999, alignSelf: "center" },
  modalTitle: { fontSize: 22, fontWeight: "900", color: colors.textPrimary },
  fieldLabel: { fontSize: 11, fontWeight: "900", letterSpacing: 1.5, color: colors.textPrimary, textTransform: "uppercase", marginTop: 8 },
  input: { backgroundColor: colors.bgSecondary, borderRadius: radius.lg, padding: 12, fontSize: 15, color: colors.textPrimary },
  primaryBtn: { backgroundColor: colors.textPrimary, padding: 14, borderRadius: radius.lg, alignItems: "center", marginTop: 8 },
  primaryBtnText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});

import { useCallback, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api } from "../../src/lib/api";
import { colors, radius, spacing } from "../../src/lib/theme";

interface Plan { code: string; name: string; price: number; }

export default function Pricing() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const router = useRouter();
  async function load() {
    const { data } = await api.get<Plan[]>("/plans");
    setPlans(data);
    setEdits(Object.fromEntries(data.map((p) => [p.code, String(p.price)])));
  }
  useFocusEffect(useCallback(() => { load(); }, []));
  async function save(code: string) {
    const price = parseInt(edits[code], 10);
    if (!price || price < 1) { Alert.alert("Invalid price"); return; }
    setSaving(code);
    try {
      await api.patch("/admin/pricing", { plan_code: code, price });
      load();
    } catch (e: any) {
      Alert.alert("Error", e?.response?.data?.detail || e.message);
    } finally {
      setSaving(null);
    }
  }
  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="arrow-back" size={24} color={colors.textPrimary} /></TouchableOpacity>
        <Text style={styles.topTitle}>Pricing</Text>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.hint}>Change the monthly price for any plan. Takes effect on next renewal.</Text>
        {plans.map((p) => (
          <View key={p.code} style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.planName}>{p.name}</Text>
              <Text style={styles.planCode}>{p.code.toUpperCase()}</Text>
            </View>
            <View style={styles.inputWrap}>
              <Text style={styles.rupee}>₹</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={edits[p.code] ?? ""}
                onChangeText={(t) => setEdits((e) => ({ ...e, [p.code]: t }))}
              />
            </View>
            <TouchableOpacity style={styles.saveBtn} onPress={() => save(p.code)} disabled={saving === p.code}>
              {saving === p.code ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save</Text>}
            </TouchableOpacity>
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
  scroll: { padding: spacing.lg, gap: spacing.md },
  hint: { color: colors.textSecondary, fontSize: 13 },
  card: { flexDirection: "row", alignItems: "center", gap: 8, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl },
  planName: { fontWeight: "900", fontSize: 15, color: colors.textPrimary },
  planCode: { fontSize: 11, fontWeight: "800", color: colors.textSecondary, letterSpacing: 1.5, marginTop: 2 },
  inputWrap: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.bgSecondary, paddingHorizontal: 10, borderRadius: radius.md },
  rupee: { fontSize: 16, fontWeight: "900" },
  input: { padding: 10, fontSize: 16, fontWeight: "900", width: 80 },
  saveBtn: { backgroundColor: colors.textPrimary, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md },
  saveText: { color: "#fff", fontWeight: "800", fontSize: 13 },
});
